-- Lane B: storefront / buyer flow
-- Run AFTER setup.sql and orders.sql. Safe to re-run.

create extension if not exists pgcrypto;

-- Business storefront settings
alter table businesses add column if not exists store_slug text;
alter table businesses add column if not exists store_link_enabled boolean not null default true;
alter table businesses add column if not exists delivery_options jsonb not null default '[]'::jsonb;
alter table businesses add column if not exists payment_instructions jsonb not null default '{}'::jsonb;

create unique index if not exists businesses_store_slug_key on businesses (store_slug) where store_slug is not null;

-- Catalog links (assistant link /shop/:token)
-- Compatible with schema.sql's catalog_links (which has conversation_id, no business_id).
create table if not exists catalog_links (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses(id) on delete cascade,
  conversation_id uuid references conversations(id) on delete set null,
  token text not null unique,
  query text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table catalog_links add column if not exists business_id uuid references businesses(id) on delete cascade;
alter table catalog_links add column if not exists conversation_id uuid references conversations(id) on delete set null;
alter table catalog_links add column if not exists token text;
alter table catalog_links add column if not exists query text not null default '';
alter table catalog_links add column if not exists expires_at timestamptz;
alter table catalog_links add column if not exists created_at timestamptz not null default now();
-- If an older lane_b version made business_id NOT NULL, relax it (seed.sql inserts without business_id).
do $$ begin
  alter table catalog_links alter column business_id drop not null;
exception when others then null; end $$;

create index if not exists catalog_links_token_idx on catalog_links (token);
create index if not exists catalog_links_business_idx on catalog_links (business_id);
create index if not exists catalog_links_conversation_id_idx on catalog_links (conversation_id);

alter table catalog_links enable row level security;
grant all privileges on table catalog_links to service_role;
drop policy if exists "owner manages catalog_links" on catalog_links;
create policy "owner manages catalog_links" on catalog_links
  for all
  using (business_id in (select id from businesses where owner_id = auth.uid()))
  with check (business_id in (select id from businesses where owner_id = auth.uid()));

-- Order fields for storefront checkout / tracking
alter table orders add column if not exists tracking_token text;
alter table orders add column if not exists payment_claimed_at timestamptz;
alter table orders add column if not exists customer_address text;
alter table orders add column if not exists delivery_landmark text;
alter table orders add column if not exists delivery_option_label text;
alter table orders add column if not exists source text not null default 'assistant';

update orders
set tracking_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
where tracking_token is null;

alter table orders alter column tracking_token set default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
alter table orders alter column tracking_token set not null;
create unique index if not exists orders_tracking_token_key on orders (tracking_token);

-- Lane A may advance payment/delivery status and leave delivery notes; everything else stays locked.
create or replace function orders_lock_fields() returns trigger as $$
declare
  j_old jsonb := to_jsonb(old);
  j_new jsonb := to_jsonb(new);
begin
  j_old := j_old - 'payment_status' - 'delivery_status' - 'delivery_note' - 'status' - 'payment_claimed_at' - 'updated_at';
  j_new := j_new - 'payment_status' - 'delivery_status' - 'delivery_note' - 'status' - 'payment_claimed_at' - 'updated_at';
  if j_old is distinct from j_new then
    raise exception 'Orders cannot be edited. Only payment and delivery fields can change.';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists orders_lock_fields on orders;
create trigger orders_lock_fields
  before update on orders
  for each row execute function orders_lock_fields();

-- Atomic storefront checkout: validates stock, computes nothing from client prices, decrements stock, inserts order.
create or replace function place_storefront_order(
  p_business_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_area text,
  p_delivery_fee integer,
  p_delivery_option_label text,
  p_customer_address text,
  p_delivery_landmark text,
  p_source text,
  p_items jsonb
) returns orders as $$
declare
  v_item jsonb;
  v_product products;
  v_qty int;
  v_lines jsonb := '[]'::jsonb;
  v_subtotal int := 0;
  v_order orders;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'ORDER_EMPTY';
  end if;
  if p_delivery_fee is null or p_delivery_fee < 0 then
    raise exception 'ORDER_BAD_FEE';
  end if;

  for v_item in
    select e.value from jsonb_array_elements(p_items) as e(value) order by e.value->>'product_id'
  loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 100 then
      raise exception 'ORDER_BAD_QTY';
    end if;

    select * into v_product from products
      where id = (v_item->>'product_id')::uuid and business_id = p_business_id
      for update;
    if not found then
      raise exception 'ORDER_NO_PRODUCT';
    end if;
    if v_product.stock < v_qty then
      raise exception 'ORDER_LOW_STOCK:%:%', v_product.name, v_product.stock;
    end if;

    update products set stock = stock - v_qty where id = v_product.id;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'unit_price', v_product.price,
      'quantity', v_qty,
      'line_total', v_product.price * v_qty
    );
    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  insert into orders (
    business_id, items, delivery_area, delivery_fee, subtotal, total,
    customer_name, customer_phone, customer_address, delivery_landmark,
    delivery_option_label, source, status, payment_status, delivery_status
  )
  values (
    p_business_id, v_lines, nullif(p_delivery_area, ''), p_delivery_fee, v_subtotal, v_subtotal + p_delivery_fee,
    p_customer_name, p_customer_phone, nullif(p_customer_address, ''), nullif(p_delivery_landmark, ''),
    nullif(p_delivery_option_label, ''), coalesce(nullif(p_source, ''), 'storefront'), 'awaiting_payment', 'unpaid', 'pending'
  )
  returning * into v_order;

  return v_order;
end;
$$ language plpgsql;

revoke all on function place_storefront_order(uuid, text, text, text, integer, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function place_storefront_order(uuid, text, text, text, integer, text, text, text, text, jsonb) to service_role;

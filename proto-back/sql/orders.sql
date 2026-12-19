-- =====================================================================
-- Ventord: orders and invoices. Run AFTER setup.sql. Safe to re-run.
--
-- An invoice IS the order: every order gets an invoice number and an
-- unguessable share token the moment it is inserted. Once created, an order
-- is locked: only payment_status and delivery_status can change (trigger below).
-- =====================================================================

create sequence if not exists invoice_number_seq;

alter table orders
  add column if not exists invoice_number text,
  add column if not exists share_token text,
  add column if not exists customer_name text,
  add column if not exists customer_phone text,
  add column if not exists subtotal integer,
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists delivery_status text not null default 'pending';

-- The lock trigger must not exist while old rows are backfilled.
drop trigger if exists orders_lock_fields on orders;

-- Backfill rows created before this migration (does nothing on a fresh table or a re-run).
update orders set
  invoice_number = 'INV-' || lpad(nextval('invoice_number_seq')::text, 6, '0'),
  share_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  subtotal = total - coalesce(delivery_fee, 0),
  payment_status = case when status = 'paid' then 'paid' else payment_status end,
  delivery_status = case status
    when 'delivered' then 'delivered'
    when 'cancelled' then 'cancelled'
    else delivery_status
  end
where invoice_number is null;

-- New orders get their invoice number and share token automatically.
alter table orders
  alter column invoice_number set default ('INV-' || lpad(nextval('invoice_number_seq')::text, 6, '0')),
  alter column share_token set default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  alter column invoice_number set not null,
  alter column share_token set not null,
  alter column subtotal set not null;

create unique index if not exists orders_invoice_number_key on orders (invoice_number);
create unique index if not exists orders_share_token_key on orders (share_token);
create index if not exists orders_business_created_idx on orders (business_id, created_at desc);

alter table orders drop constraint if exists orders_payment_status_check;
alter table orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'paid'));

alter table orders drop constraint if exists orders_delivery_status_check;
alter table orders add constraint orders_delivery_status_check
  check (delivery_status in ('pending', 'out_for_delivery', 'delivered', 'cancelled', 'to_dispatch', 'on_the_way', 'failed'));

-- ---------------------------------------------------------------------
-- Lock: reject any update that changes a column other than the two statuses.
-- Compares the whole row as JSON, so future columns are locked automatically.
-- ---------------------------------------------------------------------
create or replace function orders_lock_fields() returns trigger as $$
declare
  j_old jsonb := to_jsonb(old);
  j_new jsonb := to_jsonb(new);
begin
  -- Lane A may also write delivery notes and advance the order status on payment.
  j_old := j_old - 'payment_status' - 'delivery_status' - 'delivery_note' - 'status' - 'payment_claimed_at' - 'updated_at';
  j_new := j_new - 'payment_status' - 'delivery_status' - 'delivery_note' - 'status' - 'payment_claimed_at' - 'updated_at';
  if j_old is distinct from j_new then
    raise exception 'Orders cannot be edited. Only payment and delivery fields can change.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger orders_lock_fields
  before update on orders
  for each row execute function orders_lock_fields();

-- ---------------------------------------------------------------------
-- Owners may only READ orders with their own keys. Every change goes
-- through the backend, which enforces the lock above.
-- ---------------------------------------------------------------------
drop policy if exists "owner manages orders" on orders;
drop policy if exists "owner reads orders" on orders;
create policy "owner reads orders" on orders
  for select
  using (business_id in (select id from businesses where owner_id = auth.uid()));

-- ---------------------------------------------------------------------
-- place_order: used by the chat assistant. Does everything in ONE transaction:
-- locks the product rows, checks stock, takes prices from the products table
-- (never from the caller), reduces stock and inserts the order. Two customers
-- ordering the last item at once cannot both succeed.
-- ---------------------------------------------------------------------
create or replace function place_order(
  p_business_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_delivery_area text,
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

  -- Sorted so concurrent orders lock rows in the same order (no deadlocks).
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

  insert into orders (business_id, items, delivery_area, delivery_fee, subtotal, total, customer_name, customer_phone)
  values (p_business_id, v_lines, nullif(p_delivery_area, ''), 0, v_subtotal, v_subtotal, p_customer_name, p_customer_phone)
  returning * into v_order;

  return v_order;
end;
$$ language plpgsql;

-- Only the backend (service role) may place orders.
revoke all on function place_order(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function place_order(uuid, text, text, text, jsonb) to service_role;

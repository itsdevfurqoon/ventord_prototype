-- proto-back/sql/schema.sql
-- Run in Supabase SQL editor.
-- Idempotent/additive: reuses existing tables and adds only what is missing.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared helper: keep updated_at current on row updates.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Existing core table (kept for current app compatibility).
-- ---------------------------------------------------------------------------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  niches text[] not null default '{}',
  address text,
  hours jsonb not null default '[]'::jsonb,
  assistant_name text,
  tone text,
  logo_url text,
  assistant_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses add column if not exists owner_id uuid references auth.users(id) on delete cascade;
alter table public.businesses add column if not exists name text;
alter table public.businesses add column if not exists phone text;
alter table public.businesses add column if not exists niches text[] not null default '{}';
alter table public.businesses add column if not exists address text;
alter table public.businesses add column if not exists hours jsonb not null default '[]'::jsonb;
alter table public.businesses add column if not exists assistant_name text;
alter table public.businesses add column if not exists tone text;
alter table public.businesses add column if not exists logo_url text;
alter table public.businesses add column if not exists assistant_image_url text;
-- Storefront columns used by Lane B and the Lane A store-link settings.
alter table public.businesses add column if not exists store_slug text;
alter table public.businesses add column if not exists store_link_enabled boolean not null default true;
alter table public.businesses add column if not exists delivery_options jsonb not null default '[]'::jsonb;
alter table public.businesses add column if not exists payment_instructions jsonb not null default '{}'::jsonb;
create unique index if not exists businesses_store_slug_key on public.businesses (store_slug) where store_slug is not null;
alter table public.businesses add column if not exists created_at timestamptz not null default now();
alter table public.businesses add column if not exists updated_at timestamptz not null default now();

drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at
before update on public.businesses
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Products
-- Requested: name, niche, description, image_url, price, floor_price, stock, active
-- Existing columns kept: id, business_id, created_at, updated_at.
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  name text not null,
  niche text,
  description text,
  image_url text,
  price numeric(12,2) not null default 0,
  floor_price numeric(12,2) not null default 0,
  stock integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.products add column if not exists name text;
alter table public.products add column if not exists niche text;
alter table public.products add column if not exists description text;
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists price numeric(12,2) not null default 0;
alter table public.products add column if not exists floor_price numeric(12,2) not null default 0;
alter table public.products add column if not exists stock integer not null default 0;
alter table public.products add column if not exists active boolean not null default true;
alter table public.products add column if not exists created_at timestamptz not null default now();
alter table public.products add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_price_non_negative'
  ) then
    alter table public.products add constraint products_price_non_negative check (price >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'products_floor_price_non_negative'
  ) then
    alter table public.products add constraint products_floor_price_non_negative check (floor_price >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'products_stock_non_negative'
  ) then
    alter table public.products add constraint products_stock_non_negative check (stock >= 0);
  end if;
end $$;

create index if not exists products_business_id_idx on public.products (business_id);
create index if not exists products_active_idx on public.products (active);

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Conversations
-- Requested: customer_name, customer_phone, channel (simulated | whatsapp | store link),
-- status (agent | needs_seller | awaiting_payment | paid), handoff_reason, unread, updated_at.
-- Existing columns kept: id, business_id, created_at.
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  customer_name text,
  customer_phone text,
  channel text not null default 'simulated',
  status text not null default 'agent',
  handoff_reason text,
  unread boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.conversations add column if not exists customer_name text;
alter table public.conversations add column if not exists customer_phone text;
alter table public.conversations add column if not exists channel text not null default 'simulated';
alter table public.conversations add column if not exists status text not null default 'agent';
alter table public.conversations add column if not exists handoff_reason text;
alter table public.conversations add column if not exists unread boolean not null default false;
alter table public.conversations add column if not exists created_at timestamptz not null default now();
alter table public.conversations add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_channel_check') then
    alter table public.conversations
      add constraint conversations_channel_check
      check (channel in ('simulated', 'whatsapp', 'store link'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'conversations_status_check') then
    alter table public.conversations
      add constraint conversations_status_check
      check (status in ('agent', 'needs_seller', 'awaiting_payment', 'paid'));
  end if;
end $$;

create index if not exists conversations_business_id_idx on public.conversations (business_id);
create index if not exists conversations_status_idx on public.conversations (status);
create index if not exists conversations_updated_at_idx on public.conversations (updated_at desc);

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Messages
-- Requested: conversation_id, role (customer | agent | seller | system),
-- type (text | buttons | list | cta_url | image), content, payload jsonb, tool_trace jsonb, created_at.
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null,
  type text not null default 'text',
  content text,
  payload jsonb,
  tool_trace jsonb,
  created_at timestamptz not null default now()
);

alter table public.messages add column if not exists conversation_id uuid references public.conversations(id) on delete cascade;
alter table public.messages add column if not exists role text;
alter table public.messages add column if not exists type text not null default 'text';
alter table public.messages add column if not exists content text;
alter table public.messages add column if not exists payload jsonb;
alter table public.messages add column if not exists tool_trace jsonb;
alter table public.messages add column if not exists created_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'messages_role_check') then
    alter table public.messages
      add constraint messages_role_check
      check (role in ('customer', 'agent', 'seller', 'system'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_type_check') then
    alter table public.messages
      add constraint messages_type_check
      check (type in ('text', 'buttons', 'list', 'cta_url', 'image'));
  end if;
end $$;

create index if not exists messages_conversation_id_created_at_idx
  on public.messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Orders
-- Requested: conversation_id, items jsonb, subtotal, delivery_area, delivery_fee, total, status,
-- payment_status, payment_claimed_at, payment_reference, customer_name, customer_phone,
-- delivery_address jsonb, delivery_method (area | rate), courier_name,
-- delivery_status (to_dispatch | on_the_way | delivered | failed), delivery_note,
-- tracking_token unique, followed_up_at, created_at.
-- Existing columns kept for compatibility: id, business_id, invoice_number, share_token.
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  invoice_number text,
  share_token text,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  delivery_area text,
  delivery_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  payment_claimed_at timestamptz,
  payment_reference text,
  customer_name text,
  customer_phone text,
  delivery_address jsonb,
  delivery_method text,
  courier_name text,
  delivery_status text not null default 'pending',
  delivery_note text,
  tracking_token text unique,
  followed_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.orders add column if not exists conversation_id uuid references public.conversations(id) on delete set null;
alter table public.orders add column if not exists invoice_number text;
alter table public.orders add column if not exists share_token text;
alter table public.orders add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.orders add column if not exists subtotal numeric(12,2) not null default 0;
alter table public.orders add column if not exists delivery_area text;
alter table public.orders add column if not exists delivery_fee numeric(12,2) not null default 0;
alter table public.orders add column if not exists total numeric(12,2) not null default 0;
alter table public.orders add column if not exists status text not null default 'pending';
alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders add column if not exists payment_claimed_at timestamptz;
alter table public.orders add column if not exists payment_reference text;
alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists customer_phone text;
alter table public.orders add column if not exists delivery_address jsonb;
alter table public.orders add column if not exists delivery_method text;
alter table public.orders add column if not exists courier_name text;
alter table public.orders add column if not exists delivery_status text not null default 'pending';
alter table public.orders add column if not exists delivery_note text;
alter table public.orders add column if not exists tracking_token text;
alter table public.orders add column if not exists followed_up_at timestamptz;
alter table public.orders add column if not exists created_at timestamptz not null default now();
alter table public.orders add column if not exists updated_at timestamptz not null default now();

-- Widen legacy status checks if present so the new values are accepted.
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and conname in ('orders_payment_status_check', 'orders_delivery_status_check', 'orders_status_check', 'orders_delivery_method_check')
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('unpaid', 'paid'));

alter table public.orders
  add constraint orders_delivery_status_check
  check (delivery_status in ('pending', 'out_for_delivery', 'delivered', 'cancelled', 'to_dispatch', 'on_the_way', 'failed'));

alter table public.orders
  add constraint orders_status_check
  check (status in ('pending', 'awaiting_payment', 'paid', 'cancelled', 'completed'));

alter table public.orders
  add constraint orders_delivery_method_check
  check (delivery_method is null or delivery_method in ('area', 'rate'));

create unique index if not exists orders_tracking_token_uidx on public.orders (tracking_token) where tracking_token is not null;
create unique index if not exists orders_share_token_uidx on public.orders (share_token) where share_token is not null;
create unique index if not exists orders_invoice_number_uidx on public.orders (invoice_number) where invoice_number is not null;
create index if not exists orders_business_id_idx on public.orders (business_id);
create index if not exists orders_conversation_id_idx on public.orders (conversation_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_payment_status_idx on public.orders (payment_status);

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- The original orders.sql lock only allowed payment_status and delivery_status.
-- Lane A also needs to write delivery notes and advance the order status when
-- payment is confirmed, so widen the lock list here. Everything else stays locked.
create or replace function public.orders_lock_fields() returns trigger as $$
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

drop trigger if exists orders_lock_fields on public.orders;
create trigger orders_lock_fields
before update on public.orders
for each row execute function public.orders_lock_fields();

-- ---------------------------------------------------------------------------
-- Delivery areas
-- Requested: name, fee, eta_text, active
-- ---------------------------------------------------------------------------
create table if not exists public.delivery_areas (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  name text not null,
  fee numeric(12,2) not null default 0,
  eta_text text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.delivery_areas add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.delivery_areas add column if not exists name text;
alter table public.delivery_areas add column if not exists fee numeric(12,2) not null default 0;
alter table public.delivery_areas add column if not exists eta_text text;
alter table public.delivery_areas add column if not exists active boolean not null default true;
alter table public.delivery_areas add column if not exists created_at timestamptz not null default now();
alter table public.delivery_areas add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'delivery_areas_fee_non_negative') then
    alter table public.delivery_areas add constraint delivery_areas_fee_non_negative check (fee >= 0);
  end if;
end $$;

create index if not exists delivery_areas_business_id_idx on public.delivery_areas (business_id);
create index if not exists delivery_areas_active_idx on public.delivery_areas (active);

drop trigger if exists delivery_areas_set_updated_at on public.delivery_areas;
create trigger delivery_areas_set_updated_at
before update on public.delivery_areas
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- FAQ entries
-- Requested: question, answer, active
-- ---------------------------------------------------------------------------
create table if not exists public.faq_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  question text not null,
  answer text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.faq_entries add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.faq_entries add column if not exists question text;
alter table public.faq_entries add column if not exists answer text;
alter table public.faq_entries add column if not exists active boolean not null default true;
alter table public.faq_entries add column if not exists created_at timestamptz not null default now();
alter table public.faq_entries add column if not exists updated_at timestamptz not null default now();

create index if not exists faq_entries_business_id_idx on public.faq_entries (business_id);
create index if not exists faq_entries_active_idx on public.faq_entries (active);

drop trigger if exists faq_entries_set_updated_at on public.faq_entries;
create trigger faq_entries_set_updated_at
before update on public.faq_entries
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Reports
-- Requested: date unique, data jsonb, summary, created_at
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  date date not null,
  data jsonb not null default '{}'::jsonb,
  summary text,
  created_at timestamptz not null default now()
);

alter table public.reports add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.reports add column if not exists date date;
alter table public.reports add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.reports add column if not exists summary text;
alter table public.reports add column if not exists created_at timestamptz not null default now();

create unique index if not exists reports_date_uidx on public.reports (date);
create index if not exists reports_business_id_date_idx on public.reports (business_id, date desc);

-- ---------------------------------------------------------------------------
-- Catalog links
-- Requested: token, conversation_id nullable, query, expires_at, created_at
-- ---------------------------------------------------------------------------
create table if not exists public.catalog_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  conversation_id uuid references public.conversations(id) on delete set null,
  query text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.catalog_links add column if not exists token text;
alter table public.catalog_links add column if not exists conversation_id uuid references public.conversations(id) on delete set null;
alter table public.catalog_links add column if not exists query text;
alter table public.catalog_links add column if not exists expires_at timestamptz;
alter table public.catalog_links add column if not exists created_at timestamptz not null default now();

create unique index if not exists catalog_links_token_uidx on public.catalog_links (token);
create index if not exists catalog_links_conversation_id_idx on public.catalog_links (conversation_id);
create index if not exists catalog_links_expires_at_idx on public.catalog_links (expires_at);

-- ---------------------------------------------------------------------------
-- Seller pending actions
-- Requested: action, args jsonb, expires_at
-- ---------------------------------------------------------------------------
create table if not exists public.seller_pending_actions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  action text not null,
  args jsonb not null default '{}'::jsonb,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.seller_pending_actions add column if not exists business_id uuid references public.businesses(id) on delete cascade;
alter table public.seller_pending_actions add column if not exists conversation_id uuid references public.conversations(id) on delete cascade;
alter table public.seller_pending_actions add column if not exists action text;
alter table public.seller_pending_actions add column if not exists args jsonb not null default '{}'::jsonb;
alter table public.seller_pending_actions add column if not exists expires_at timestamptz;
alter table public.seller_pending_actions add column if not exists created_at timestamptz not null default now();

create index if not exists seller_pending_actions_business_id_idx on public.seller_pending_actions (business_id);
create index if not exists seller_pending_actions_expires_at_idx on public.seller_pending_actions (expires_at);

-- ---------------------------------------------------------------------------
-- Processed webhooks
-- Requested: id primary key, created_at
-- ---------------------------------------------------------------------------
create table if not exists public.processed_webhooks (
  id text primary key,
  created_at timestamptz not null default now()
);

alter table public.processed_webhooks add column if not exists created_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- Shop settings (one row)
-- Requested fields listed by user. Singleton enforced via id = true.
-- ---------------------------------------------------------------------------
create table if not exists public.shop_settings (
  id boolean primary key default true,
  shop_name text,
  description text,
  business_hours text,
  agent_name text,
  tone text,
  greeting text,
  seller_phone text,
  bank_name text,
  account_name text,
  account_number text,
  payment_mode text not null default 'bank',
  handoff_rules jsonb not null default '{}'::jsonb,
  handoff_on_missing_area boolean not null default false,
  followup_enabled boolean not null default false,
  followup_after_hours integer not null default 2,
  store_slug text unique,
  store_link_enabled boolean not null default true,
  pickup_address jsonb,
  parcel_weight_kg numeric(10,2) not null default 1,
  parcel_length_cm numeric(10,2) not null default 30,
  parcel_width_cm numeric(10,2) not null default 20,
  parcel_height_cm numeric(10,2) not null default 10,
  use_live_rates boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_settings_singleton check (id = true)
);

alter table public.shop_settings add column if not exists shop_name text;
alter table public.shop_settings add column if not exists description text;
alter table public.shop_settings add column if not exists business_hours text;
alter table public.shop_settings add column if not exists agent_name text;
alter table public.shop_settings add column if not exists tone text;
alter table public.shop_settings add column if not exists greeting text;
alter table public.shop_settings add column if not exists seller_phone text;
alter table public.shop_settings add column if not exists bank_name text;
alter table public.shop_settings add column if not exists account_name text;
alter table public.shop_settings add column if not exists account_number text;
alter table public.shop_settings add column if not exists payment_mode text not null default 'bank';
alter table public.shop_settings add column if not exists handoff_rules jsonb not null default '{}'::jsonb;
alter table public.shop_settings add column if not exists handoff_on_missing_area boolean not null default false;
alter table public.shop_settings add column if not exists followup_enabled boolean not null default false;
alter table public.shop_settings add column if not exists followup_after_hours integer not null default 2;
alter table public.shop_settings add column if not exists store_slug text;
alter table public.shop_settings add column if not exists store_link_enabled boolean not null default true;
alter table public.shop_settings add column if not exists pickup_address jsonb;
alter table public.shop_settings add column if not exists parcel_weight_kg numeric(10,2) not null default 1;
alter table public.shop_settings add column if not exists parcel_length_cm numeric(10,2) not null default 30;
alter table public.shop_settings add column if not exists parcel_width_cm numeric(10,2) not null default 20;
alter table public.shop_settings add column if not exists parcel_height_cm numeric(10,2) not null default 10;
alter table public.shop_settings add column if not exists use_live_rates boolean not null default false;
alter table public.shop_settings add column if not exists created_at timestamptz not null default now();
alter table public.shop_settings add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shop_settings_payment_mode_check') then
    alter table public.shop_settings
      add constraint shop_settings_payment_mode_check
      check (payment_mode in ('bank', 'monnify'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shop_settings_followup_after_hours_check') then
    alter table public.shop_settings
      add constraint shop_settings_followup_after_hours_check
      check (followup_after_hours between 2 and 5);
  end if;
end $$;

create unique index if not exists shop_settings_store_slug_uidx on public.shop_settings (store_slug) where store_slug is not null;

drop trigger if exists shop_settings_set_updated_at on public.shop_settings;
create trigger shop_settings_set_updated_at
before update on public.shop_settings
for each row execute function public.set_updated_at();

-- Ensure the singleton row exists.
insert into public.shop_settings (id)
values (true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Grants. setup.sql only granted service_role on the original five tables.
-- The backend uses the service role for every Lane A query, so without these
-- grants requests fail with "permission denied" and the API returns HTTP 500.
-- Re-running this file is safe and repairs existing installations.
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
grant all privileges on table
  public.businesses,
  public.products,
  public.conversations,
  public.messages,
  public.orders,
  public.delivery_areas,
  public.faq_entries,
  public.reports,
  public.catalog_links,
  public.seller_pending_actions,
  public.processed_webhooks,
  public.shop_settings
  to service_role;

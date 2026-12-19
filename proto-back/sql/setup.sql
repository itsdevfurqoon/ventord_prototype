-- =====================================================================
-- Ventord: full Supabase schema for everything built so far.
-- Run once in Supabase Dashboard > SQL Editor. Safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Your original tables (created only if missing)
-- ---------------------------------------------------------------------
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  niche text,
  price integer not null,
  floor_price integer not null,
  stock integer not null default 0
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  channel text default 'whatsapp',
  status text default 'agent',
  handoff_reason text,
  created_at timestamptz default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations(id),
  role text not null,
  content text,
  tool_trace jsonb,
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations(id),
  items jsonb not null,
  delivery_area text,
  delivery_fee integer default 0,
  total integer not null,
  status text default 'pending',
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 2. Businesses: filled in by the setup wizard (one per account)
--    Login/signup/email confirmation are handled by Supabase Auth
--    (auth.users). The user's name is kept in auth user_metadata.
--    "onboarded" in /auth/me = a row exists here for that user.
-- ---------------------------------------------------------------------
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,

  -- Step 1: your business
  name text not null,
  phone text not null,
  niches text[] not null default '{}',
  address text,
  logo_url text,
  -- [{ "day": "Monday", "open": true, "from": "09:00", "to": "18:00" }, ...]
  hours jsonb not null default '[]'::jsonb,

  -- Step 2: your assistant
  assistant_name text not null,
  assistant_image_url text,
  tone text not null default 'friendly'
    check (tone in ('friendly', 'professional', 'playful')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists businesses_set_updated_at on businesses;
create trigger businesses_set_updated_at
  before update on businesses
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- 3. Link existing tables to a business so each shop sees only its data
-- ---------------------------------------------------------------------
alter table products      add column if not exists business_id uuid references businesses(id) on delete cascade;
alter table products      add column if not exists image_url text;
alter table conversations add column if not exists business_id uuid references businesses(id) on delete cascade;
alter table orders        add column if not exists business_id uuid references businesses(id) on delete cascade;

create index if not exists products_business_idx      on products (business_id);
create index if not exists conversations_business_idx on conversations (business_id);
create index if not exists orders_business_idx        on orders (business_id);
create index if not exists messages_conversation_idx  on messages (conversation_id, created_at);

-- ---------------------------------------------------------------------
-- 4. Row Level Security
--    The backend uses the service role key, which bypasses RLS.
--    These rules protect the data if anyone ever uses the anon key:
--    no policy = no access, and owners can only touch their own rows.
-- ---------------------------------------------------------------------
alter table businesses    enable row level security;
alter table products      enable row level security;
alter table conversations enable row level security;
alter table messages      enable row level security;
alter table orders        enable row level security;

grant usage on schema public to service_role;
grant all privileges on table businesses, products, conversations, messages, orders to service_role;

drop policy if exists "owner manages business" on businesses;
create policy "owner manages business" on businesses
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "owner manages products" on products;
create policy "owner manages products" on products
  for all
  using (business_id in (select id from businesses where owner_id = auth.uid()))
  with check (business_id in (select id from businesses where owner_id = auth.uid()));

drop policy if exists "owner manages conversations" on conversations;
create policy "owner manages conversations" on conversations
  for all
  using (business_id in (select id from businesses where owner_id = auth.uid()))
  with check (business_id in (select id from businesses where owner_id = auth.uid()));

drop policy if exists "owner manages orders" on orders;
create policy "owner manages orders" on orders
  for all
  using (business_id in (select id from businesses where owner_id = auth.uid()))
  with check (business_id in (select id from businesses where owner_id = auth.uid()));

drop policy if exists "owner reads messages" on messages;
create policy "owner reads messages" on messages
  for select
  using (conversation_id in (
    select c.id from conversations c
    join businesses b on b.id = c.business_id
    where b.owner_id = auth.uid()
  ));

-- ---------------------------------------------------------------------
-- 5. Storage bucket for business, assistant, and product images
--    Public read so image URLs work in the chat. Uploads go through the
--    backend (service role), so no public write policy is created.
--    Suggested paths: <business_id>/logo.png, <business_id>/assistant.png,
--    and <business_id>/products/<uuid>.<extension>.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-assets',
  'business-assets',
  true,
  2097152, -- 2 MB, matches the frontend limit
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

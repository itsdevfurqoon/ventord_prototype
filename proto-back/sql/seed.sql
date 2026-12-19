-- proto-back/sql/seed.sql
-- Sample data for local/dev Supabase. No products.
-- Safe to re-run: uses fixed IDs and ON CONFLICT where possible.

-- Shop settings (singleton)
insert into public.shop_settings (
  id, shop_name, description, business_hours, agent_name, tone, greeting, seller_phone,
  bank_name, account_name, account_number, payment_mode, handoff_rules, handoff_on_missing_area,
  followup_enabled, followup_after_hours, store_slug, store_link_enabled,
  pickup_address, parcel_weight_kg, parcel_length_cm, parcel_width_cm, parcel_height_cm, use_live_rates
) values (
  true,
  'Iya Kemi Store',
  'Affordable fashion and beauty picks in Ilorin. We reply fast and deliver same day in many areas.',
  'Mon-Sat 9:00 AM - 7:00 PM',
  'Kemi',
  'friendly',
  'Hi! Welcome to Iya Kemi Store. What are you looking for today?',
  '+2348012345678',
  'GTBank',
  'Iya Kemi Store',
  '0123456789',
  'bank',
  '{"keywords":["refund","complaint","angry","human","manager"],"auto_handoff_on_payment_claim":true}'::jsonb,
  true,
  true,
  2,
  'iya-kemi',
  true,
  '{"line1":"12 Oja Oba Road","city":"Ilorin","state":"Kwara","country":"Nigeria"}'::jsonb,
  1.0, 30, 20, 10,
  false
)
on conflict (id) do update set
  shop_name = excluded.shop_name,
  description = excluded.description,
  business_hours = excluded.business_hours,
  agent_name = excluded.agent_name,
  tone = excluded.tone,
  greeting = excluded.greeting,
  seller_phone = excluded.seller_phone,
  bank_name = excluded.bank_name,
  account_name = excluded.account_name,
  account_number = excluded.account_number,
  payment_mode = excluded.payment_mode,
  handoff_rules = excluded.handoff_rules,
  handoff_on_missing_area = excluded.handoff_on_missing_area,
  followup_enabled = excluded.followup_enabled,
  followup_after_hours = excluded.followup_after_hours,
  store_slug = excluded.store_slug,
  store_link_enabled = excluded.store_link_enabled,
  pickup_address = excluded.pickup_address,
  parcel_weight_kg = excluded.parcel_weight_kg,
  parcel_length_cm = excluded.parcel_length_cm,
  parcel_width_cm = excluded.parcel_width_cm,
  parcel_height_cm = excluded.parcel_height_cm,
  use_live_rates = excluded.use_live_rates,
  updated_at = now();

-- All demo rows belong to the first business in this local database, so the
-- business-scoped Lane A routes actually return them.
--
-- Delivery areas (Ilorin)
insert into public.delivery_areas (id, business_id, name, fee, eta_text, active)
values
  ('11111111-1111-4111-8111-111111111101', (select id from public.businesses order by created_at limit 1), 'Tanke', 1500, 'Same day (1-3 hours)', true),
  ('11111111-1111-4111-8111-111111111102', (select id from public.businesses order by created_at limit 1), 'Taiwo', 1200, 'Same day (1-2 hours)', true),
  ('11111111-1111-4111-8111-111111111103', (select id from public.businesses order by created_at limit 1), 'GRA', 2000, 'Same day (2-4 hours)', true),
  ('11111111-1111-4111-8111-111111111104', (select id from public.businesses order by created_at limit 1), 'University Road', 1500, 'Same day (1-3 hours)', true),
  ('11111111-1111-4111-8111-111111111105', (select id from public.businesses order by created_at limit 1), 'Post Office', 1000, 'Same day (1-2 hours)', true),
  ('11111111-1111-4111-8111-111111111106', (select id from public.businesses order by created_at limit 1), 'Sango', 1800, 'Next day', true)
on conflict (id) do update set
  business_id = excluded.business_id,
  name = excluded.name, fee = excluded.fee, eta_text = excluded.eta_text, active = excluded.active, updated_at = now();

-- FAQ entries
insert into public.faq_entries (id, business_id, question, answer, active)
values
  ('22222222-2222-4222-8222-222222222201', (select id from public.businesses order by created_at limit 1), 'Where are you located?', 'We are in Ilorin, Kwara State. We deliver across Ilorin and can arrange pickup.', true),
  ('22222222-2222-4222-8222-222222222202', (select id from public.businesses order by created_at limit 1), 'How long does delivery take?', 'Delivery within Ilorin is usually same day. Some areas may be next day depending on distance and time of order.', true),
  ('22222222-2222-4222-8222-222222222203', (select id from public.businesses order by created_at limit 1), 'How do I pay?', 'You can pay by bank transfer to the account we share after your order is confirmed. Send your payment reference after transfer.', true),
  ('22222222-2222-4222-8222-222222222204', (select id from public.businesses order by created_at limit 1), 'Do you accept returns?', 'If there is an issue with your item, please contact us within 24 hours of delivery with a photo and we will help.', true),
  ('22222222-2222-4222-8222-222222222205', (select id from public.businesses order by created_at limit 1), 'Se ẹ̀ n gbà owó lórí ìfiránṣẹ́?', 'Bẹ́ẹ̀ ni, owó ìfiránṣẹ́ dá lórí agbègbè rẹ ní Ilorin. A máa sọ iye rẹ kí o tó sanwó.', true)
on conflict (id) do update set
  business_id = excluded.business_id,
  question = excluded.question, answer = excluded.answer, active = excluded.active, updated_at = now();

-- Conversations (5 states, mixed languages)
insert into public.conversations (id, business_id, customer_name, customer_phone, channel, status, handoff_reason, unread, created_at, updated_at)
values
  ('33333333-3333-4333-8333-333333333301', (select id from public.businesses order by created_at limit 1), 'Aisha Bello', '+2348031110001', 'whatsapp', 'agent', null, false, now() - interval '2 hours', now() - interval '10 minutes'),
  ('33333333-3333-4333-8333-333333333302', (select id from public.businesses order by created_at limit 1), 'Tunde Adeyemi', '+2348031110002', 'simulated', 'needs_seller', 'Customer asked for bulk discount', true, now() - interval '3 hours', now() - interval '45 minutes'),
  ('33333333-3333-4333-8333-333333333303', (select id from public.businesses order by created_at limit 1), 'Kemi Ogun', '+2348031110003', 'store link', 'awaiting_payment', null, false, now() - interval '5 hours', now() - interval '1 hour'),
  ('33333333-3333-4333-8333-333333333304', (select id from public.businesses order by created_at limit 1), 'Sade Yusuf', '+2348031110004', 'whatsapp', 'paid', null, false, now() - interval '1 day', now() - interval '2 hours'),
  ('33333333-3333-4333-8333-333333333305', (select id from public.businesses order by created_at limit 1), 'Ibrahim Musa', '+2348031110005', 'simulated', 'agent', null, true, now() - interval '30 minutes', now() - interval '5 minutes')
on conflict (id) do update set
  business_id = excluded.business_id,
  customer_name = excluded.customer_name,
  customer_phone = excluded.customer_phone,
  channel = excluded.channel,
  status = excluded.status,
  handoff_reason = excluded.handoff_reason,
  unread = excluded.unread,
  updated_at = excluded.updated_at;

-- Messages (English, Pidgin, Yoruba)
insert into public.messages (id, conversation_id, role, type, content, payload, tool_trace, created_at)
values
  -- Conversation 1 (English, agent)
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'customer', 'text', 'Hi, do you have black sandals in size 42?', null, null, now() - interval '25 minutes'),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', 'agent', 'text', 'Hello! Yes, we have black sandals available. What delivery area in Ilorin should I use for your quote?', null, null, now() - interval '24 minutes'),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333301', 'customer', 'text', 'Tanke. How much is delivery?', null, null, now() - interval '12 minutes'),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333301', 'agent', 'text', 'Delivery to Tanke is ₦1,500 (same day, 1-3 hours). Would you like to place the order?', null, null, now() - interval '10 minutes'),

  -- Conversation 2 (Pidgin, needs seller)
  ('44444444-4444-4444-8444-444444444405', '33333333-3333-4333-8333-333333333302', 'customer', 'text', 'Abeg I wan buy 10 Ankara gowns for wedding. You fit reduce price?', null, null, now() - interval '55 minutes'),
  ('44444444-4444-4444-8444-444444444406', '33333333-3333-4333-8333-333333333302', 'agent', 'text', 'I fit help you with the order, but for bulk discount the seller go need confirm am. I don notify the seller now.', null, null, now() - interval '54 minutes'),
  ('44444444-4444-4444-8444-444444444407', '33333333-3333-4333-8333-333333333302', 'system', 'text', 'Handoff requested: Customer asked for bulk discount.', '{"reason":"bulk_discount"}'::jsonb, null, now() - interval '54 minutes'),

  -- Conversation 3 (English, awaiting payment)
  ('44444444-4444-4444-8444-444444444408', '33333333-3333-4333-8333-333333333303', 'customer', 'text', 'I want the Vitamin C serum. Deliver to GRA.', null, null, now() - interval '2 hours'),
  ('44444444-4444-4444-8444-444444444409', '33333333-3333-4333-8333-333333333303', 'agent', 'text', 'Order confirmed. Your total is ₦11,000 including delivery to GRA. Please pay to GTBank 0123456789 (Iya Kemi Store) and send your payment reference.', '{"kind":"payment_instructions"}'::jsonb, null, now() - interval '119 minutes'),
  ('44444444-4444-4444-8444-444444444410', '33333333-3333-4333-8333-333333333303', 'customer', 'text', 'I have paid. Ref: GTB-22991.', null, null, now() - interval '1 hour'),

  -- Conversation 4 (Yoruba, paid)
  ('44444444-4444-4444-8444-444444444411', '33333333-3333-4333-8333-333333333304', 'customer', 'text', 'Ẹ n lẹ́, ṣe ẹ ní cream fún irun?', null, null, now() - interval '26 hours'),
  ('44444444-4444-4444-8444-444444444412', '33333333-3333-4333-8333-333333333304', 'agent', 'text', 'Bẹ́ẹ̀ ni, a ní coconut hair cream. Ṣé kí n fi sí ìbéèrè rẹ? Ẹ jọ̀wọ́ sọ orúkọ, nọ́mbà fóònù, àti agbègbè tí a máa fi ránṣẹ́ sí.', null, null, now() - interval '26 hours'),
  ('44444444-4444-4444-8444-444444444413', '33333333-3333-4333-8333-333333333304', 'customer', 'text', 'Mo ti sanwo. E seun!', null, null, now() - interval '25 hours'),
  ('44444444-4444-4444-8444-444444444414', '33333333-3333-4333-8333-333333333304', 'system', 'text', 'Payment confirmed by seller. Order moved to dispatch.', '{"event":"order_paid"}'::jsonb, null, now() - interval '2 hours'),

  -- Conversation 5 (Pidgin, agent)
  ('44444444-4444-4444-8444-444444444415', '33333333-3333-4333-8333-333333333305', 'customer', 'text', 'How far? Una dey open today?', null, null, now() - interval '6 minutes'),
  ('44444444-4444-4444-8444-444444444416', '33333333-3333-4333-8333-333333333305', 'agent', 'text', 'We dey open today from 9:00 AM to 7:00 PM. Wetin you wan buy?', null, null, now() - interval '5 minutes')
on conflict (id) do update set
  conversation_id = excluded.conversation_id,
  role = excluded.role,
  type = excluded.type,
  content = excluded.content,
  payload = excluded.payload,
  tool_trace = excluded.tool_trace;

-- Orders (4, different statuses). The legacy lock trigger blocks the upsert,
-- so pause it while seeding and restore it (with the Lane A-compatible rule) after.
drop trigger if exists orders_lock_fields on public.orders;
insert into public.orders (
  id, business_id, conversation_id, items, subtotal, delivery_area, delivery_fee, total, status,
  payment_status, payment_claimed_at, payment_reference, customer_name, customer_phone,
  delivery_address, delivery_method, courier_name, delivery_status, delivery_note,
  tracking_token, followed_up_at, created_at
)
values
  (
    '55555555-5555-4555-8555-555555555501',
    (select id from public.businesses order by created_at limit 1),
    '33333333-3333-4333-8333-333333333301',
    '[{"name":"Leather Sandals","unit_price":12000,"quantity":1,"line_total":12000}]'::jsonb,
    12000, 'Tanke', 1500, 13500, 'pending',
    'unpaid', null, null, 'Aisha Bello', '+2348031110001',
    '{"area":"Tanke","city":"Ilorin"}'::jsonb, 'area', null, 'pending', null,
    'trk_aisha_tanke_001', null, now() - interval '20 minutes'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    (select id from public.businesses order by created_at limit 1),
    '33333333-3333-4333-8333-333333333303',
    '[{"name":"Vitamin C Face Serum","unit_price":9000,"quantity":1,"line_total":9000}]'::jsonb,
    9000, 'GRA', 2000, 11000, 'awaiting_payment',
    'unpaid', now() - interval '50 minutes', 'GTB-22991', 'Kemi Ogun', '+2348031110003',
    '{"area":"GRA","city":"Ilorin"}'::jsonb, 'area', null, 'pending', 'Customer says payment made, awaiting confirmation',
    'trk_kemi_gra_002', null, now() - interval '2 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    (select id from public.businesses order by created_at limit 1),
    '33333333-3333-4333-8333-333333333304',
    '[{"name":"Coconut Hair Cream","unit_price":4000,"quantity":2,"line_total":8000}]'::jsonb,
    8000, 'Taiwo', 1200, 9200, 'paid',
    'paid', now() - interval '25 hours', 'TRF-88421', 'Sade Yusuf', '+2348031110004',
    '{"area":"Taiwo","city":"Ilorin","note":"Call before delivery"}'::jsonb, 'area', 'Sendbox', 'to_dispatch', 'Pack carefully',
    'trk_sade_taiwo_003', now() - interval '30 minutes', now() - interval '1 day'
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    (select id from public.businesses order by created_at limit 1),
    '33333333-3333-4333-8333-333333333302',
    '[{"name":"Ankara Gown","unit_price":18500,"quantity":1,"line_total":18500},{"name":"Beaded Handbag","unit_price":14500,"quantity":1,"line_total":14500}]'::jsonb,
    33000, 'University Road', 1500, 34500, 'paid',
    'paid', now() - interval '3 days', 'USSD-5510', 'Tunde Adeyemi', '+2348031110002',
    '{"area":"University Road","city":"Ilorin"}'::jsonb, 'area', 'GIGL', 'delivered', 'Delivered at gate',
    'trk_tunde_uni_004', now() - interval '2 days', now() - interval '3 days'
  )
on conflict (id) do update set
  business_id = excluded.business_id,
  conversation_id = excluded.conversation_id,
  items = excluded.items,
  subtotal = excluded.subtotal,
  delivery_area = excluded.delivery_area,
  delivery_fee = excluded.delivery_fee,
  total = excluded.total,
  status = excluded.status,
  payment_status = excluded.payment_status,
  payment_claimed_at = excluded.payment_claimed_at,
  payment_reference = excluded.payment_reference,
  customer_name = excluded.customer_name,
  customer_phone = excluded.customer_phone,
  delivery_address = excluded.delivery_address,
  delivery_method = excluded.delivery_method,
  courier_name = excluded.courier_name,
  delivery_status = excluded.delivery_status,
  delivery_note = excluded.delivery_note,
  tracking_token = excluded.tracking_token,
  followed_up_at = excluded.followed_up_at;

-- Restore the order lock with the fields Lane A is allowed to change.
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

-- Reports (2)
insert into public.reports (id, business_id, date, data, summary, created_at)
values
  (
    '66666666-6666-4666-8666-666666666601',
    (select id from public.businesses order by created_at limit 1),
    (current_date - interval '1 day')::date,
    '{"orders_today":3,"paid_revenue":42700,"awaiting_payment_amount":11000,"top_products":[{"name":"Coconut Hair Cream","quantity":2},{"name":"Vitamin C Face Serum","quantity":1}],"needs_seller_count":1,"waiting_over_30_minutes":1,"low_stock_products":[{"name":"Lace Aso Ebi Set","stock":3}]}'::jsonb,
    'Yesterday: 3 orders, ₦42,700 paid revenue. 1 conversation needs seller and 1 has been waiting over 30 minutes.',
    now() - interval '1 day'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    (select id from public.businesses order by created_at limit 1),
    current_date,
    '{"orders_today":2,"paid_revenue":0,"awaiting_payment_amount":24500,"top_products":[{"name":"Leather Sandals","quantity":1},{"name":"Vitamin C Face Serum","quantity":1}],"needs_seller_count":1,"waiting_over_30_minutes":1,"low_stock_products":[{"name":"Lace Aso Ebi Set","stock":3}]}'::jsonb,
    'Today: 2 orders so far, no confirmed paid revenue yet. ₦24,500 is awaiting payment.',
    now() - interval '1 hour'
  )
on conflict (date) do update set
  business_id = excluded.business_id,
  data = excluded.data,
  summary = excluded.summary;

-- Catalog links
insert into public.catalog_links (id, token, conversation_id, query, expires_at, created_at)
values
  ('77777777-7777-4777-8777-777777777701', 'cat_demo_tanke_sandals', '33333333-3333-4333-8333-333333333301', 'black sandals', now() + interval '3 days', now() - interval '15 minutes'),
  ('77777777-7777-4777-8777-777777777702', 'cat_demo_serum', '33333333-3333-4333-8333-333333333303', 'vitamin c serum', now() - interval '1 day', now() - interval '2 days')
on conflict (id) do update set
  token = excluded.token,
  conversation_id = excluded.conversation_id,
  query = excluded.query,
  expires_at = excluded.expires_at;

-- Seller pending actions
insert into public.seller_pending_actions (id, business_id, conversation_id, action, args, expires_at, created_at)
values
  ('88888888-8888-4888-8888-888888888801', (select id from public.businesses order by created_at limit 1), '33333333-3333-4333-8333-333333333302', 'approve_bulk_discount', '{"percent":10,"conversation_id":"33333333-3333-4333-8333-333333333302"}'::jsonb, now() + interval '1 day', now() - interval '45 minutes'),
  ('88888888-8888-4888-8888-888888888802', (select id from public.businesses order by created_at limit 1), '33333333-3333-4333-8333-333333333303', 'confirm_payment', '{"order_id":"55555555-5555-4555-8555-555555555502","reference":"GTB-22991"}'::jsonb, now() + interval '2 hours', now() - interval '30 minutes')
on conflict (id) do update set
  business_id = excluded.business_id,
  conversation_id = excluded.conversation_id,
  action = excluded.action,
  args = excluded.args,
  expires_at = excluded.expires_at;

-- Processed webhooks
insert into public.processed_webhooks (id, created_at)
values
  ('wa_msg_demo_001', now() - interval '2 hours'),
  ('wa_msg_demo_002', now() - interval '1 hour')
on conflict (id) do nothing;

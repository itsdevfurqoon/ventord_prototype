import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { admin } from '../agent/supabase.js'
import { getBusinessId } from '../lib/business.js'
import { HttpError, parse } from '../lib/errors.js'
import { requireAuth, userIdOf } from '../middleware/auth.js'
import { addMessage } from '../services/messages.js'
import { handleMessage } from '../services/agent.js'
import { onOrderPaid } from '../services/orderPaid.js'

export const laneARouter = Router()
laneARouter.use(requireAuth)

const idParam = z.object({ id: z.uuid() })
const createConversationBody = z.object({
  customer_name: z.string().trim().max(100).optional(),
  customer_phone: z.string().trim().max(30).optional(),
  channel: z.enum(['simulated', 'whatsapp', 'store link']).optional(),
})
const postMessageBody = z.object({
  content: z.string().trim().min(1).max(2000),
  as: z.enum(['customer', 'seller']).default('customer'),
  type: z.enum(['text', 'image']).optional(),
  payload: z.unknown().optional(),
})
const patchOrderBody = z.object({
  payment_status: z.enum(['unpaid', 'paid']).optional(),
  delivery_status: z.enum(['pending', 'out_for_delivery', 'delivered', 'cancelled', 'to_dispatch', 'on_the_way', 'failed']).optional(),
  delivery_note: z.string().max(500).nullable().optional(),
  mark_paid: z.boolean().optional(),
})

const ORDER_COLS = 'id,conversation_id,invoice_number,share_token,items,subtotal,delivery_area,delivery_fee,total,status,payment_status,payment_claimed_at,payment_reference,customer_name,customer_phone,delivery_address,delivery_method,courier_name,delivery_status,delivery_note,tracking_token,followed_up_at,created_at,updated_at'

function asMsg(row: any) {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    role: row.role,
    type: row.type,
    content: row.content ?? null,
    payload: row.payload ?? null,
    tool_trace: row.tool_trace ?? null,
    created_at: row.created_at,
  }
}

laneARouter.get('/conversations', async (_req, res) => {
  const { data, error } = await admin
    .from('conversations')
    .select('id,customer_name,customer_phone,channel,status,handoff_reason,unread,created_at,updated_at')
    .order('updated_at', { ascending: false })
    .limit(200)
  if (error) throw new HttpError(500, 'Could not load conversations.')
  const ids = (data ?? []).map((c: any) => c.id)
  let lastByConv = new Map<string, any>()
  if (ids.length) {
    const { data: msgs } = await admin
      .from('messages')
      .select('conversation_id,content,role,type,created_at')
      .in('conversation_id', ids)
      .order('created_at', { ascending: false })
      .limit(1000)
    for (const m of msgs ?? [] as any[]) {
      if (!lastByConv.has(m.conversation_id)) lastByConv.set(m.conversation_id, m)
    }
  }
  const conversations = (data ?? []).map((c: any) => ({
    ...c,
    last_message: lastByConv.get(c.id)?.content ?? null,
    last_message_role: lastByConv.get(c.id)?.role ?? null,
    last_message_at: lastByConv.get(c.id)?.created_at ?? c.updated_at,
  }))
  res.json({ conversations })
})

laneARouter.post('/conversations', async (req, res) => {
  const body = parse(createConversationBody, req.body ?? {})
  const { data, error } = await admin
    .from('conversations')
    .insert({
      customer_name: body.customer_name || null,
      customer_phone: body.customer_phone || null,
      channel: body.channel ?? 'simulated',
      status: 'agent',
      unread: false,
    })
    .select('id,customer_name,customer_phone,channel,status,handoff_reason,unread,created_at,updated_at')
    .single()
  if (error || !data) throw new HttpError(500, 'Could not create conversation.')
  res.status(201).json({ conversation: data })
})

laneARouter.get('/conversations/:id/messages', async (req, res) => {
  const { id } = parse(idParam, req.params)
  const { data: conv, error: cErr } = await admin
    .from('conversations')
    .select('id,customer_name,customer_phone,channel,status,handoff_reason,unread,created_at,updated_at')
    .eq('id', id)
    .maybeSingle()
  if (cErr) throw new HttpError(500, 'Could not load conversation.')
  if (!conv) throw new HttpError(404, 'Conversation not found.')

  const { data: messages, error } = await admin
    .from('messages')
    .select('id,conversation_id,role,type,content,payload,tool_trace,created_at')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true })
    .limit(500)
  if (error) throw new HttpError(500, 'Could not load messages.')

  await admin.from('conversations').update({ unread: false }).eq('id', id)
  res.json({ conversation: conv, messages: (messages ?? []).map(asMsg) })
})

laneARouter.post('/conversations/:id/messages', async (req, res) => {
  const { id } = parse(idParam, req.params)
  const body = parse(postMessageBody, req.body)
  const { data: conv } = await admin.from('conversations').select('id,status').eq('id', id).maybeSingle()
  if (!conv) throw new HttpError(404, 'Conversation not found.')

  if (body.as === 'seller') {
    const msg = await addMessage(id, 'seller', body.type ?? 'text', body.content, body.payload)
    await admin.from('conversations').update({ status: 'needs_seller', unread: false, updated_at: new Date().toISOString() }).eq('id', id)
    res.status(201).json({ message: msg, agent: null })
    return
  }

  const msg = await addMessage(id, 'customer', body.type ?? 'text', body.content, body.payload)
  const agent = await handleMessage(id, body.content)
  const { data: messages } = await admin
    .from('messages')
    .select('id,conversation_id,role,type,content,payload,tool_trace,created_at')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true })
    .limit(500)
  res.status(201).json({ message: msg, agent, messages: (messages ?? []).map(asMsg) })
})

laneARouter.post('/conversations/:id/takeover', async (req, res) => {
  const { id } = parse(idParam, req.params)
  const { data, error } = await admin
    .from('conversations')
    .update({ status: 'needs_seller', handoff_reason: 'Seller took over', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id,status,handoff_reason')
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not take over conversation.')
  if (!data) throw new HttpError(404, 'Conversation not found.')
  await addMessage(id, 'system', 'text', 'Seller took over this conversation.', { event: 'takeover' })
  res.json({ conversation: data })
})

laneARouter.post('/conversations/:id/handback', async (req, res) => {
  const { id } = parse(idParam, req.params)
  const { data, error } = await admin
    .from('conversations')
    .update({ status: 'agent', handoff_reason: null, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id,status,handoff_reason')
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not hand back conversation.')
  if (!data) throw new HttpError(404, 'Conversation not found.')
  await addMessage(id, 'system', 'text', 'Seller handed the conversation back to the agent.', { event: 'handback' })
  res.json({ conversation: data })
})

// Orders (Lane A)
laneARouter.get('/orders', async (_req, res) => {
  const { data, error } = await admin.from('orders').select(ORDER_COLS).order('created_at', { ascending: false }).limit(500)
  if (error) throw new HttpError(500, 'Could not load orders.')
  res.json({ orders: data ?? [] })
})

laneARouter.get('/orders/:id', async (req, res) => {
  const { id } = parse(idParam, req.params)
  const { data, error } = await admin.from('orders').select(ORDER_COLS).eq('id', id).maybeSingle()
  if (error) throw new HttpError(500, 'Could not load order.')
  if (!data) throw new HttpError(404, 'Order not found.')
  res.json({ order: data })
})

async function patchOrder(req: any, res: any) {
  const { id } = parse(idParam, req.params)
  const body = parse(patchOrderBody, req.body)
  const { data: existing, error: exErr } = await admin.from('orders').select(ORDER_COLS).eq('id', id).maybeSingle()
  if (exErr) throw new HttpError(500, 'Could not load order.')
  if (!existing) throw new HttpError(404, 'Order not found.')
  const before = existing as any

  if (body.mark_paid || body.payment_status === 'paid') {
    const result = await onOrderPaid(id)
    if (!result.ok) throw new HttpError(400, result.error)
    const { data: updated } = await admin.from('orders').select(ORDER_COLS).eq('id', id).maybeSingle()
    if (before.conversation_id) {
      await addMessage(before.conversation_id, 'system', 'text', `Order marked as paid by seller.`, { event: 'order_paid', order_id: id })
      await admin.from('conversations').update({ status: 'paid', updated_at: new Date().toISOString() }).eq('id', before.conversation_id)
    }
    return res.json({ order: updated })
  }

  const changes: Record<string, unknown> = {}
  if (body.payment_status) changes.payment_status = body.payment_status
  if (body.delivery_status) changes.delivery_status = body.delivery_status
  if (body.delivery_note !== undefined) changes.delivery_note = body.delivery_note
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Nothing to update.')

  const { data: updated, error } = await admin.from('orders').update(changes).eq('id', id).select(ORDER_COLS).maybeSingle()
  if (error) throw new HttpError(500, 'Could not update order.')
  if (!updated) throw new HttpError(404, 'Order not found.')
  const after = updated as any

  if (before.conversation_id) {
    const notes: string[] = []
    if (body.payment_status && body.payment_status !== before.payment_status) notes.push(`Payment status changed to ${body.payment_status}.`)
    if (body.delivery_status && body.delivery_status !== before.delivery_status) notes.push(`Delivery status changed to ${body.delivery_status}.`)
    if (body.delivery_note !== undefined && body.delivery_note !== before.delivery_note) notes.push(`Delivery note updated.`)
    for (const note of notes) {
      await addMessage(before.conversation_id, 'system', 'text', note, { event: 'order_status_change', order_id: id })
    }
  }

  res.json({ order: after })
}

laneARouter.patch('/orders/:id', patchOrder)
laneARouter.put('/orders/:id', patchOrder)

/* -------------------------------------------------------------------------- */
/* Lane A: settings, store link, knowledge base and delivery                  */
/* These handlers are registered on the /lane-a router and, for the literal    */
/* paths used by the UI, on a root-level router mounted once in index.ts.      */
/* -------------------------------------------------------------------------- */

const SETTINGS_COLS =
  'id, shop_name, description, business_hours, agent_name, tone, greeting, seller_phone, bank_name, account_name, account_number, payment_mode, handoff_rules, handoff_on_missing_area, followup_enabled, followup_after_hours, store_slug, store_link_enabled, pickup_address, parcel_weight_kg, parcel_length_cm, parcel_width_cm, parcel_height_cm, use_live_rates, created_at, updated_at'

const slugSchema = z
  .string()
  .trim()
  .min(2, 'Link must be at least 2 characters.')
  .max(60, 'Link is too long.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes.')

const optionalString = (max: number) => z.string().trim().max(max).nullable().optional()
const emptyOr = (schema: z.ZodString) => schema.nullable().optional().or(z.literal(''))

const settingsBody = z.object({
  shop_name: optionalString(100),
  description: optionalString(500),
  business_hours: optionalString(200),
  seller_phone: emptyOr(z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, 'Enter a phone number in international format.')),
  bank_name: optionalString(100),
  account_name: optionalString(100),
  account_number: emptyOr(z.string().trim().regex(/^\d{10}$/, 'Account number must be 10 digits.')),
  payment_mode: z.enum(['bank', 'monnify']).optional(),
  handoff_rules: z.record(z.string(), z.unknown()).optional(),
  handoff_on_missing_area: z.boolean().optional(),
  followup_enabled: z.boolean().optional(),
  followup_after_hours: z.number().int().min(2).max(5).optional(),
  agent_name: optionalString(50),
  tone: z.enum(['friendly', 'professional', 'playful']).optional(),
  greeting: optionalString(500),
  pickup_address: z.record(z.string(), z.unknown()).nullable().optional(),
  parcel_weight_kg: z.number().min(0).max(1000).optional(),
  parcel_length_cm: z.number().min(0).max(1000).optional(),
  parcel_width_cm: z.number().min(0).max(1000).optional(),
  parcel_height_cm: z.number().min(0).max(1000).optional(),
  use_live_rates: z.boolean().optional(),
})

const storeLinkBody = z.object({
  store_slug: slugSchema.optional(),
  store_link_enabled: z.boolean().optional(),
})

const faqBody = z.object({
  question: z.string().trim().min(1, 'Enter a question.').max(300),
  answer: z.string().trim().min(1, 'Enter an answer.').max(2000),
  active: z.boolean().optional().default(true),
})

const areaBody = z.object({
  name: z.string().trim().min(1, 'Enter an area name.').max(120),
  fee: z.number().min(0, 'Fee cannot be negative.').max(100_000_000, 'Fee is too large.'),
  eta_text: z.string().trim().max(120).nullable().optional(),
  active: z.boolean().optional().default(true),
})

const DELIVERY_COLS =
  'id, conversation_id, invoice_number, items, subtotal, delivery_area, delivery_fee, total, payment_status, payment_claimed_at, payment_reference, customer_name, customer_phone, delivery_address, delivery_method, courier_name, delivery_status, delivery_note, tracking_token, created_at, updated_at'

const deliveryPatchBody = z.object({
  delivery_status: z.enum(['pending', 'to_dispatch', 'on_the_way', 'out_for_delivery', 'delivered', 'failed', 'cancelled']).optional(),
  delivery_note: z.string().trim().max(500).nullable().optional(),
  failure_reason: z.string().trim().max(500).optional(),
})

async function loadSettings() {
  const { data, error } = await admin.from('shop_settings').select(SETTINGS_COLS).eq('id', true).maybeSingle()
  if (error) throw new HttpError(500, 'Could not load settings.')
  return (data ?? {
    id: true,
    payment_mode: 'bank',
    handoff_rules: {},
    handoff_on_missing_area: false,
    followup_enabled: false,
    followup_after_hours: 2,
    store_link_enabled: true,
    use_live_rates: false,
    parcel_weight_kg: 1,
    parcel_length_cm: 30,
    parcel_width_cm: 20,
    parcel_height_cm: 10,
  }) as Record<string, any>
}

function storeLinkPayload(settings: Record<string, any>) {
  const current = typeof settings.store_slug === 'string' && settings.store_slug ? settings.store_slug : null
  return {
    slug: current,
    enabled: settings.store_link_enabled !== false,
    url: current ? `/s/${current}` : null,
  }
}

async function syncDeliveryOptions(businessId: string) {
  const { data, error } = await admin
    .from('delivery_areas')
    .select('name, fee, eta_text')
    .eq('business_id', businessId)
    .eq('active', true)
    .order('name')
    .limit(200)
  if (error) return
  const options = (data ?? []).map((area: any) => ({
    id: String(area.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    label: String(area.name),
    fee: Math.round(Number(area.fee) || 0),
    ...(typeof area.eta_text === 'string' && area.eta_text.trim() ? { eta: area.eta_text.trim() } : {}),
  }))
  await admin.from('businesses').update({ delivery_options: options }).eq('id', businessId)
}

function addressText(address: unknown): string | null {
  if (!address || typeof address !== 'object') return null
  const a = address as Record<string, unknown>
  return [a.line1, a.city, a.state, a.country]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(', ') || null
}

async function mirrorStoreLinkToBusiness(req: any, slug: string | null, enabled: boolean) {
  try {
    const businessId = await getBusinessId(userIdOf(req))
    const { error } = await admin
      .from('businesses')
      .update({ store_slug: slug, store_link_enabled: enabled })
      .eq('id', businessId)
    if (error) {
      const message = String(error.message ?? '')
      if (/duplicate|unique/i.test(message)) throw new HttpError(400, 'That store link is already taken. Try another.')
      console.error('[laneA] could not mirror store link:', message)
    }
  } catch (e) {
    if (e instanceof HttpError) throw e
    // Setup may not be complete yet; shop_settings still holds the source of truth.
  }
}

function registerLaneASettingsRoutes(base: Router, authenticated: boolean) {
  // Handlers are shared between the authenticated /lane-a router and the
  // literal root paths used by the UI. Only the root copies need the guard;
  // applying it router-wide would block public storefront requests.
  type Handler = (req: any, res: any, next?: any) => any
  const guard: Handler[] = authenticated ? [] : [requireAuth]
  const attach = (method: 'get' | 'put' | 'post' | 'patch' | 'delete') =>
    (path: string, ...handlers: Handler[]) => (base as any)[method](path, ...guard, ...handlers)
  const router = {
    get: attach('get'),
    put: attach('put'),
    post: attach('post'),
    patch: attach('patch'),
    delete: attach('delete'),
  }

  // ---- Settings ----
  router.get('/settings', async (_req, res) => {
    res.json({ settings: await loadSettings() })
  })

  router.put('/settings', async (req, res) => {
    const body = parse(settingsBody, req.body ?? {})
    const current = await loadSettings()
    const changes: Record<string, unknown> = {}
    const raw = body as Record<string, unknown>
    for (const key of Object.keys(raw)) {
      if (raw[key] !== undefined) changes[key] = raw[key] === '' ? null : raw[key]
    }
    if (body.handoff_rules !== undefined) {
      const previous = current.handoff_rules && typeof current.handoff_rules === 'object' ? current.handoff_rules : {}
      changes.handoff_rules = { ...previous, ...body.handoff_rules }
    }

    const { data, error } = await admin.from('shop_settings').update(changes).eq('id', true).select(SETTINGS_COLS).maybeSingle()
    if (error) throw new HttpError(500, 'Could not save your settings.')
    if (!data) throw new HttpError(404, 'Shop settings not found. Run the database schema first.')

    // Keep the public storefront in sync with the admin settings.
    try {
      const businessId = await getBusinessId(userIdOf(req))
      const mirror: Record<string, unknown> = {}
      if (body.shop_name !== undefined) mirror.name = body.shop_name
      if (body.seller_phone !== undefined) mirror.phone = body.seller_phone || null
      if (body.agent_name !== undefined) mirror.assistant_name = body.agent_name
      if (body.pickup_address !== undefined) mirror.address = addressText(body.pickup_address)
      if (
        body.payment_mode !== undefined || body.bank_name !== undefined ||
        body.account_name !== undefined || body.account_number !== undefined
      ) {
        const saved = data as Record<string, any>
        mirror.payment_instructions = {
          mode: saved.payment_mode ?? 'bank',
          ...(saved.bank_name ? { bank_name: saved.bank_name } : {}),
          ...(saved.account_name ? { account_name: saved.account_name } : {}),
          ...(saved.account_number ? { account_number: saved.account_number } : {}),
        }
      }
      if (Object.keys(mirror).length) await admin.from('businesses').update(mirror).eq('id', businessId)
      if (body.use_live_rates !== undefined || body.parcel_weight_kg !== undefined ||
          body.parcel_length_cm !== undefined || body.parcel_width_cm !== undefined || body.parcel_height_cm !== undefined) {
        await syncDeliveryOptions(businessId)
      }
    } catch {
      // Non-fatal: the agent reads shop_settings directly.
    }

    res.json({ settings: data })
  })

  // ---- Permanent store link ----
  router.get('/settings/store-link', async (_req, res) => {
    res.json({ storeLink: storeLinkPayload(await loadSettings()) })
  })

  router.put('/settings/store-link', async (req, res) => {
    const body = parse(storeLinkBody, req.body ?? {})
    const changes: Record<string, unknown> = {}
    if (body.store_slug !== undefined) changes.store_slug = body.store_slug
    if (body.store_link_enabled !== undefined) changes.store_link_enabled = body.store_link_enabled
    if (Object.keys(changes).length === 0) throw new HttpError(400, 'Nothing to update.')

    const { data, error } = await admin.from('shop_settings').update(changes).eq('id', true).select(SETTINGS_COLS).maybeSingle()
    if (error) throw new HttpError(500, 'Could not save your store link.')
    if (!data) throw new HttpError(404, 'Shop settings not found.')

    const settings = data as Record<string, any>
    await mirrorStoreLinkToBusiness(req, settings.store_slug ?? null, settings.store_link_enabled !== false)
    res.json({ storeLink: storeLinkPayload(settings) })
  })

  router.post('/settings/store-link/regenerate', async (req, res) => {
    const settings = await loadSettings()
    const base = typeof settings.store_slug === 'string' && settings.store_slug
      ? settings.store_slug.replace(/-[a-z0-9]{6}$/, '').slice(0, 40)
      : 'my-shop'
    let next = `${base}-${randomBytes(4).toString('hex')}`
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data } = await admin.from('businesses').select('id').eq('store_slug', next).maybeSingle()
      if (!data) break
      next = `${base}-${randomBytes(4).toString('hex')}`
    }
    const { data, error } = await admin
      .from('shop_settings')
      .update({ store_slug: next })
      .eq('id', true)
      .select(SETTINGS_COLS)
      .maybeSingle()
    if (error) throw new HttpError(500, 'Could not regenerate your store link.')
    if (!data) throw new HttpError(404, 'Shop settings not found.')

    const updated = data as Record<string, any>
    await mirrorStoreLinkToBusiness(req, next, updated.store_link_enabled !== false)
    res.json({ storeLink: storeLinkPayload(updated) })
  })

  // ---- FAQ / knowledge base ----
  router.get('/faq', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { data, error } = await admin
      .from('faq_entries')
      .select('id, question, answer, active, created_at, updated_at')
      .eq('business_id', businessId)
      .order('created_at', { ascending: true })
      .limit(200)
    if (error) throw new HttpError(500, 'Could not load your FAQs.')
    res.json({ faqs: data ?? [] })
  })

  router.post('/faq', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const body = parse(faqBody, req.body ?? {})
    const { data, error } = await admin.from('faq_entries').insert({ ...body, business_id: businessId }).select('id, question, answer, active, created_at, updated_at').single()
    if (error) throw new HttpError(500, 'Could not add the FAQ.')
    res.status(201).json({ faq: data })
  })

  router.put('/faq/:id', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { id } = parse(idParam, req.params)
    const body = parse(faqBody, req.body ?? {})
    const { data, error } = await admin
      .from('faq_entries')
      .update(body)
      .eq('id', id)
      .eq('business_id', businessId)
      .select('id, question, answer, active, created_at, updated_at')
      .maybeSingle()
    if (error) throw new HttpError(500, 'Could not update the FAQ.')
    if (!data) throw new HttpError(404, 'FAQ not found.')
    res.json({ faq: data })
  })

  router.delete('/faq/:id', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { id } = parse(idParam, req.params)
    const { data, error } = await admin.from('faq_entries').delete().eq('id', id).eq('business_id', businessId).select('id')
    if (error) throw new HttpError(500, 'Could not delete the FAQ.')
    if (!data || data.length === 0) throw new HttpError(404, 'FAQ not found.')
    res.json({ message: 'FAQ deleted.' })
  })

  // ---- Delivery areas and fees ----
  router.get('/delivery-areas', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { data, error } = await admin
      .from('delivery_areas')
      .select('id, name, fee, eta_text, active, created_at, updated_at')
      .eq('business_id', businessId)
      .order('name')
      .limit(200)
    if (error) throw new HttpError(500, 'Could not load delivery areas.')
    res.json({ areas: data ?? [] })
  })

  router.post('/delivery-areas', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const body = parse(areaBody, req.body ?? {})
    const { data, error } = await admin
      .from('delivery_areas')
      .insert({ ...body, business_id: businessId })
      .select('id, name, fee, eta_text, active, created_at, updated_at')
      .single()
    if (error) throw new HttpError(500, 'Could not add the delivery area.')
    await syncDeliveryOptions(businessId)
    res.status(201).json({ area: data })
  })

  router.put('/delivery-areas/:id', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { id } = parse(idParam, req.params)
    const body = parse(areaBody, req.body ?? {})
    const { data, error } = await admin
      .from('delivery_areas')
      .update(body)
      .eq('id', id)
      .eq('business_id', businessId)
      .select('id, name, fee, eta_text, active, created_at, updated_at')
      .maybeSingle()
    if (error) throw new HttpError(500, 'Could not update the delivery area.')
    if (!data) throw new HttpError(404, 'Delivery area not found.')
    await syncDeliveryOptions(businessId)
    res.json({ area: data })
  })

  router.delete('/delivery-areas/:id', async (req, res) => {
    const businessId = await getBusinessId(userIdOf(req))
    const { id } = parse(idParam, req.params)
    const { data, error } = await admin.from('delivery_areas').delete().eq('id', id).eq('business_id', businessId).select('id')
    if (error) throw new HttpError(500, 'Could not delete the delivery area.')
    if (!data || data.length === 0) throw new HttpError(404, 'Delivery area not found.')
    await syncDeliveryOptions(businessId)
    res.json({ message: 'Delivery area deleted.' })
  })

  // ---- Paid orders to dispatch ----
  router.get('/deliveries', async (_req, res) => {
    const { data, error } = await admin
      .from('orders')
      .select(DELIVERY_COLS)
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false })
      .limit(500)
    if (error) throw new HttpError(500, 'Could not load deliveries.')
    res.json({ deliveries: data ?? [] })
  })

  async function patchDelivery(req: any, res: any) {
    const { id: orderId } = parse(z.object({ id: z.uuid() }), { id: req.params.orderId ?? req.params.id })
    const body = parse(deliveryPatchBody, req.body ?? {})
    const { data: before, error: loadError } = await admin.from('orders').select(DELIVERY_COLS).eq('id', orderId).maybeSingle()
    if (loadError) throw new HttpError(500, 'Could not load the delivery.')
    if (!before) throw new HttpError(404, 'Delivery not found.')

    const changes: Record<string, unknown> = {}
    if (body.delivery_status !== undefined) changes.delivery_status = body.delivery_status
    if (body.failure_reason !== undefined) {
      changes.delivery_status = 'failed'
      changes.delivery_note = body.failure_reason
    } else if (body.delivery_note !== undefined) {
      changes.delivery_note = body.delivery_note
    }
    if (Object.keys(changes).length === 0) throw new HttpError(400, 'Nothing to update.')

    const { data, error } = await admin.from('orders').update(changes).eq('id', orderId).select(DELIVERY_COLS).maybeSingle()
    if (error) throw new HttpError(500, 'Could not update the delivery.')
    if (!data) throw new HttpError(404, 'Delivery not found.')

    // Every status change leaves a visible system note in the customer conversation.
    if ((before as any).conversation_id && changes.delivery_status !== undefined) {
      const status = String(changes.delivery_status)
      const notes: Record<string, string> = {
        pending: 'Delivery status changed back to pending.',
        to_dispatch: 'Your order is being prepared for dispatch.',
        on_the_way: 'Your delivery is on the way.',
        out_for_delivery: 'Your delivery is out for delivery.',
        delivered: 'Your order has been delivered. Thank you!',
        failed: `Delivery failed${body.failure_reason ? `: ${body.failure_reason}` : ''}. The seller will follow up.`,
        cancelled: 'This delivery was cancelled.',
      }
      await addMessage(
        (before as any).conversation_id,
        'system',
        'text',
        notes[status] ?? `Delivery status changed to ${status}.`,
        { event: 'delivery_status_change', order_id: orderId, delivery_status: status },
      )
    }

    res.json({ order: data })
  }

  router.patch('/deliveries/:orderId', patchDelivery)
  router.put('/deliveries/:orderId', patchDelivery)
}

registerLaneASettingsRoutes(laneARouter, true)

// Literal root paths used by the UI. Mounted once in index.ts.
export const laneARootRouter = Router()
registerLaneASettingsRoutes(laneARootRouter, false)

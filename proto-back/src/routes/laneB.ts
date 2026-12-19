import { Router } from 'express'
import { z } from 'zod'
import { HttpError, parse } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'
import { rateLimit } from '../middleware/rateLimit.js'
import { requireAuth, userIdOf } from '../middleware/auth.js'
import { getBusinessId } from '../lib/business.js'
import { getCatalogLink, createCatalogLink } from '../lib/catalogLinks.js'
import { getDeliveryOptions, getPaymentInstructions, getPublicBusinessById, getPublicBusinessBySlug, PUBLIC_PRODUCT_COLUMNS, toPublicProduct } from '../lib/storefront.js'
import { env } from '../env.js'
import { initMonnifyTransfer } from '../lib/monnify.js'

export const laneBRouter: Router = Router()

const limit = rateLimit({ windowMs: 60_000, max: 60 })

const slugParam = z.object({ slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'Invalid shop link.') })
const tokenParam = z.object({ token: z.string().regex(/^[a-f0-9]{48}$/, 'Invalid link.') })

const checkoutBody = z.object({
  source: z.enum(['store_link', 'catalog_link']),
  store_slug: z.string().optional(),
  catalog_token: z.string().optional(),
  customer_name: z.string().trim().min(1, 'Enter your name.').max(100),
  customer_phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, 'Enter a valid phone number.'),
  delivery_area: z.string().trim().min(1, 'Pick a delivery area.').max(120),
  customer_address: z.string().trim().min(1, 'Enter your delivery address.').max(300),
  delivery_landmark: z.string().trim().max(200).optional().default(''),
  items: z.array(z.object({ product_id: z.string().uuid('Invalid product.'), quantity: z.number().int().min(1).max(100) })).min(1, 'Your cart is empty.').max(30),
})

const claimBody = z.object({}) // no body needed

function normQuery(q: string) {
  return q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
}

function matchesQuery(product: { name: string; niche: string }, q: string) {
  const words = normQuery(q)
  if (words.length === 0) return true
  const hay = `${product.name} ${product.niche}`.toLowerCase()
  return words.some((w) => hay.includes(w))
}

function safeBusiness(b: NonNullable<Awaited<ReturnType<typeof getPublicBusinessBySlug>>>) {
  // strip internal id from public payload
  const { id: _id, delivery_options, payment_instructions, ...rest } = b
  return {
    ...rest,
    delivery_options: getDeliveryOptions(b),
    payment_instructions: getPaymentInstructions(b),
  }
}

async function listProducts(businessId: string, q: string) {
  const { data, error } = await admin
    .from('products')
    .select(PUBLIC_PRODUCT_COLUMNS)
    .eq('business_id', businessId)
    .eq('active', true)
    .order('name')
    .limit(500)
  if (error) throw new HttpError(500, 'Could not load products.')
  const products = (data ?? []).map((r) => toPublicProduct(r as Record<string, unknown>))
  return q ? products.filter((p) => matchesQuery(p, q)) : products
}

// ---- Store link (permanent) ----
// The short /s/:slug path is the public link shown in Lane A settings; the
// original /shop/store/:slug path stays available for the existing storefront.
async function handleStoreLink(req: any, res: any) {
  const { slug } = parse(slugParam, req.params)
  const business = await getPublicBusinessBySlug(slug)
  if (!business) throw new HttpError(404, 'Shop not found.')
  const products = await listProducts(business.id, '')
  res.set('Cache-Control', 'no-store')
  res.json({
    kind: 'store',
    shop: safeBusiness(business),
    products,
    closed: !business.store_link_enabled,
  })
}
laneBRouter.get('/shop/store/:slug', limit, handleStoreLink)
laneBRouter.get('/s/:slug', limit, handleStoreLink)

// ---- Assistant/catalog link (15 min) ----
laneBRouter.get('/shop/link/:token', limit, async (req, res) => {
  const { token } = parse(tokenParam, req.params)
  const link = await getCatalogLink(token)
  if (!link) throw new HttpError(404, 'This link was not found.', 'link_not_found')
  if (Date.parse(link.expires_at) <= Date.now()) {
    const business = await getPublicBusinessById(link.business_id)
    res.status(410).json({
      error: 'This link has expired.',
      code: 'link_expired',
      shop: business ? { name: business.name, store_slug: business.store_slug, logo_url: business.logo_url } : null,
    })
    return
  }
  const business = await getPublicBusinessById(link.business_id)
  if (!business) throw new HttpError(404, 'Shop not found.')
  const products = await listProducts(business.id, link.query)
  res.set('Cache-Control', 'no-store')
  res.json({
    kind: 'catalog',
    shop: safeBusiness(business),
    products,
    query: link.query,
    expires_at: link.expires_at,
  })
})

// ---- Checkout ----
function explainOrderError(message: string): string {
  if (message.includes('ORDER_LOW_STOCK')) {
    return 'Not enough stock for that item. Please reduce quantity.'
  }
  if (message.includes('ORDER_NO_PRODUCT')) return 'One of the items is no longer available.'
  if (message.includes('ORDER_BAD_QTY') || message.includes('ORDER_EMPTY') || message.includes('ORDER_BAD_FEE')) return 'Your order could not be placed. Please review your cart and try again.'
  return 'Could not place your order. Please try again.'
}

laneBRouter.post('/checkout', limit, async (req, res) => {
  const body = parse(checkoutBody, req.body)

  let business
  let source: string = body.source
  let conversationId: string | null = null
  let catalogQuery = ''

  if (body.source === 'store_link') {
    const slug = (body.store_slug ?? '').trim().toLowerCase()
    if (!slug) throw new HttpError(400, 'Missing shop link.')
    business = await getPublicBusinessBySlug(slug)
    if (!business) throw new HttpError(404, 'Shop not found.')
    if (!business.store_link_enabled) throw new HttpError(403, 'This store is closed right now.')
  } else {
    const token = (body.catalog_token ?? '').trim()
    if (!/^[a-f0-9]{48}$/.test(token)) throw new HttpError(400, 'Invalid or expired link.')
    const link = await getCatalogLink(token)
    if (!link || Date.parse(link.expires_at) <= Date.now()) throw new HttpError(410, 'This link has expired. Ask the shop for a new one.', 'link_expired')
    business = await getPublicBusinessById(link.business_id)
    if (!business) throw new HttpError(404, 'Shop not found.')
    catalogQuery = link.query
  }

  // Validate delivery option against server config
  const options = getDeliveryOptions(business)
  const option = options.find((o) => o.label.toLowerCase() === body.delivery_area.toLowerCase() || o.id === body.delivery_area)
  if (!option) throw new HttpError(400, 'Please choose a valid delivery area.')
  const deliveryArea = option.label
  const deliveryFee = option.fee

  const { data, error } = await admin.rpc('place_storefront_order', {
    p_business_id: business.id,
    p_customer_name: body.customer_name,
    p_customer_phone: body.customer_phone,
    p_delivery_area: deliveryArea,
    p_delivery_fee: deliveryFee,
    p_delivery_option_label: option.label,
    p_customer_address: body.customer_address,
    p_delivery_landmark: body.delivery_landmark || '',
    p_source: source,
    p_items: body.items,
  })
  if (error || !data) throw new HttpError(400, explainOrderError(error?.message ?? ''))

  const order = data as { id: string; tracking_token: string; invoice_number: string; total: number; subtotal: number; delivery_fee: number }
  const trackingUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/shop/order/${order.tracking_token}`

  // For store-link orders, create a conversation + agent message with CTA.
  if (source === 'store_link') {
    const { data: convo, error: convoErr } = await admin
      .from('conversations')
      .insert({ business_id: business.id, customer_name: body.customer_name, channel: 'store_link', status: 'agent' })
      .select('id')
      .single()
    if (!convoErr && convo) {
      conversationId = (convo as { id: string }).id
      await admin.from('messages').insert({
        conversation_id: conversationId,
        role: 'assistant',
        content: `Order ${order.invoice_number} received. Total: NGN ${order.total.toLocaleString()}.`,
        tool_trace: { type: 'storefront_order', order_id: order.id, tracking_token: order.tracking_token, tracking_url: trackingUrl, cta_label: 'Track my order', cta_url: trackingUrl },
      })
      // attach conversation to order (best-effort, column may not exist in older schema; ignore failure)
      await admin.from('orders').update({ conversation_id: conversationId }).eq('id', order.id)
    }
  } else {
    const { data: convo } = await admin
      .from('conversations')
      .insert({ business_id: business.id, customer_name: body.customer_name, channel: 'catalog_link', status: 'agent' })
      .select('id')
      .single()
    if (convo) {
      conversationId = (convo as { id: string }).id
      await admin.from('messages').insert({
        conversation_id: conversationId,
        role: 'assistant',
        content: `Order ${order.invoice_number} received (catalog link${catalogQuery ? `: \"${catalogQuery}\"` : ''}). Total: NGN ${order.total.toLocaleString()}.`,
        tool_trace: { type: 'storefront_order', order_id: order.id, tracking_token: order.tracking_token, tracking_url: trackingUrl, cta_label: 'Track my order', cta_url: trackingUrl },
      })
      await admin.from('orders').update({ conversation_id: conversationId }).eq('id', order.id)
    }
  }

  res.status(201).json({
    order: {
      id: order.id,
      invoice_number: order.invoice_number,
      tracking_token: order.tracking_token,
      tracking_url: trackingUrl,
      subtotal: order.subtotal,
      delivery_fee: order.delivery_fee,
      total: order.total,
      payment_status: 'unpaid',
      delivery_status: 'pending',
    },
  })
})

// ---- Public order status (by tracking token) ----
laneBRouter.get('/shop/order/:trackingToken', limit, async (req, res) => {
  const token = String(req.params.trackingToken ?? '')
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, 'Order not found.')
  const { data: row, error } = await admin
    .from('orders')
    .select('id, invoice_number, tracking_token, customer_name, customer_phone, customer_address, delivery_landmark, delivery_area, delivery_fee, subtotal, total, payment_status, delivery_status, payment_claimed_at, payment_reference, created_at, items, business_id')
    .eq('tracking_token', token)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this order.')
  if (!row) throw new HttpError(404, 'Order not found.')
  const r = row as Record<string, unknown>
  const { data: biz } = await admin.from('businesses').select('name, phone').eq('id', r.business_id).maybeSingle()
  res.set('Cache-Control', 'no-store')
  res.json({
    order: {
      invoice_number: r.invoice_number,
      customer_name: r.customer_name,
      customer_phone: r.customer_phone,
      customer_address: r.customer_address ?? null,
      delivery_landmark: r.delivery_landmark ?? null,
      delivery_area: r.delivery_area,
      delivery_fee: r.delivery_fee,
      subtotal: r.subtotal,
      total: r.total,
      payment_status: r.payment_status,
      delivery_status: r.delivery_status,
      payment_claimed_at: r.payment_claimed_at ?? null,
      payment_reference: r.payment_reference ?? null,
      created_at: r.created_at,
      items: Array.isArray(r.items) ? r.items : [],
      business: { name: (biz as any)?.name ?? 'Shop', phone: (biz as any)?.phone ?? null },
    },
  })
})

// ---- Payment instructions for storefront order (Monnify or bank fallback) ----
laneBRouter.get('/shop/order/:trackingToken/payment-instructions', limit, async (req, res) => {
  const token = String(req.params.trackingToken ?? '')
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, 'Order not found.')
  const { data: row, error } = await admin
    .from('orders')
    .select('id, tracking_token, total, payment_status, customer_name, business_id, payment_reference')
    .eq('tracking_token', token)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this order.')
  if (!row) throw new HttpError(404, 'Order not found.')
  const r = row as any
  if (r.payment_status === 'paid') {
    res.json({ paid: true, instructions: null })
    return
  }

  // Determine mode from shop_settings (single-shop prototype) or business payment_instructions.
  const { data: settings } = await admin.from('shop_settings').select('payment_mode, bank_name, account_name, account_number').eq('id', true).maybeSingle()
  const s = (settings ?? {}) as any
  const mode = s.payment_mode === 'monnify' ? 'monnify' : 'bank'

  // If already has a Monnify reference, return stored reference context by reusing it? We can't re-fetch account details from init.
  // So: only init when no reference yet; store details in order metadata? For simplicity, store in a transient in-memory cache is not durable.
  // Instead, if reference exists, return bank fallback details + reference note (safe) unless we can re-init (Monnify allows same reference? maybe not).
  // Practical approach: if reference exists, report it and fall back to bank details display; webhook still confirms by reference.
  if (mode === 'monnify' && !r.payment_reference) {
    const ref = `ORD-${String(r.id).replace(/-/g, '').slice(0, 16)}-${Date.now().toString(36)}`
    const init = await initMonnifyTransfer({
      paymentReference: ref,
      amount: Math.round(Number(r.total)),
      customerName: r.customer_name || 'Customer',
      narration: `Order ${String(r.id).slice(0, 8)}`,
    })
    if (init.ok) {
      await admin.from('orders').update({ payment_reference: init.paymentReference }).eq('id', r.id)
      res.set('Cache-Control', 'no-store')
      res.json({
        paid: false,
        instructions: {
          mode: 'monnify',
          provider: 'monnify',
          bank_name: init.bankName,
          account_name: init.accountName,
          account_number: init.accountNumber,
          amount: init.amount,
          payment_reference: init.paymentReference,
          expires_at: init.expiresAt,
          note: 'Transfer the exact amount to this account. It expires in about 40 minutes.',
        },
      })
      return
    }
    // fall back to bank
  }

  // Bank / fallback
  const { data: biz } = await admin.from('businesses').select('payment_instructions').eq('id', r.business_id).maybeSingle()
  const pi = ((biz as any)?.payment_instructions ?? {}) as Record<string, unknown>
  const bank_name = (typeof pi.bank_name === 'string' && pi.bank_name) || s.bank_name || null
  const account_name = (typeof pi.account_name === 'string' && pi.account_name) || s.account_name || null
  const account_number = (typeof pi.account_number === 'string' && pi.account_number) || s.account_number || null
  const note = (typeof pi.note === 'string' && pi.note) || (mode === 'monnify' ? 'Monnify is unavailable right now; use bank transfer details.' : 'Pay by bank transfer, then tap “I’ve paid”.')
  res.set('Cache-Control', 'no-store')
  res.json({
    paid: false,
    instructions: {
      mode: mode === 'monnify' ? 'monnify' : 'bank',
      provider: mode === 'monnify' ? 'bank_fallback' : 'bank',
      bank_name,
      account_name,
      account_number,
      amount: Math.round(Number(r.total)),
      payment_reference: r.payment_reference ?? null,
      expires_at: null,
      note,
    },
  })
})

// ---- Claim paid (buyer) ----
async function handleClaimPaid(req: any, res: any) {
  parse(claimBody, req.body ?? {})
  const token = String(req.params.trackingToken ?? '')
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, 'Order not found.')

  const { data: row, error } = await admin
    .from('orders')
    .select('id, tracking_token, payment_status, payment_claimed_at, conversation_id')
    .eq('tracking_token', token)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this order.')
  if (!row) throw new HttpError(404, 'Order not found.')
  const r = row as Record<string, unknown>

  if (r.payment_status === 'paid') {
    res.json({ ok: true, already_paid: true, payment_claimed_at: r.payment_claimed_at ?? null })
    return
  }
  if (r.payment_claimed_at) {
    res.json({ ok: true, already_claimed: true, payment_claimed_at: r.payment_claimed_at })
    return
  }

  const now = new Date().toISOString()
  const { data: updated, error: upErr } = await admin
    .from('orders')
    .update({ payment_claimed_at: now })
    .eq('id', r.id)
    .is('payment_claimed_at', null)
    .select('payment_claimed_at')
    .maybeSingle()
  if (upErr) throw new HttpError(500, 'Could not update this order.')
  const claimedAt = (updated as any)?.payment_claimed_at ?? now

  // Add a system note in the conversation if present.
  if (r.conversation_id) {
    await admin.from('messages').insert({
      conversation_id: r.conversation_id,
      role: 'system',
      content: `Customer marked payment as sent at ${claimedAt}. Awaiting confirmation.`, 
      tool_trace: { type: 'payment_claim', at: claimedAt },
    })
  }

  res.json({ ok: true, payment_claimed_at: claimedAt })
}

laneBRouter.post('/shop/order/:trackingToken/claim-paid', limit, handleClaimPaid)
laneBRouter.post('/order/:trackingToken/claim-paid', limit, handleClaimPaid)

// ---- Dev-only: create catalog link ----
laneBRouter.post('/dev/catalog-links', async (req, res) => {
  if (env.NODE_ENV === 'production') throw new HttpError(404, 'Not found.')
  // In dev allow creating a link by providing business_id + query; no auth to keep it simple for local testing.
  const body = parse(z.object({ business_id: z.string().uuid(), query: z.string().optional().default(''), ttl_minutes: z.number().int().min(1).max(60).optional() }), req.body ?? {})
  const link = await createCatalogLink({ businessId: body.business_id, query: body.query, ...(body.ttl_minutes != null ? { ttlMinutes: body.ttl_minutes } : {}) })
  const url = `${env.FRONTEND_URL.replace(/\/$/, '')}/shop/${link.token}`
  res.status(201).json({ ...link, url })
})

// Authenticated: create catalog link for own business (useful in real app / dashboard)
laneBRouter.post('/catalog-links', requireAuth, async (req, res) => {
  const body = parse(z.object({ query: z.string().trim().max(200).optional().default(''), ttl_minutes: z.number().int().min(1).max(60).optional() }), req.body ?? {})
  const businessId = await getBusinessId(userIdOf(req))
  const link = await createCatalogLink({ businessId, query: body.query, ...(body.ttl_minutes != null ? { ttlMinutes: body.ttl_minutes } : {}) })
  const url = `${env.FRONTEND_URL.replace(/\/$/, '')}/shop/${link.token}`
  res.status(201).json({ ...link, url })
})

export default laneBRouter

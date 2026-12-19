import { admin } from '../agent/supabase.js'
import { env } from '../env.js'
import { addMessage } from './messages.js'

type OrderRow = {
  id: string
  payment_status: string
  delivery_status: string | null
  items: unknown
  conversation_id: string | null
  invoice_number: string | null
  tracking_token: string | null
  total: number | null
  business_id?: string | null
}

type OrderItem = { product_id?: string; id?: string; quantity?: number; name?: string }

function normalizeItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((x) => x && typeof x === 'object') as OrderItem[]
}

function formatNaira(n: number) {
  return `NGN ${Math.round(n).toLocaleString('en-NG')}`
}

async function sendPaidMessages(order: OrderRow) {
  if (!order.conversation_id) return
  const trackingToken = order.tracking_token
  const trackingUrl = trackingToken ? `${env.FRONTEND_URL.replace(/\/$/, '')}/shop/order/${trackingToken}` : null
  const invoiceUrl = trackingToken ? `${env.FRONTEND_URL.replace(/\/$/, '')}/invoice/${trackingToken}.png` : null
  const orderRef = order.invoice_number ?? order.id

  // (a) thank-you text
  await addMessage(
    order.conversation_id,
    'agent',
    'text',
    `Thank you! Your payment is confirmed and your products are being prepared. Order ID: ${orderRef}.`,
    { event: 'order_paid_thanks', order_id: order.id, invoice_number: order.invoice_number },
  )

  // (b) invoice as an image message
  if (invoiceUrl) {
    await addMessage(order.conversation_id, 'agent', 'image', `Invoice ${orderRef}`, {
      event: 'invoice_image',
      order_id: order.id,
      invoice_number: order.invoice_number,
      url: invoiceUrl,
      alt: `Invoice ${orderRef}`,
    })
  }

  // (c) CTA "Track my order"
  if (trackingUrl) {
    await addMessage(order.conversation_id, 'agent', 'cta_url', 'Track your order anytime.', {
      event: 'track_order',
      order_id: order.id,
      label: 'Track my order',
      url: trackingUrl,
      cta_label: 'Track my order',
      cta_url: trackingUrl,
    })
  }

  await admin.from('conversations').update({ status: 'paid', updated_at: new Date().toISOString() }).eq('id', order.conversation_id)
}

/**
 * Idempotent: marks order paid, reduces stock once only, sets delivery_status to_dispatch.
 * On the transition to paid, sends thank-you + invoice image + tracking CTA to the conversation.
 */
export async function onOrderPaid(orderId: string): Promise<{ ok: true; alreadyPaid: boolean } | { ok: false; error: string }> {
  const { data: order, error } = await admin
    .from('orders')
    .select('id, payment_status, delivery_status, items, conversation_id, invoice_number, tracking_token, total, business_id')
    .eq('id', orderId)
    .maybeSingle()

  if (error) return { ok: false, error: error.message }
  if (!order) return { ok: false, error: 'Order not found.' }

  const row = order as OrderRow
  if (row.payment_status === 'paid') {
    // Ensure delivery_status is at least to_dispatch but don't re-reduce stock / don't resend messages.
    if (row.delivery_status !== 'to_dispatch' && row.delivery_status !== 'on_the_way' && row.delivery_status !== 'delivered') {
      await admin.from('orders').update({ delivery_status: 'to_dispatch', status: 'paid' }).eq('id', orderId)
    }
    return { ok: true, alreadyPaid: true }
  }

  // Mark as paid first to gate stock reduction (idempotency guard via conditional update).
  const { data: claimed, error: claimErr } = await admin
    .from('orders')
    .update({ payment_status: 'paid', status: 'paid', delivery_status: 'to_dispatch' })
    .eq('id', orderId)
    .neq('payment_status', 'paid')
    .select('id, items, conversation_id, invoice_number, tracking_token, total, business_id, payment_status, delivery_status')
    .maybeSingle()

  if (claimErr) return { ok: false, error: claimErr.message }
  if (!claimed) {
    // Another call won the race.
    return { ok: true, alreadyPaid: true }
  }

  // Reduce stock once (only when we won the claim).
  const items = normalizeItems((claimed as { items: unknown }).items)
  for (const item of items) {
    const productId = item.product_id ?? item.id
    const qty = Math.max(0, Math.floor(Number(item.quantity ?? 0)))
    if (!productId || qty <= 0) continue

    const { data: product } = await admin
      .from('products')
      .select('id, stock')
      .eq('id', productId)
      .maybeSingle()
    if (!product) continue

    const current = Number((product as { stock: number }).stock ?? 0)
    const next = Math.max(0, current - qty)
    await admin.from('products').update({ stock: next }).eq('id', productId)
  }

  // Notify customer (best-effort; payment state is already committed).
  try {
    await sendPaidMessages(claimed as unknown as OrderRow)
  } catch (e) {
    console.error('[onOrderPaid] failed to send paid messages:', e instanceof Error ? e.message : e)
  }

  return { ok: true, alreadyPaid: false }
}

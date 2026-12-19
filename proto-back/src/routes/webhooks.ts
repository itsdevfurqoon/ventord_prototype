import { Router } from 'express'
import { HttpError } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'
import { env } from '../env.js'
import { getMonnifyTransactionStatus } from '../lib/monnify.js'
import { onOrderPaid } from '../services/orderPaid.js'

export const webhooksRouter: Router = Router()

// Safe WhatsApp config status (no secrets)
webhooksRouter.get('/whatsapp/status', (_req, res) => {
  res.json({
    connected: false,
    reason: 'Config status only. Live delivery depends on Meta setup.',
    phone_number_id_set: !!env.WHATSAPP_PHONE_NUMBER_ID,
    token_set: !!env.WHATSAPP_TOKEN,
    verify_token_set: !!env.WHATSAPP_VERIFY_TOKEN,
    business_id: env.WHATSAPP_BUSINESS_ID || null,
  })
})

/**
 * Monnify webhook.
 * Sandbox sends no signature (we flag MONNIFY_VERIFY_SIGNATURE for live).
 * Deduplicate by reference through processed_webhooks.
 * Confirm status with Monnify transaction status API, then call onOrderPaid.
 */
webhooksRouter.post('/monnify', async (req, res) => {
  // Always 200 quickly-ish to avoid retries storms; we log failures.
  try {
    if (env.MONNIFY_VERIFY_SIGNATURE === 'true') {
      // Live verification hook: Monnify sends a hash header; not implemented here.
      // Intentionally fail closed in live until implemented.
      throw new HttpError(501, 'Monnify signature verification not implemented.')
    }

    const body = (req.body ?? {}) as any
    const eventType = String(body.eventType ?? body.event_type ?? '')
    const eventData = body.eventData ?? body.event_data ?? body
    const paymentReference = String(eventData?.paymentReference ?? eventData?.payment_reference ?? '')
    const paymentStatus = String(eventData?.paymentStatus ?? eventData?.payment_status ?? '')

    if (!paymentReference) {
      res.json({ ok: true, ignored: true, reason: 'missing_reference' })
      return
    }

    // Deduplicate by reference.
    const { error: dupErr } = await admin.from('processed_webhooks').insert({ id: `monnify:${paymentReference}` })
    if (dupErr) {
      // Unique violation => already processed.
      res.json({ ok: true, duplicate: true })
      return
    }

    // Confirm with Monnify's transaction status API before marking paid.
    const status = await getMonnifyTransactionStatus(paymentReference)
    const paid = status.ok ? status.paid : paymentStatus.toUpperCase() === 'PAID' || paymentStatus.toUpperCase() === 'OVERPAID'
    if (!paid) {
      res.json({ ok: true, ignored: true, reason: 'not_paid', paymentReference, paymentStatus: status.ok ? status.paymentStatus : paymentStatus })
      return
    }

    // Find order by payment reference.
    const { data: order, error } = await admin
      .from('orders')
      .select('id')
      .eq('payment_reference', paymentReference)
      .maybeSingle()
    if (error) throw error
    if (!order) {
      console.warn('[monnify webhook] no order for reference', paymentReference)
      res.json({ ok: true, ignored: true, reason: 'order_not_found' })
      return
    }

    const result = await onOrderPaid((order as any).id)
    if (!result.ok) {
      console.error('[monnify webhook] onOrderPaid failed:', result.error)
      // return 200 so Monnify doesn't retry forever; we've recorded webhook id. Operator can reconcile.
      res.json({ ok: false, error: result.error })
      return
    }

    res.json({ ok: true, paid: true, order_id: (order as any).id, alreadyPaid: result.alreadyPaid })
  } catch (e) {
    console.error('[monnify webhook] error:', e instanceof Error ? e.message : e)
    // 200 to prevent noisy sandbox retries; details logged.
    res.status(200).json({ ok: false })
  }
})

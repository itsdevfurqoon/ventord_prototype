import { Router } from 'express'
import { HttpError } from '../lib/errors.js'
import { ORDER_COLUMNS, toOrder } from '../lib/orders.js'
import { admin } from '../agent/supabase.js'
import { getInvoiceByTrackingToken, renderInvoicePng } from '../lib/invoicePng.js'

export const invoicesRouter: Router = Router()

// Public PNG invoice by tracking token (Lane B). Generated on demand.
invoicesRouter.get('/:trackingToken.png', async (req, res) => {
  const trackingToken = String(req.params.trackingToken ?? '')
  if (!/^[a-f0-9]{64}$/.test(trackingToken)) throw new HttpError(404, 'Invoice not found.')
  const invoice = await getInvoiceByTrackingToken(trackingToken)
  const png = await renderInvoicePng(invoice)
  res.set('Content-Type', 'image/png')
  res.set('Cache-Control', 'public, max-age=60')
  res.send(png)
})

// PUBLIC: no login. Anyone with the link can view that one invoice. The token is a long random
// value, so links can't be guessed. Only invoice details are returned, never internal ids.
invoicesRouter.get('/:token', async (req, res) => {
  const token = String(req.params.token ?? '')
  if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, 'Invoice not found.')

  const { data: row, error } = await admin
    .from('orders')
    .select(`${ORDER_COLUMNS}, business_id`)
    .eq('share_token', token)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this invoice.')
  if (!row) throw new HttpError(404, 'Invoice not found.')

  const raw = row as unknown as { items: unknown; business_id: string } & Record<string, unknown>
  const order = toOrder(raw)
  const { data: business } = await admin
    .from('businesses')
    .select('name, phone, address, logo_url')
    .eq('id', raw.business_id)
    .maybeSingle()

  // Invoice statuses change over time, so never let a browser cache an old copy.
  res.set('Cache-Control', 'no-store')
  res.json({
    invoice: {
      invoice_number: order.invoice_number,
      created_at: order.created_at,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      delivery_area: order.delivery_area,
      items: order.items,
      subtotal: order.subtotal,
      delivery_fee: order.delivery_fee,
      total: order.total,
      payment_status: order.payment_status,
      delivery_status: order.delivery_status,
      business: {
        name: (business as { name?: string } | null)?.name ?? 'Business',
        phone: (business as { phone?: string | null } | null)?.phone ?? null,
        address: (business as { address?: string | null } | null)?.address ?? null,
        logo_url: (business as { logo_url?: string | null } | null)?.logo_url ?? null,
      },
    },
  })
})

import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, userIdOf } from '../middleware/auth.js'
import { getBusinessId } from '../lib/business.js'
import { parse, HttpError } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'
import { getTerminalQuotes } from '../lib/terminal.js'

export const shippingRouter = Router()

const quoteBody = z.object({
  order_id: z.string().uuid(),
  delivery_city: z.string().trim().min(1).max(120).optional(),
  delivery_state: z.string().trim().min(1).max(120).optional(),
  delivery_country: z.string().trim().min(2).max(2).optional().default('NG'),
  delivery_line1: z.string().trim().max(200).optional(),
  delivery_zip: z.string().trim().max(20).optional(),
})

shippingRouter.post('/rates', requireAuth, async (req, res) => {
  const body = parse(quoteBody, req.body ?? {})
  const businessId = await getBusinessId(userIdOf(req))

  const { data: order, error: oErr } = await admin
    .from('orders')
    .select('id, business_id, customer_name, customer_phone, customer_address, delivery_area, total, subtotal')
    .eq('id', body.order_id)
    .eq('business_id', businessId)
    .maybeSingle()
  if (oErr) throw new HttpError(500, 'Could not load order.')
  if (!order) throw new HttpError(404, 'Order not found.')

  const { data: settings } = await admin
    .from('shop_settings')
    .select('pickup_address, parcel_weight_kg, parcel_length_cm, parcel_width_cm, parcel_height_cm, shop_name')
    .eq('id', true)
    .maybeSingle()
  const s = (settings ?? {}) as any
  const pickup = (s.pickup_address ?? {}) as any

  // Derive destination from explicit fields, then address text, then delivery_area.
  const deliveryLine = body.delivery_line1 || (order as any).customer_address || (order as any).delivery_area || ''
  const deliveryCity = body.delivery_city || (deliveryLine.split(',')[0] || (order as any).delivery_area || '').trim()
  const deliveryState = body.delivery_state || (deliveryLine.split(',')[1] || (order as any).delivery_area || '').trim()

  const result = await getTerminalQuotes({
    pickup: {
      name: s.shop_name || 'Shop',
      line1: pickup.line1 || pickup.address || 'Pickup address',
      city: pickup.city || 'Ilorin',
      state: pickup.state || 'Kwara',
      country: pickup.country || 'NG',
      zip: pickup.zip || '',
    },
    delivery: {
      name: (order as any).customer_name || 'Customer',
      phone: (order as any).customer_phone || undefined,
      line1: deliveryLine || deliveryCity,
      city: deliveryCity,
      state: deliveryState,
      country: body.delivery_country || 'NG',
      zip: body.delivery_zip || '',
    },
    parcel: {
      weightKg: Number(s.parcel_weight_kg) > 0 ? Number(s.parcel_weight_kg) : 1,
      lengthCm: Number(s.parcel_length_cm) > 0 ? Number(s.parcel_length_cm) : 30,
      widthCm: Number(s.parcel_width_cm) > 0 ? Number(s.parcel_width_cm) : 20,
      heightCm: Number(s.parcel_height_cm) > 0 ? Number(s.parcel_height_cm) : 10,
      value: Number((order as any).total) || 5000,
      description: `Order ${(order as any).id?.slice(0, 8) || ''}`.trim(),
    },
  })

  if (!result.ok) throw new HttpError(502, result.error)
  // Return cheapest 3 first (already sorted) but include all for seller choice.
  res.json({ quotes: result.quotes, cheapest3: result.quotes.slice(0, 3) })
})

export default shippingRouter

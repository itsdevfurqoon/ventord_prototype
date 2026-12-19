import { Router } from 'express'
import { z } from 'zod'
import { getBusinessId } from '../lib/business.js'
import { HttpError, parse } from '../lib/errors.js'
import { assertOnlyStatusFields, ORDER_COLUMNS, toOrder } from '../lib/orders.js'
import { admin } from '../agent/supabase.js'
import { requireAuth, userIdOf } from '../middleware/auth.js'

export const ordersRouter: Router = Router()
ordersRouter.use(requireAuth)

const idParam = z.object({ id: z.uuid('Invalid order id.') })
const statusBody = z
  .object({
    payment_status: z.enum(['unpaid', 'paid'], 'Payment status must be unpaid or paid.').optional(),
    delivery_status: z
      .enum(['pending', 'out_for_delivery', 'delivered', 'cancelled'], 'Invalid delivery status.')
      .optional(),
  })
  .refine((b) => b.payment_status !== undefined || b.delivery_status !== undefined, { message: 'Nothing to update.' })

type Row = { items: unknown } & Record<string, unknown>

ordersRouter.get('/', async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const { data, error } = await admin
    .from('orders')
    .select(ORDER_COLUMNS)
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw new HttpError(500, 'Could not load your orders.')
  res.json({ orders: (data as unknown as Row[]).map(toOrder) })
})

// The only way to change an order. Items, prices, customer and totals can never be edited.
ordersRouter.put('/:id/status', async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const { id } = parse(idParam, req.params)
  assertOnlyStatusFields(req.body)
  const body = parse(statusBody, req.body)

  const changes = {
    ...(body.payment_status ? { payment_status: body.payment_status } : {}),
    ...(body.delivery_status ? { delivery_status: body.delivery_status } : {}),
  }
  const { data, error } = await admin
    .from('orders')
    .update(changes)
    .eq('id', id)
    .eq('business_id', businessId)
    .select(ORDER_COLUMNS)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not update the order. Please try again.')
  if (!data) throw new HttpError(404, 'Order not found.')
  res.json({ order: toOrder(data as unknown as Row) })
})

// Explicit, so a PUT/DELETE of the order itself gets a clear answer instead of a 404.
ordersRouter.all('/:id', (_req, _res) => {
  throw new HttpError(405, 'Orders cannot be edited or deleted.', 'order_locked')
})

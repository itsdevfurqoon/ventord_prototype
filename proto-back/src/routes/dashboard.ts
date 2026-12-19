import { Router } from 'express'
import { getBusinessId } from '../lib/business.js'
import { HttpError } from '../lib/errors.js'
import { buildMetrics, type MetricOrder, type MetricProduct } from '../lib/metrics.js'
import { admin } from '../agent/supabase.js'
import { requireAuth, type AuthedRequest } from '../middleware/auth.js'

export const dashboardRouter: Router = Router()

dashboardRouter.get('/metrics', requireAuth, async (req, res) => {
  const businessId = await getBusinessId((req as AuthedRequest).user.id)
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString()

  const conversations = () => admin.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', businessId)

  const [products, orders, total, last7, human] = await Promise.all([
    admin.from('products').select('id, name, price, stock').eq('business_id', businessId).limit(1000),
    admin
      .from('orders')
      .select('id, total, payment_status, delivery_status, delivery_area, customer_name, created_at, items')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false })
      .limit(1000),
    conversations(),
    conversations().gte('created_at', since),
    conversations().neq('status', 'agent'),
  ])

  if (products.error || orders.error || total.error || last7.error || human.error) {
    throw new HttpError(500, 'Could not load your dashboard.')
  }

  res.json(
    buildMetrics((products.data ?? []) as MetricProduct[], (orders.data ?? []) as MetricOrder[], {
      total: total.count ?? 0,
      last7: last7.count ?? 0,
      needsHuman: human.count ?? 0,
    }),
  )
})

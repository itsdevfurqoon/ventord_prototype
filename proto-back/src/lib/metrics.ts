export type MetricProduct = { id: string; name: string; price: number; stock: number }
export type MetricOrder = {
  id: string
  total: number
  payment_status: string
  delivery_status: string
  delivery_area: string | null
  customer_name: string | null
  created_at: string
  items: unknown
}
export type ConversationCounts = { total: number; last7: number; needsHuman: number }

export const LOW_STOCK_LIMIT = 5
const DAY = 86_400_000
const LAGOS_OFFSET = 3_600_000 // Nigeria is UTC+1 all year

// Calendar day in Nigerian time, as YYYY-MM-DD.
const dayKey = (t: number) => new Date(t + LAGOS_OFFSET).toISOString().slice(0, 10)

// Pure function: turns raw rows into the numbers the dashboard shows.
// Cancelled orders are ignored everywhere. Revenue counts PAID orders only.
export function buildMetrics(
  products: MetricProduct[],
  orders: MetricOrder[],
  conversations: ConversationCounts,
  now = Date.now(),
) {
  const live = orders.filter((o) => o.delivery_status !== 'cancelled')
  const paid = live.filter((o) => o.payment_status === 'paid')

  const series = Array.from({ length: 7 }, (_, i) => ({
    date: dayKey(now - (6 - i) * DAY),
    orders: 0,
    revenue: 0,
  }))
  for (const o of live) {
    const day = series.find((s) => s.date === dayKey(Date.parse(o.created_at)))
    if (!day) continue
    day.orders += 1
    if (o.payment_status === 'paid') day.revenue += o.total
  }

  return {
    products: {
      total: products.length,
      outOfStock: products.filter((p) => p.stock <= 0).length,
      lowStock: products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK_LIMIT).length,
      inventoryValue: products.reduce((sum, p) => sum + p.price * Math.max(p.stock, 0), 0),
    },
    lowStockItems: products
      .filter((p) => p.stock <= LOW_STOCK_LIMIT)
      .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name))
      .slice(0, 5)
      .map((p) => ({ id: p.id, name: p.name, stock: p.stock })),
    conversations,
    orders: {
      total: live.length,
      pending: live.filter((o) => o.delivery_status === 'pending').length,
      unpaid: live.filter((o) => o.payment_status === 'unpaid').length,
      revenue: paid.reduce((sum, o) => sum + o.total, 0),
      last7Count: series.reduce((sum, s) => sum + s.orders, 0),
      last7Revenue: series.reduce((sum, s) => sum + s.revenue, 0),
    },
    series,
    recentOrders: orders.slice(0, 5).map((o) => ({
      id: o.id,
      total: o.total,
      payment_status: o.payment_status,
      delivery_status: o.delivery_status,
      delivery_area: o.delivery_area,
      customer_name: o.customer_name,
      created_at: o.created_at,
      itemCount: Array.isArray(o.items) ? o.items.length : 0,
    })),
  }
}

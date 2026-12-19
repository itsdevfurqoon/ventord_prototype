import { Link } from 'react-router-dom'
import { Icon } from '../../components/icons'
import { DeliveryBadge } from '../../components/StatusBadges'
import type { Metrics } from '../../lib/api'
import { formatNaira, formatRelative } from '../../lib/format'

export function LowStock({ items }: { items: Metrics['lowStockItems'] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Needs restocking</h2>
        <Link to="/app/products" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-6 rounded-xl bg-brand-50 px-4 py-6 text-center text-sm text-brand-700">All products are well stocked 🎉</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {items.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <span className="truncate text-sm font-medium text-slate-800">{p.name}</span>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${p.stock === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function RecentOrders({ orders }: { orders: Metrics['recentOrders'] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Recent orders</h2>
        <Link to="/app/orders" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
      </div>
      {orders.length === 0 ? (
        <div className="mt-6 rounded-xl bg-slate-50 px-4 py-8 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-slate-400 shadow-sm"><Icon name="cart" /></span>
          <p className="mt-3 text-sm font-medium text-slate-700">No orders yet</p>
          <p className="mt-1 text-sm text-slate-500">Orders appear here once customers start buying.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {orders.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {formatNaira(o.total)}
                  <span className="ml-2 font-normal text-slate-500">{o.customer_name ?? 'Customer'}</span>
                </p>
                <p className="truncate text-xs text-slate-500">
                  {o.itemCount} item{o.itemCount === 1 ? '' : 's'}{o.delivery_area ? ` · ${o.delivery_area}` : ''} · {formatRelative(o.created_at)}
                  {o.payment_status === 'unpaid' ? ' · unpaid' : ''}
                </p>
              </div>
              <DeliveryBadge status={o.delivery_status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

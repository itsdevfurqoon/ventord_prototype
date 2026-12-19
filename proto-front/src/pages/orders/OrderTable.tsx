import { DeliveryBadge, PaymentBadge } from '../../components/StatusBadges'
import type { Order } from '../../lib/api'
import { formatDateTime, formatNaira } from '../../lib/format'

type Props = { orders: Order[]; onOpen: (o: Order) => void }

const itemsLabel = (o: Order) => {
  const count = o.items.reduce((n, i) => n + i.quantity, 0)
  return `${count} item${count === 1 ? '' : 's'}`
}

// Table on larger screens, tappable cards on phones. Clicking a row opens the details.
export function OrderTable({ orders, onOpen }: Props) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3.5">Invoice</th>
              <th scope="col" className="px-5 py-3.5">Customer</th>
              <th scope="col" className="px-5 py-3.5">Date</th>
              <th scope="col" className="px-5 py-3.5 text-right">Total</th>
              <th scope="col" className="px-5 py-3.5">Payment</th>
              <th scope="col" className="px-5 py-3.5">Delivery</th>
              <th scope="col" className="px-5 py-3.5"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id} onClick={() => onOpen(o)} className="order-row cursor-pointer transition hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">{o.invoice_number}</td>
                <td className="max-w-[12rem] truncate px-5 py-3.5 text-slate-800">
                  {o.customer_name ?? 'Customer'}
                  <span className="block text-xs text-slate-500">{itemsLabel(o)}</span>
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{formatDateTime(o.created_at)}</td>
                <td className="px-5 py-3.5 text-right font-semibold text-slate-900">{formatNaira(o.total)}</td>
                <td className="px-5 py-3.5"><PaymentBadge status={o.payment_status} /></td>
                <td className="px-5 py-3.5"><DeliveryBadge status={o.delivery_status} /></td>
                <td className="px-5 py-3.5 text-right">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(o) }} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id} className="order-row">
            <button type="button" onClick={() => onOpen(o)} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition active:scale-[0.99]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-slate-900">{o.invoice_number}</p>
                  <p className="mt-0.5 truncate text-sm text-slate-700">{o.customer_name ?? 'Customer'} · {itemsLabel(o)}</p>
                </div>
                <p className="shrink-0 font-bold text-slate-900">{formatNaira(o.total)}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <PaymentBadge status={o.payment_status} />
                <DeliveryBadge status={o.delivery_status} />
                <span className="ml-auto text-xs text-slate-500">{formatDateTime(o.created_at)}</span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

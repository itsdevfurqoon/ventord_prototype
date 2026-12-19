import { forwardRef } from 'react'
import { PaymentBadge, DeliveryBadge } from '../../components/StatusBadges'
import type { Invoice } from '../../lib/api'
import { formatDateTime, formatNaira } from '../../lib/format'

// The printable invoice. Uses plain inline colours so it always renders the same
// in the downloaded PDF and image, whatever the page theme is.
export const InvoiceSheet = forwardRef<HTMLDivElement, { invoice: Invoice }>(function InvoiceSheet({ invoice }, ref) {
  const { business } = invoice
  return (
    <div ref={ref} className="w-full bg-white p-6 text-slate-800 sm:p-10">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          {business.logo_url && (
            <img src={business.logo_url} alt="" crossOrigin="anonymous" className="h-14 w-14 rounded-xl object-cover" />
          )}
          <div>
            <p className="text-lg font-bold text-slate-900">{business.name}</p>
            {business.address && <p className="text-sm text-slate-500">{business.address}</p>}
            {business.phone && <p className="text-sm text-slate-500">{business.phone}</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold tracking-tight text-slate-900">INVOICE</p>
          <p className="font-mono text-sm font-semibold text-slate-700">{invoice.invoice_number}</p>
          <p className="text-sm text-slate-500">{formatDateTime(invoice.created_at)}</p>
        </div>
      </div>

      <div className="grid gap-6 py-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Billed to</p>
          <p className="mt-1 font-semibold text-slate-900">{invoice.customer_name ?? 'Customer'}</p>
          {invoice.customer_phone && <p className="text-sm text-slate-600">{invoice.customer_phone}</p>}
          {invoice.delivery_area && <p className="text-sm text-slate-600">Delivery: {invoice.delivery_area}</p>}
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Status</p>
          <div className="mt-1.5 flex flex-wrap gap-2 sm:justify-end">
            <PaymentBadge status={invoice.payment_status} />
            <DeliveryBadge status={invoice.delivery_status} />
          </div>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <th className="px-3 py-2.5">Item</th>
            <th className="px-3 py-2.5 text-right">Price</th>
            <th className="px-3 py-2.5 text-right">Qty</th>
            <th className="px-3 py-2.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoice.items.map((i, idx) => (
            <tr key={idx}>
              <td className="px-3 py-3 font-medium text-slate-900">{i.name}</td>
              <td className="px-3 py-3 text-right text-slate-600">{formatNaira(i.unit_price)}</td>
              <td className="px-3 py-3 text-right text-slate-600">{i.quantity}</td>
              <td className="px-3 py-3 text-right font-medium text-slate-900">{formatNaira(i.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 ml-auto w-full max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatNaira(invoice.subtotal)}</span></div>
        <div className="flex justify-between text-slate-600"><span>Delivery fee</span><span>{formatNaira(invoice.delivery_fee)}</span></div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold text-slate-900"><span>Total</span><span>{formatNaira(invoice.total)}</span></div>
      </div>

      <p className="mt-10 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">Thank you for your order. Payment and delivery are confirmed by {business.name}.</p>
    </div>
  )
})

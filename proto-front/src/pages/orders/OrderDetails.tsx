import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import type { Order } from '../../lib/api'
import { formatDateTime, formatNaira } from '../../lib/format'
import { copyText, invoiceUrl, whatsappShareUrl } from '../../lib/invoice'
import { StatusControls } from './StatusControls'

type Props = { order: Order; shopName: string; onChanged: (o: Order) => void; onClose: () => void }

const Row = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
    <dd className="mt-0.5 break-words text-slate-900">{value}</dd>
  </div>
)

export function OrderDetails({ order, shopName, onChanged, onClose }: Props) {
  const [copied, setCopied] = useState(false)
  const link = invoiceUrl(order.share_token ?? order.id)

  async function copy() {
    setCopied(await copyText(link))
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Modal title={order.invoice_number} onClose={onClose}>
      <div className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Row label="Customer" value={order.customer_name ?? '—'} />
          <Row label="Phone" value={order.customer_phone ?? '—'} />
          <Row label="Delivery area" value={order.delivery_area ?? '—'} />
          <Row label="Placed" value={formatDateTime(order.created_at)} />
        </dl>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-2.5">Item</th><th className="px-2 py-2.5 text-right">Qty</th><th className="px-4 py-2.5 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((i, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-2.5 text-slate-900">{i.name}<span className="block text-xs text-slate-500">{formatNaira(i.unit_price)} each</span></td>
                  <td className="px-2 py-2.5 text-right text-slate-700">{i.quantity}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{formatNaira(i.line_total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 text-sm">
              <tr><td colSpan={2} className="px-4 py-2 text-right text-slate-500">Subtotal</td><td className="px-4 py-2 text-right text-slate-900">{formatNaira(order.subtotal)}</td></tr>
              <tr><td colSpan={2} className="px-4 py-2 text-right text-slate-500">Delivery fee</td><td className="px-4 py-2 text-right text-slate-900">{formatNaira(order.delivery_fee)}</td></tr>
              <tr><td colSpan={2} className="px-4 py-2.5 text-right font-semibold text-slate-900">Total</td><td className="px-4 py-2.5 text-right text-base font-bold text-slate-900">{formatNaira(order.total)}</td></tr>
            </tfoot>
          </table>
        </div>

        <StatusControls order={order} onChanged={onChanged} />

        <div className="border-t border-slate-100 pt-5">
          <p className="mb-3 text-sm font-semibold text-slate-900">Invoice</p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/invoice/${order.share_token}`} target="_blank" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700">View invoice</Link>
            <button type="button" onClick={copy} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{copied ? 'Copied ✓' : 'Copy link'}</button>
            <a href={whatsappShareUrl(order.customer_phone, order.invoice_number, link, shopName)} target="_blank" rel="noreferrer noopener" className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Send on WhatsApp</a>
          </div>
        </div>
      </div>
    </Modal>
  )
}

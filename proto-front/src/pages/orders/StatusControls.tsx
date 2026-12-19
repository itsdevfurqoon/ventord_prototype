import { useState } from 'react'
import { DELIVERY_OPTIONS, PAYMENT_OPTIONS } from '../../components/StatusBadges'
import { ApiError, ordersApi, type DeliveryStatus, type Order, type PaymentStatus } from '../../lib/api'

type Props = { order: Order; onChanged: (o: Order) => void }

const selectClass =
  'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 shadow-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:opacity-60'

// The only editable part of an order. Saves immediately on change; rolls back on failure.
export function StatusControls({ order, onChanged }: Props) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(change: { payment_status: PaymentStatus } | { delivery_status: DeliveryStatus }) {
    setSaving(true)
    setError('')
    try {
      const res = await ordersApi.updateStatus(order.id, change)
      onChanged(res.order)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the order.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pay" className="mb-1.5 block text-sm font-medium text-slate-700">Payment</label>
          <select id="pay" disabled={saving} value={order.payment_status} onChange={(e) => save({ payment_status: e.target.value as PaymentStatus })} className={selectClass}>
            {PAYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="del" className="mb-1.5 block text-sm font-medium text-slate-700">Delivery</label>
          <select id="del" disabled={saving} value={order.delivery_status} onChange={(e) => save({ delivery_status: e.target.value as DeliveryStatus })} className={selectClass}>
            {DELIVERY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500" aria-live="polite">
        {saving ? 'Saving…' : 'Only payment and delivery can be changed. Everything else on an order is locked.'}
      </p>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-600">{error}</p>}
    </div>
  )
}

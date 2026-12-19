import { useState } from 'react'
import { ApiError, type Order } from '../../lib/api'
import { shippingApi, type ShippingQuote } from '../../lib/shippingApi'
import { formatNaira } from '../../lib/format'
import { EmptyState, Modal, inputClass, Label } from '../../components/ui'

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  to_dispatch: 'To dispatch',
  on_the_way: 'On the way',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

function statusClass(status: string) {
  if (status === 'delivered') return 'bg-emerald-100 text-emerald-700'
  if (status === 'failed' || status === 'cancelled') return 'bg-red-100 text-red-700'
  if (status === 'on_the_way' || status === 'out_for_delivery') return 'bg-blue-100 text-blue-700'
  return 'bg-amber-100 text-amber-800'
}

function addressText(order: Order) {
  const a = order.delivery_address ?? {}
  const parts = [a.line1, a.city, a.state, a.country].filter((p): p is string => !!p && p.trim() !== '')
  return parts.length ? parts.join(', ') : order.delivery_area ?? ''
}

export type DeliveryPatch = {
  delivery_status?: string
  delivery_note?: string | null
  failure_reason?: string
}

export function Deliveries(props: {
  orders: Order[]
  onChanged: (order: Order) => void
  onToast: (message: string) => void
  onOpenConversation: (order: Order) => void
}) {
  const { orders, onChanged, onToast, onOpenConversation } = props
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Order | null>(null)
  const [busy, setBusy] = useState(false)
  const [quotes, setQuotes] = useState<ShippingQuote[] | null>(null)
  const [quotesBusy, setQuotesBusy] = useState(false)
  const [quotesError, setQuotesError] = useState('')
  const [destCity, setDestCity] = useState('')
  const [destState, setDestState] = useState('')

  const visible = orders.filter((o) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return [o.id, o.invoice_number, o.customer_name, o.customer_phone, o.delivery_area, addressText(o)].some((v) => String(v ?? '').toLowerCase().includes(q))
  })

  async function update(order: Order, body: DeliveryPatch, label: string) {
    setBusy(true)
    try {
      const res = await (await import('../../lib/laneAApi')).deliveriesApi.patch(order.id, body)
      onChanged(res.order)
      setSelected(res.order)
      onToast(label === 'failed' ? 'Delivery marked as failed.' : 'Delivery updated.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not update this delivery.')
    } finally {
      setBusy(false)
    }
  }

  function openOrder(o: Order) {
    setSelected(o)
    setQuotes(null)
    setQuotesError('')
    // prefill from delivery_area "City, State" when possible
    const area = (o.delivery_area || '').split(',').map((s) => s.trim()).filter(Boolean)
    setDestCity(area[0] || '')
    setDestState(area[1] || '')
  }

  async function fetchRates(order: Order) {
    setQuotesBusy(true)
    setQuotesError('')
    setQuotes(null)
    try {
      const res = await shippingApi.getRates({
        order_id: order.id,
        delivery_city: destCity || undefined,
        delivery_state: destState || undefined,
        delivery_line1: (order.delivery_address as any)?.line1 || order.delivery_area || undefined,
      })
      setQuotes(res.quotes)
      if (res.quotes.length === 0) setQuotesError('No courier rates returned for this destination.')
    } catch (e) {
      setQuotesError(e instanceof ApiError ? e.message : 'Could not fetch courier rates.')
    } finally {
      setQuotesBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, invoice or area" className={inputClass()} aria-label="Search deliveries" />
      {visible.length === 0 ? (
        <EmptyState icon="truck" title="No deliveries to show" body={orders.length === 0 ? 'Paid orders that are ready to dispatch will appear here.' : 'No deliveries match your search.'} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Area</th><th className="px-4 py-3">Fee</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{order.invoice_number ?? order.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-slate-700">{order.customer_name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{order.delivery_area ?? '—'}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{formatNaira(order.delivery_fee ?? 0)}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.delivery_status)}`}>{STATUS_LABELS[order.delivery_status] ?? order.delivery_status}</span></td>
                    <td className="px-4 py-3 text-right"><button type="button" onClick={() => openOrder(order)} className="text-sm font-semibold text-brand-700 hover:text-brand-800">Manage</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 md:hidden">
            {visible.map((order) => (
              <button key={order.id} type="button" onClick={() => openOrder(order)} className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-semibold text-slate-900">{order.invoice_number ?? order.id.slice(0, 8)}</p><p className="text-sm text-slate-500">{order.customer_name ?? 'Customer'}</p></div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.delivery_status)}`}>{STATUS_LABELS[order.delivery_status] ?? order.delivery_status}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">{order.delivery_area ?? 'Area not set'} · {formatNaira(order.delivery_fee ?? 0)}</p>
              </button>
            ))}
          </div>
        </>
      )}

      {selected && (
        <Modal title={`Delivery ${selected.invoice_number ?? selected.id.slice(0, 8)}`} onClose={() => setSelected(null)}>
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</dt><dd className="mt-0.5 font-medium text-slate-900">{selected.customer_name ?? '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Phone</dt><dd className="mt-0.5 font-medium text-slate-900">{selected.customer_phone ?? '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Area</dt><dd className="mt-0.5 font-medium text-slate-900">{selected.delivery_area ?? '—'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Delivery fee</dt><dd className="mt-0.5 font-medium text-slate-900">{formatNaira(selected.delivery_fee ?? 0)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</dt><dd className="mt-0.5"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(selected.delivery_status)}`}>{STATUS_LABELS[selected.delivery_status] ?? selected.delivery_status}</span></dd></div>
            </dl>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Address</dt>
              <dd className="mt-0.5 text-sm text-slate-900">{addressText(selected) || '—'}</dd>
              {selected.delivery_note && !['failed','cancelled'].includes(selected.delivery_status) && <p className="mt-2 text-sm text-slate-500">Note: {selected.delivery_note}</p>}
              {selected.delivery_status === 'failed' && selected.delivery_note && <p className="mt-2 text-sm text-red-700">Reason: {selected.delivery_note}</p>}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">Book delivery (courier rates)</p>
              <p className="mt-1 text-xs text-slate-500">Fetch live courier options for this order (Terminal Africa). No booking/shipment is created.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><Label htmlFor="dest-city">Destination city</Label><input id="dest-city" value={destCity} onChange={(e) => setDestCity(e.target.value)} className={inputClass()} placeholder="e.g. Lekki" /></div>
                <div><Label htmlFor="dest-state">Destination state</Label><input id="dest-state" value={destState} onChange={(e) => setDestState(e.target.value)} className={inputClass()} placeholder="e.g. Lagos" /></div>
              </div>
              <button type="button" disabled={quotesBusy} onClick={() => fetchRates(selected)} className="mt-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{quotesBusy ? 'Fetching rates...' : 'Get courier rates'}</button>
              {quotesError && <p className="mt-3 text-sm text-red-700">{quotesError}</p>}
              {quotes && quotes.length > 0 && (
                <div className="mt-3 space-y-2">
                  {quotes.slice(0, 5).map((q, i) => (
                    <div key={(q.rate_id || q.id || q.carrier_slug || 'q') + i} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 ${i < 3 ? 'border-brand-200 bg-white' : 'border-slate-200 bg-white'}`}>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{q.carrier_name} {i === 0 && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Cheapest</span>}</p>
                        <p className="text-xs text-slate-500">{q.delivery_time || 'Delivery time varies'}{q.pickup_time ? ` · Pickup: ${q.pickup_time}` : ''}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-slate-900">{formatNaira(q.amount)}</p>
                        <p className="text-[11px] text-slate-400">{q.currency}</p>
                      </div>
                    </div>
                  ))}
                  <p className="text-xs text-slate-500">Showing available couriers (cheapest first). Booking is not created automatically.</p>
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="delivery-note">Note</Label>
              <textarea id="delivery-note" rows={2} defaultValue={selected.delivery_note ?? ''} key={selected.id + (selected.delivery_note ?? '')} onBlur={(e) => { if (e.target.value !== (selected.delivery_note ?? '')) update(selected, { delivery_note: e.target.value }, 'note') }} placeholder="Add a note for this delivery" className={inputClass()} />
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!busy} onClick={() => update(selected, { delivery_status: 'on_the_way' }, 'on_the_way')} className="rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Mark on the way</button>
              <button type="button" disabled={!!busy} onClick={() => update(selected, { delivery_status: 'delivered' }, 'delivered')} className="rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">Mark delivered</button>
              {selected.conversation_id && <button type="button" onClick={() => onOpenConversation(selected)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Open chat</button>}
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Mark as failed</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input id="failure-reason" value={selected.delivery_note ?? ''} onChange={(e) => setSelected({ ...selected, delivery_note: e.target.value })} placeholder="e.g. Customer not reachable" className={inputClass()} />
                <div className="flex gap-2">
                  <button type="button" disabled={!!busy || !(selected.delivery_note ?? '').trim()} onClick={() => update(selected, { failure_reason: (selected.delivery_note ?? '').trim() }, 'failed')} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Save failure</button>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

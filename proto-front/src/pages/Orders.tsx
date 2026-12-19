import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { laneAOrdersApi } from '../lib/laneAApi'
import { formatDateTime, formatNaira } from '../lib/format'
import { Icon } from '../components/icons'

type Order = any

const TABS = ['all','awaiting_payment','paid','to_dispatch','on_the_way','delivered','failed'] as const

function itemsLabel(o: Order) {
  const items = Array.isArray(o.items) ? o.items : []
  const count = items.reduce((n: number, i: any) => n + Number(i.quantity || 0), 0)
  return `${count} item${count === 1 ? '' : 's'}: ${items.map((i: any) => i.name).slice(0,2).join(', ')}${items.length > 2 ? '...' : ''}`
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const navigate = useNavigate()

  async function load() {
    setLoading(true)
    try {
      const r = await laneAOrdersApi.list()
      setOrders(r.orders)
    } catch (e: any) { setError(e?.message || 'Could not load orders.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  useEffect(() => {
    const tick = () => { if (!document.hidden) load() }
    const id = window.setInterval(tick, 3000)
    return () => window.clearInterval(id)
  }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter(o => {
      const tabOk = tab === 'all' || o.status === tab || o.payment_status === tab || o.delivery_status === tab
      const qOk = !q || String(o.id).toLowerCase().includes(q) || (o.customer_name || '').toLowerCase().includes(q) || (o.delivery_area || '').toLowerCase().includes(q)
      return tabOk && qOk
    })
  }, [orders, tab, query])

  const open = orders.find(o => o.id === openId) || null

  async function patch(id: string, body: any) {
    setWorking(true)
    try {
      const r = await laneAOrdersApi.patch(id, body)
      setOrders(prev => prev.map(o => o.id === id ? r.order : o))
    } catch (e: any) { setError(e?.message || 'Could not update order.') }
    finally { setWorking(false) }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Orders</h1>
        <p className="text-sm text-slate-600">All orders, payments, and delivery status.</p>
      </div>

      {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{error}</div>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400"><Icon name="search" /></span>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by id, customer or area" className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-11 pr-3.5 shadow-sm outline-none focus:border-teal-500" />
        </div>
        <div className="flex gap-1 overflow-auto rounded-xl bg-slate-100 p-1 text-sm">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 ${tab===t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{t.replace('_',' ')}</button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Area/fee</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map(o => (
                <tr key={o.id} onClick={() => setOpenId(o.id)} className="cursor-pointer transition hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{String(o.id).slice(0,8)}</td>
                  <td className="px-4 py-3 text-slate-900">{o.customer_name || 'Customer'}<span className="block text-xs text-slate-500">{o.customer_phone || ''}</span></td>
                  <td className="max-w-[220px] truncate px-4 py-3 text-slate-600">{itemsLabel(o)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{formatNaira(Number(o.total || 0))}</td>
                  <td className="px-4 py-3 text-slate-600">{o.delivery_area || '—'}<span className="block text-xs text-slate-500">{formatNaira(Number(o.delivery_fee||0))}</span></td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs ring-1 ring-inset ${o.payment_status==='paid'?'bg-emerald-50 text-emerald-700 ring-emerald-200':'bg-amber-50 text-amber-800 ring-amber-200'}`}>{o.payment_status}</span>{o.payment_claimed_at && <div className="mt-1 text-[10px] text-blue-700">Customer says paid</div>}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700 ring-1 ring-inset ring-slate-200">{o.delivery_status}</span></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <div className="p-4 text-sm text-slate-500">Loading...</div>}
        {!loading && shown.length===0 && <div className="p-6 text-center text-sm text-slate-500">No orders match.</div>}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onClick={() => setOpenId(null)}>
          <aside className="h-full w-full max-w-lg overflow-auto bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-slate-500">{open.id}</div>
                <h2 className="mt-1 text-xl font-semibold text-slate-900">Order details</h2>
              </div>
              <button onClick={() => setOpenId(null)} className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100">Close</button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-slate-50 p-3 text-sm">
                <div><span className="text-slate-500">Customer:</span> {open.customer_name || '—'}</div>
                <div><span className="text-slate-500">Phone:</span> {open.customer_phone || '—'}</div>
                <div><span className="text-slate-500">Area:</span> {open.delivery_area || '—'}</div>
                <div><span className="text-slate-500">Fee:</span> {formatNaira(Number(open.delivery_fee||0))}</div>
                <div><span className="text-slate-500">Total:</span> {formatNaira(Number(open.total||0))}</div>
              </div>

              {open.payment_claimed_at && (
                <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800 ring-1 ring-blue-200">Customer says paid ({open.payment_reference || 'no reference'}).</div>
              )}

              <div>
                <div className="mb-2 text-sm font-semibold text-slate-900">Status</div>
                <select value={open.delivery_status} onChange={e => patch(open.id, { delivery_status: e.target.value })} disabled={working} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  {['pending','to_dispatch','on_the_way','delivered','failed','out_for_delivery','cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold text-slate-900">Delivery note</div>
                <textarea defaultValue={open.delivery_note || ''} onBlur={e => { const v = e.target.value || null; if (v !== (open.delivery_note || null)) patch(open.id, { delivery_note: v }) }} rows={3} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                {open.payment_status !== 'paid' && (
                  <button disabled={working} onClick={() => patch(open.id, { mark_paid: true })} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Mark as paid</button>
                )}
                {open.conversation_id && (
                  <button onClick={() => navigate('/app/inbox')} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Open conversation</button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

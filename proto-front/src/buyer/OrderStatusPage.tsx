import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { storefrontApi, type PublicOrder, type PublicPaymentInstructions } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatDateTime, formatNaira } from '../lib/format'
import { ErrorState, Skeleton } from '../components/ui'

function Step({ label, done, active }: { label: string; done: boolean; active?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? 'bg-brand-600 text-white' : active ? 'bg-amber-100 text-amber-700 ring-2 ring-amber-300' : 'bg-slate-100 text-slate-400'}`}>{done ? '✓' : '•'}</span>
      <span className={`text-sm ${done || active ? 'font-medium text-slate-900' : 'text-slate-500'}`}>{label}</span>
    </div>
  )
}

function useCountdown(expiresAt?: string | null) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!expiresAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [expiresAt])
  return useMemo(() => {
    if (!expiresAt) return null
    const ms = Date.parse(expiresAt) - now
    if (!Number.isFinite(ms)) return null
    if (ms <= 0) return 'Expired'
    const total = Math.floor(ms / 1000)
    const m = Math.floor(total / 60)
    const s = total % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }, [expiresAt, now])
}

export function OrderStatusPage() {
  const { trackingToken = '' } = useParams()
  const { data, error, loading, reload, setData } = useAsync(() => storefrontApi.getOrder(trackingToken))
  const [claiming, setClaiming] = useState(false)
  const [claimMsg, setClaimMsg] = useState('')
  const [pay, setPay] = useState<PublicPaymentInstructions | null>(null)
  const [payLoaded, setPayLoaded] = useState(false)

  const o = (data?.order ?? null) as PublicOrder | null
  const countdown = useCountdown(pay?.expires_at)

  // Poll every 5 seconds (order status + success after webhook)
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const fresh = await storefrontApi.getOrder(trackingToken)
        setData(fresh)
      } catch { /* ignore */ }
    }, 5000)
    return () => clearInterval(t)
  }, [trackingToken, setData])

  // Fetch payment instructions once (and refresh when not paid)
  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const res = await storefrontApi.getPaymentInstructions(trackingToken)
        if (!alive) return
        setPay(res.instructions)
      } catch { /* ignore */ }
      finally { if (alive) setPayLoaded(true) }
    }
    if (o && o.payment_status !== 'paid') void load()
    return () => { alive = false }
  }, [trackingToken, o?.payment_status])

  async function claimPaid() {
    setClaiming(true)
    setClaimMsg('')
    try {
      const res = await storefrontApi.claimPaid(trackingToken)
      setClaimMsg(res.already_paid ? 'Payment already confirmed by the shop.' : "Thanks — we've let the shop know you've paid.")
      const fresh = await storefrontApi.getOrder(trackingToken)
      setData(fresh)
    } catch {
      setClaimMsg('Could not send confirmation. Please try again.')
    } finally {
      setClaiming(false)
    }
  }

  async function copy(text: string) { try { await navigator.clipboard.writeText(text) } catch { /* ignore */ } }

  if (loading && !data) return <div className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-2xl"><Skeleton className="h-96" /></div></div>
  if (error || !data || !o) return <div className="min-h-screen bg-slate-50 px-4 py-16"><div className="mx-auto max-w-lg"><ErrorState message={error || 'Could not load this order.'} onRetry={reload} /></div></div>

  const paid = o.payment_status === 'paid'
  const claimed = !!o.payment_claimed_at
  const placed = true
  const onWay = o.delivery_status === 'out_for_delivery' || o.delivery_status === 'delivered'
  const delivered = o.delivery_status === 'delivered'
  const hasBank = !!(pay?.bank_name || pay?.account_number || pay?.account_name)

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-brand-700">{o.business.name}</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">Order {o.invoice_number}</h1>
              <p className="mt-1 text-sm text-slate-500">Placed {formatDateTime(o.created_at)}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${paid ? 'bg-brand-100 text-brand-700' : claimed ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
              {paid ? 'Paid' : claimed ? 'Payment claimed' : 'Awaiting payment'}
            </span>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Step label="Order placed" done={placed} />
            <Step label="Payment confirmed" done={paid} active={!paid && claimed} />
            <Step label="Out for delivery" done={onWay} active={o.delivery_status === 'out_for_delivery'} />
            <Step label="Delivered" done={delivered} />
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-900">Items</h2>
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {o.items.map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 py-2.5">
                <span className="text-slate-700">{i.name} <span className="text-slate-400">x{i.quantity}</span></span>
                <span className="font-medium text-slate-900">{formatNaira(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatNaira(o.subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Delivery</span><span>{formatNaira(o.delivery_fee)}</span></div>
            <div className="flex justify-between pt-1 text-base font-bold text-slate-900"><span>Total</span><span>{formatNaira(o.total)}</span></div>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-900">Delivery details</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Name</dt><dd className="font-medium text-slate-900">{o.customer_name ?? '—'}</dd></div>
            <div><dt className="text-slate-500">Phone</dt><dd className="font-medium text-slate-900">{o.customer_phone ?? '—'}</dd></div>
            <div><dt className="text-slate-500">Area</dt><dd className="font-medium text-slate-900">{o.delivery_area ?? '—'}</dd></div>
            <div><dt className="text-slate-500">Address</dt><dd className="font-medium text-slate-900">{o.customer_address ?? '—'}{o.delivery_landmark ? ` (${o.delivery_landmark})` : ''}</dd></div>
          </dl>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-900">Payment</h2>
          {paid ? (
            <p className="mt-1 text-sm text-slate-500">Payment confirmed by the shop.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-slate-500">
                {claimed ? 'You marked this as paid. Waiting for the shop to confirm.' : 'Make a transfer to the account below, then tap “I’ve paid” so the shop can confirm.'}
              </p>
              {payLoaded && hasBank && (
                <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                  {pay?.bank_name && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Bank</span><span className="font-semibold text-slate-900">{pay.bank_name}</span></div>}
                  {pay?.account_name && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Account name</span><span className="font-semibold text-slate-900">{pay.account_name}</span></div>}
                  {pay?.account_number && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Account number</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">{pay.account_number}</span>
                        <button type="button" onClick={() => copy(pay.account_number!)} className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-white">Copy</button>
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                    <span className="text-slate-500">Amount to pay</span>
                    <span className="text-base font-bold text-slate-900">{formatNaira(pay?.amount ?? o.total)}</span>
                  </div>
                  {pay?.payment_reference && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Reference</span><span className="font-mono text-xs text-slate-800">{pay.payment_reference}</span></div>}
                  {countdown && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Expires in</span><span className={`font-semibold ${countdown === 'Expired' ? 'text-red-600' : 'text-amber-700'}`}>{countdown}</span></div>}
                  {pay?.note && <p className="text-xs text-slate-500">{pay.note}</p>}
                </div>
              )}
              {claimMsg && <p className="mt-3 text-sm font-medium text-brand-700">{claimMsg}</p>}
              <button type="button" onClick={claimPaid} disabled={claiming} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                {claiming ? 'Sending...' : claimed ? "I've paid (sent again)" : "I've paid"}
              </button>
            </>
          )}
          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-xs text-brand-800"><span className="font-semibold">Test mode, no real money.</span></div>
        </div>

        <p className="text-center text-xs text-slate-400">This page updates automatically. Keep this link to track your order.</p>
      </div>
    </div>
  )
}

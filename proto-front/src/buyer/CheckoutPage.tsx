import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, storefrontApi, type PublicShop, type StorefrontResponse } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatNaira } from '../lib/format'
import { ErrorState, Skeleton } from '../components/ui'
import { Icon } from '../components/icons'
import { CartProvider, useCart } from './CartContext'

function useShop(kind: 'store' | 'catalog') {
  const { slug = '', token = '' } = useParams()
  const loader = useMemo(() => {
    return kind === 'store' ? () => storefrontApi.getStore(slug) : () => storefrontApi.getCatalogLink(token)
  }, [kind, slug, token])
  return { ...useAsync(loader as any), slug, token }
}

function CheckoutInner({ shop, kind, slug, token }: { shop: PublicShop; kind: 'store' | 'catalog'; slug: string; token: string }) {
  const { items, subtotal, clear } = useCart()
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [area, setArea] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const selected = shop.delivery_options.find((o) => o.label === area)
  const deliveryFee = selected?.fee ?? 0
  const total = subtotal + (selected ? deliveryFee : 0)
  const hasBank = !!(shop.payment_instructions.bank_name || shop.payment_instructions.account_number || shop.payment_instructions.account_name)
  const pay = shop.payment_instructions

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (items.length === 0) return setError('Your cart is empty.')
    if (!name.trim()) return setError('Enter your name.')
    if (!/^[+\d][\d\s-]{6,19}$/.test(phone.trim())) return setError('Enter a valid phone number.')
    if (!selected) return setError('Please choose a delivery area.')
    if (!address.trim()) return setError('Enter your delivery address.')
    setError('')
    setSaving(true)
    try {
      const res = await storefrontApi.checkout({
        source: kind === 'store' ? 'store_link' : 'catalog_link',
        store_slug: kind === 'store' ? slug : undefined,
        catalog_token: kind === 'catalog' ? token : undefined,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        delivery_area: selected.label,
        customer_address: address.trim(),
        delivery_landmark: landmark.trim() || undefined,
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      })
      clear()
      nav(`/shop/order/${res.order.tracking_token}`, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not place your order. Please try again.')
      setSaving(false)
    }
  }

  async function copy(text: string) { try { await navigator.clipboard.writeText(text) } catch { /* ignore */ } }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="font-semibold text-slate-800">Your cart is empty</p>
        <Link to={kind === 'store' ? `/s/${slug}` : `/shop/${token}`} className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">Back to shop</Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Full name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required className="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="Your name" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Phone number</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" className="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="080..." />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Delivery</h2>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Delivery area</span>
              <select value={area} onChange={(e) => setArea(e.target.value)} required className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100">
                <option value="">Select an area</option>
                {shop.delivery_options.map((o) => (
                  <option key={o.id} value={o.label}>{o.label} — {formatNaira(o.fee)}{o.eta ? ` (${o.eta})` : ''}</option>
                ))}
              </select>
              {selected && <p className="mt-1.5 text-sm text-slate-500">Delivery fee: <span className="font-semibold text-slate-800">{formatNaira(selected.fee)}</span>{selected.eta ? ` · ${selected.eta}` : ''}</p>}
              {shop.delivery_options.length === 0 && <p className="mt-1.5 text-sm text-amber-700">No delivery areas are configured for this shop yet.</p>}
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Street address</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} required className="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="House number, street" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Landmark <span className="font-normal text-slate-400">(optional)</span></span>
              <input value={landmark} onChange={(e) => setLandmark(e.target.value)} className="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="Near..." />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Payment</h2>
          <p className="mt-1 text-sm text-slate-500">Make a transfer to the account below, then place your order. You’ll confirm payment on the next page.</p>
          {hasBank ? (
            <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
              {pay.bank_name && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Bank</span><span className="font-semibold text-slate-900">{pay.bank_name}</span></div>}
              {pay.account_name && <div className="flex items-center justify-between gap-3"><span className="text-slate-500">Account name</span><span className="font-semibold text-slate-900">{pay.account_name}</span></div>}
              {pay.account_number && (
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
                <span className="text-base font-bold text-slate-900">{formatNaira(total)}</span>
              </div>
              {pay.note && <p className="text-xs text-slate-500">{pay.note}</p>}
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Payment details are not available yet. You can still place the order and the shop will contact you.</div>
          )}
          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-800">
            <span className="font-semibold">Test mode, no real money.</span> Do not make a real transfer.
          </div>
        </section>
      </div>

      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Order summary</h2>
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {items.map(({ product: p, quantity }) => (
              <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                <span className="text-slate-700">{p.name} <span className="text-slate-400">x{quantity}</span></span>
                <span className="font-medium text-slate-900">{formatNaira(p.price * quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatNaira(subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Delivery</span><span>{selected ? formatNaira(deliveryFee) : '—'}</span></div>
            <div className="flex justify-between pt-1 text-base font-bold text-slate-900"><span>Total</span><span>{formatNaira(total)}</span></div>
          </div>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={saving || shop.delivery_options.length === 0} className="mt-5 w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? 'Placing order...' : "I've paid — place order"}
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">By placing this order you agree to pay the total shown above.</p>
        </div>
      </div>
    </form>
  )
}

export function CheckoutPage({ kind }: { kind: 'store' | 'catalog' }) {
  const { slug = '', token = '' } = useParams()
  const nav = useNavigate()
  const state = useShop(kind)
  const { data, error, loading, reload } = state

  if (loading && !data) return <div className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-5xl"><Skeleton className="h-96" /></div></div>
  if (error || !data) return <div className="min-h-screen bg-slate-50 px-4 py-16"><div className="mx-auto max-w-lg"><ErrorState message={error || 'Could not load checkout.'} onRetry={reload} /></div></div>

  const shop = (data as any).shop as PublicShop
  const closed = kind === 'store' && (data as StorefrontResponse).closed
  if (closed) return (
    <div className="min-h-screen bg-slate-50 px-4 py-16"><div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm"><h1 className="text-xl font-bold text-slate-900">This store is closed right now</h1><p className="mt-2 text-slate-500">You can come back later to place an order.</p><Link to={`/s/${slug}`} className="mt-5 inline-block text-sm font-semibold text-brand-700 hover:underline">Back to shop</Link></div></div>
  )

  return (
    <CartProvider scope={kind === 'store' ? `store:${slug}` : `catalog:${token}`}>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
            <button type="button" onClick={() => nav(kind === 'store' ? `/s/${slug}` : `/shop/${token}`)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="arrow-left" className="h-5 w-5" /></button>
            <div>
              <p className="text-sm text-slate-500">{shop.name}</p>
              <h1 className="text-xl font-bold text-slate-900">Checkout</h1>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <CheckoutInner shop={shop} kind={kind} slug={slug} token={token} />
        </main>
      </div>
    </CartProvider>
  )
}

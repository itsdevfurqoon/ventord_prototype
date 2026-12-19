import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError, storefrontApi, type PublicShop } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { ErrorState, Skeleton } from '../components/ui'
import { Icon } from '../components/icons'
import { CartProvider, useCart } from './CartContext'
import { ShopCatalog } from './ShopCatalog'
import { CartDrawer } from './CartDrawer'

function ShopHeader({ shop, note, closed }: { shop: PublicShop; note?: string; closed?: boolean }) {
  const { count } = useCart()
  const [cartOpen, setCartOpen] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-11 w-11 rounded-xl object-cover" /> : <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-100 text-brand-700"><Icon name="store" className="h-5 w-5" /></div>}
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-900">{shop.name}</p>
              <p className="truncate text-xs text-slate-500">{note ?? (shop.address || 'Order online')}</p>
            </div>
          </div>
          <button type="button" onClick={() => setCartOpen(true)} className="relative inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            <Icon name="cart" className="h-5 w-5" />
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-slate-900">{count}</span>}
          </button>
        </div>
        {closed && <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-800">This store is closed right now.</div>}
      </header>
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={() => { setCartOpen(false); nav(`${loc.pathname.replace(/\/$/, '')}/checkout`) }} />
    </>
  )
}

function ExpiredLink({ shop }: { shop: { name: string; store_slug: string | null; logo_url: string | null } | null }) {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-16">
      <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700"><Icon name="alert" className="h-7 w-7" /></div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">This link has expired</h1>
        <p className="mt-2 text-slate-600">Catalog links are valid for 15 minutes. Ask {shop?.name ?? 'the shop'} to send you a new one.</p>
        {shop?.store_slug && <Link to={`/s/${shop.store_slug}`} className="mt-6 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Visit the store</Link>}
      </div>
    </div>
  )
}

export function StorefrontPage() {
  const { slug = '' } = useParams()
  const { data, error, loading, reload } = useAsync(() => storefrontApi.getStore(slug))
  if (loading && !data) return <div className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-6xl space-y-4"><Skeleton className="h-16" /><Skeleton className="h-64" /></div></div>
  if (error || !data) return <div className="min-h-screen bg-slate-50 px-4 py-16"><div className="mx-auto max-w-lg"><ErrorState message={error || 'Could not load this shop.'} onRetry={reload} /></div></div>
  return (
    <CartProvider scope={`store:${slug}`}>
      <div className="min-h-screen bg-slate-50">
        <ShopHeader shop={data.shop} closed={data.closed} />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{data.shop.name}</h1>
            <p className="mt-1 text-slate-500">{data.closed ? 'Browsing is available, but ordering is closed right now.' : 'Browse products and place your order.'}</p>
          </div>
          <ShopCatalog products={data.products} shop={data.shop} />
        </main>
      </div>
    </CartProvider>
  )
}

export function CatalogLinkPage() {
  const { token = '' } = useParams()
  const [expired] = useState(false)
  const { data, error, loading, reload } = useAsync(async () => {
    try {
      return await storefrontApi.getCatalogLink(token)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'link_expired') {
        // will be handled by error display below
      }
      throw e
    }
  })

  if (expired) return <ExpiredLink shop={null} />
  if (loading && !data) return <div className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-6xl space-y-4"><Skeleton className="h-16" /><Skeleton className="h-64" /></div></div>
  if (error || !data) {
    if (error?.toLowerCase().includes('expired')) return <ExpiredLink shop={null} />
    return <div className="min-h-screen bg-slate-50 px-4 py-16"><div className="mx-auto max-w-lg"><ErrorState message={error || 'Could not load this link.'} onRetry={reload} /></div></div>
  }
  return (
    <CartProvider scope={`catalog:${token}`}>
      <div className="min-h-screen bg-slate-50">
        <ShopHeader shop={data.shop} note={data.query ? `Showing results for "${data.query}"` : 'A selection picked for you'} />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{data.shop.name}</h1>
            <p className="mt-1 text-slate-500">{data.query ? `Products matching "${data.query}".` : 'Products picked for you.'} <span className="text-slate-400">This link expires in 15 minutes.</span></p>
          </div>
          <ShopCatalog products={data.products} shop={data.shop} />
        </main>
      </div>
    </CartProvider>
  )
}

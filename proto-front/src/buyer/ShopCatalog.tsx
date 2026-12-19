import { useMemo, useState } from 'react'
import { Icon } from '../components/icons'
import { formatNaira } from '../lib/format'
import type { PublicProduct, PublicShop } from '../lib/api'
import { useCart } from './CartContext'

function stockLabel(s: PublicProduct['stock_status']) {
  if (s === 'sold_out') return <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">Sold out</span>
  if (s === 'low_stock') return <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Low stock</span>
  return null
}

function ProductTile({ p, onOpen }: { p: PublicProduct; onOpen: (p: PublicProduct) => void }) {
  return (
    <button type="button" onClick={() => onOpen(p)} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="aspect-[4/3] overflow-hidden bg-slate-100">
        {p.image_url ? (
          <img src={p.image_url} alt={p.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
            <Icon name="box" className="h-10 w-10" />
          </div>
        )}
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 font-semibold text-slate-900">{p.name}</h3>
          {stockLabel(p.stock_status)}
        </div>
        <p className="text-sm capitalize text-slate-500">{p.niche}</p>
        <p className="font-bold text-slate-900">{formatNaira(p.price)}</p>
      </div>
    </button>
  )
}

export function ProductDetail({ product, onClose }: { product: PublicProduct; onClose: () => void }) {
  const { add } = useCart()
  const soldOut = product.stock_status === 'sold_out'
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center sm:justify-center">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={product.name} className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl">
        <div className="sticky top-0 flex justify-center bg-white/90 pt-3 pb-1 backdrop-blur sm:hidden"><div className="h-1.5 w-12 rounded-full bg-slate-300" /></div>
        <div className="p-5 sm:p-6">
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-lg bg-white/90 text-slate-600 shadow hover:bg-slate-100">
            <Icon name="close" />
          </button>
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
            {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400"><Icon name="box" className="h-16 w-16" /></div>}
          </div>
          <div className="mt-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{product.niche}</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">{product.name}</h2>
              </div>
              {stockLabel(product.stock_status)}
            </div>
            <p className="text-2xl font-extrabold text-slate-900">{formatNaira(product.price)}</p>
            <p className="text-sm text-slate-500">{soldOut ? 'This item is currently sold out.' : product.stock_status === 'low_stock' ? 'Only a few left — order soon.' : 'Available for order.'}</p>
            <button type="button" disabled={soldOut} onClick={() => { add(product); onClose() }} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
              <Icon name="cart" className="h-5 w-5" /> {soldOut ? 'Sold out' : 'Add to cart'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const PAGE_SIZE = 20

export function ShopCatalog({ products, shop }: { products: PublicProduct[]; shop: PublicShop }) {
  const [query, setQuery] = useState('')
  const [niche, setNiche] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<PublicProduct | null>(null)

  const niches = useMemo(() => ['all', ...Array.from(new Set(products.map((p) => p.niche))).sort()], [products])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => (niche === 'all' || p.niche === niche) && (!q || p.name.toLowerCase().includes(q) || p.niche.toLowerCase().includes(q)))
  }, [products, query, niche])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const shown = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400"><Icon name="search" /></span>
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder={`Search ${shop.name}...`} aria-label="Search products" className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-11 pr-3.5 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {niches.map((n) => (
          <button key={n} type="button" onClick={() => { setNiche(n); setPage(1) }} className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${niche === n ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {n === 'all' ? 'All' : n}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="font-semibold text-slate-800">No products found</p>
          <p className="mt-1 text-sm text-slate-500">Try a different search or category.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((p) => <ProductTile key={p.id} p={p} onOpen={setOpen} />)}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50">Previous</button>
          <span className="text-sm text-slate-500">Page {safePage} of {totalPages}</span>
          <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50">Next</button>
        </div>
      )}

      {open && <ProductDetail product={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/icons'
import type { Product } from '../../lib/api'
import { formatNaira } from '../../lib/format'

const PAGE_SIZE = 20

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">Sold out</span>
  if (stock <= 5) return <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Low at 5 or fewer</span>
  return <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">In stock</span>
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(!checked) }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-emerald-500' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

type MenuProps = {
  product: Product
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
}

function RowMenu({ product, onEdit, onDuplicate, onDelete }: MenuProps) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [open])

  return (
    <div className="relative flex justify-end" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Actions for ${product.name}`}
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5"><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></svg>
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-20 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl">
          <button type="button" onClick={() => { setOpen(false); onEdit() }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><Icon name="edit" className="h-4 w-4" /> Edit</button>
          <button type="button" onClick={() => { setOpen(false); onDuplicate() }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><Icon name="copy" className="h-4 w-4" /> Duplicate</button>
          <button type="button" onClick={() => { setOpen(false); onDelete() }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"><Icon name="trash" className="h-4 w-4" /> Delete</button>
        </div>
      )}
    </div>
  )
}

type Props = {
  products: Product[]
  onDelete: (p: Product) => void
  onDuplicate: (p: Product) => void
  onToggleActive: (p: Product, active: boolean) => void
}

export function ProductList({ products, onDelete, onDuplicate, onToggleActive }: Props) {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const shown = products.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  useEffect(() => { setPage(1) }, [products.length])

  const editPath = (p: Product) => `/app/products/edit/${p.id}`

  return (
    <>
      {/* Desktop table: sticky header, no nested horizontal scroll on phones. */}
      <div className="hidden max-h-[70vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 shadow-[0_1px_0_0_#e2e8f0]">
            <tr>
              <th scope="col" className="px-4 py-3.5">Product</th>
              <th scope="col" className="px-4 py-3.5">Price</th>
              <th scope="col" className="px-4 py-3.5">Stock</th>
              <th scope="col" className="px-4 py-3.5">Active</th>
              <th scope="col" className="px-4 py-3.5">Updated</th>
              <th scope="col" className="px-4 py-3.5 text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((p) => (
              <tr key={p.id} className="product-row transition hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {p.image_url
                      ? <img src={p.image_url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" />
                      : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Icon name="box" className="h-5 w-5" /></span>}
                    <div className="min-w-0">
                      <Link to={editPath(p)} className="block truncate font-semibold text-slate-900 hover:text-brand-700">{p.name}</Link>
                      <span className="block truncate text-xs capitalize text-slate-500">{p.niche}</span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{formatNaira(p.price)}</td>
                <td className="px-4 py-3"><StockBadge stock={p.stock} /></td>
                <td className="px-4 py-3"><Switch checked={p.active} onChange={(v) => onToggleActive(p, v)} label={`${p.active ? 'Deactivate' : 'Activate'} ${p.name}`} /></td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.updated_at ? new Date(p.updated_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '—'}</td>
                <td className="px-3 py-2">
                  <RowMenu
                    product={p}
                    onEdit={() => navigate(editPath(p))}
                    onDuplicate={() => onDuplicate(p)}
                    onDelete={() => onDelete(p)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: stacked cards, no horizontal scroll. */}
      <ul className="space-y-3 pb-20 md:hidden">
        {shown.map((p) => (
          <li key={p.id} className="product-row rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              {p.image_url
                ? <img src={p.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
                : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400"><Icon name="box" className="h-6 w-6" /></span>}
              <div className="min-w-0 flex-1">
                <Link to={editPath(p)} className="block truncate font-semibold text-slate-900">{p.name}</Link>
                <div className="mt-0.5 truncate text-xs capitalize text-slate-500">{p.niche}</div>
                <div className="mt-2 font-bold text-slate-900">{formatNaira(p.price)}</div>
              </div>
              <RowMenu
                product={p}
                onEdit={() => navigate(editPath(p))}
                onDuplicate={() => onDuplicate(p)}
                onDelete={() => onDelete(p)}
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <StockBadge stock={p.stock} />
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">{p.active ? 'Active' : 'Hidden'}</span>
                <Switch checked={p.active} onChange={(v) => onToggleActive(p, v)} label={`${p.active ? 'Deactivate' : 'Activate'} ${p.name}`} />
              </div>
            </div>
          </li>
        ))}
      </ul>

      {products.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-center gap-3 pb-20 md:pb-0">
          <button type="button" disabled={safePage <= 1} onClick={() => setPage((n) => Math.max(1, n - 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50">Previous</button>
          <span className="text-sm text-slate-500">Page {safePage} of {totalPages}</span>
          <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((n) => Math.min(totalPages, n + 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50">Next</button>
        </div>
      )}
    </>
  )
}

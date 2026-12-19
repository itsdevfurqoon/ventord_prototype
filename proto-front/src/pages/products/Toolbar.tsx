import { useState } from 'react'
import { Icon } from '../../components/icons'

export type ProductFilters = {
  query: string
  niche: string
  stock: 'all' | 'in' | 'low' | 'out'
  sort: 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc' | 'updated_desc' | 'stock_asc'
}

type Props = {
  filters: ProductFilters
  onChange: (next: ProductFilters) => void
  niches: string[]
}

const SORTS: { value: ProductFilters['sort']; label: string }[] = [
  { value: 'name_asc', label: 'Name A-Z' },
  { value: 'name_desc', label: 'Name Z-A' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'stock_asc', label: 'Stock: low first' },
]

const selectClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100'

function FilterFields({ filters, onChange, niches }: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Niche</span>
        <select value={filters.niche} onChange={(e) => onChange({ ...filters, niche: e.target.value })} className={selectClass}>
          <option value="all">All niches</option>
          {niches.map((n) => <option key={n} value={n} className="capitalize">{n}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Stock</span>
        <select value={filters.stock} onChange={(e) => onChange({ ...filters, stock: e.target.value as ProductFilters['stock'] })} className={selectClass}>
          <option value="all">All stock levels</option>
          <option value="in">In stock</option>
          <option value="low">Low (5 or fewer)</option>
          <option value="out">Sold out</option>
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Sort</span>
        <select value={filters.sort} onChange={(e) => onChange({ ...filters, sort: e.target.value as ProductFilters['sort'] })} className={selectClass}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
    </div>
  )
}

export function Toolbar({ filters, onChange, niches }: Props) {
  const [sheet, setSheet] = useState(false)
  const activeCount = (filters.niche !== 'all' ? 1 : 0) + (filters.stock !== 'all' ? 1 : 0)

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400"><Icon name="search" /></span>
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search products by name"
            aria-label="Search products"
            className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-11 pr-3.5 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
          />
        </div>
        <div className="hidden flex-1 sm:block"><FilterFields filters={filters} onChange={onChange} niches={niches} /></div>
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm sm:hidden"
        >
          <Icon name="menu" className="h-4 w-4" /> Filters
          {activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] text-white">{activeCount}</span>}
        </button>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-[70] flex items-end sm:hidden" onClick={() => setSheet(false)}>
          <div className="absolute inset-0 bg-slate-950/40" aria-hidden="true" />
          <div className="relative w-full rounded-t-3xl bg-white p-5 pb-8 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Filters</h2>
              <button type="button" onClick={() => setSheet(false)} aria-label="Close filters" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="close" /></button>
            </div>
            <FilterFields filters={filters} onChange={onChange} niches={niches} />
            <button type="button" onClick={() => setSheet(false)} className="mt-5 w-full rounded-xl bg-brand-600 py-3 font-semibold text-white">Show products</button>
          </div>
        </div>
      )}
    </>
  )
}

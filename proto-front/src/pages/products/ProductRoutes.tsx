import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../../components/icons'
import { ErrorState } from '../../components/ui'
import { Toast } from '../../components/Toast'
import { formatNaira } from '../../lib/format'
import type { Product } from '../../lib/api'
import { useProductRoutes } from './productRoutesContext'
import { DeleteDialog } from './DeleteDialog'
import { ProductCatalog } from './ProductCatalog'
import { ProductForm } from './ProductForm'
import { ProductList } from './ProductList'
import { Toolbar, type ProductFilters } from './Toolbar'

const DEFAULT_FILTERS: ProductFilters = { query: '', niche: 'all', stock: 'all', sort: 'name_asc' }

function ProductStats({ products }: { products: Product[] }) {
  const stats = useMemo(() => ({
    total: products.length,
    inventoryValue: products.reduce((sum, product) => sum + product.price * product.stock, 0),
    stockUnits: products.reduce((sum, product) => sum + product.stock, 0),
    outOfStock: products.filter((product) => product.stock === 0).length,
  }), [products])

  return (
    <section aria-label="Product statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total products" value={String(stats.total)} icon="box" />
      <Stat label="Inventory value" value={formatNaira(stats.inventoryValue)} icon="naira" />
      <Stat label="Stock units" value={stats.stockUnits.toLocaleString()} icon="cart" />
      <Stat label="Out of stock" value={String(stats.outOfStock)} icon="alert" tone={stats.outOfStock > 0 ? 'warn' : 'default'} />
    </section>
  )
}

function Stat({ label, value, icon, tone = 'default' }: { label: string; value: string; icon: 'box' | 'naira' | 'cart' | 'alert'; tone?: 'default' | 'warn' }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone === 'warn' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'}`}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="truncate text-lg font-bold text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function matchStock(p: Product, stock: ProductFilters['stock']) {
  if (stock === 'in') return p.stock > 5
  if (stock === 'low') return p.stock > 0 && p.stock <= 5
  if (stock === 'out') return p.stock === 0
  return true
}

function sortProducts(items: Product[], sort: ProductFilters['sort']) {
  const sorted = [...items]
  switch (sort) {
    case 'name_desc': return sorted.sort((a, b) => b.name.localeCompare(a.name))
    case 'price_asc': return sorted.sort((a, b) => a.price - b.price)
    case 'price_desc': return sorted.sort((a, b) => b.price - a.price)
    case 'stock_asc': return sorted.sort((a, b) => a.stock - b.stock)
    case 'updated_desc': return sorted.sort((a, b) => String(b.updated_at ?? b.created_at ?? '').localeCompare(String(a.updated_at ?? a.created_at ?? '')))
    default: return sorted.sort((a, b) => a.name.localeCompare(b.name))
  }
}

export function ProductListPage() {
  const { products, removeProduct, duplicateProduct, toggleActive } = useProductRoutes()
  const [filters, setFilters] = useState<ProductFilters>(DEFAULT_FILTERS)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const niches = useMemo(() => [...new Set(products.map((p) => p.niche).filter(Boolean))].sort(), [products])
  const shown = useMemo(() => {
    const search = filters.query.trim().toLowerCase()
    const filtered = products.filter((p) =>
      (!search || p.name.toLowerCase().includes(search) || (p.description ?? '').toLowerCase().includes(search)) &&
      (filters.niche === 'all' || p.niche === filters.niche) &&
      matchStock(p, filters.stock))
    return sortProducts(filtered, filters.sort)
  }, [products, filters])

  async function onDuplicate(p: Product) {
    try { await duplicateProduct(p); setToast('Product duplicated.') }
    catch { setToast('Could not duplicate this product.') }
  }

  async function onToggle(p: Product, active: boolean) {
    try { await toggleActive(p, active); setToast(active ? 'Product is now active.' : 'Product is hidden.') }
    catch { setToast('Could not change product visibility.') }
  }

  const clearFilters = () => setFilters(DEFAULT_FILTERS)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Product list</h1>
        <p className="mt-1 text-slate-500">See your inventory at a glance and manage each product.</p>
      </div>
      <ProductStats products={products} />

      <div className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <p className="text-sm text-slate-500">Search, edit, and manage the products your assistant can sell.</p>
          <p className="shrink-0 text-sm text-slate-500">{shown.length} {shown.length === 1 ? 'product' : 'products'}</p>
        </div>
        <Toolbar filters={filters} onChange={setFilters} niches={niches} />
        {shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="font-semibold text-slate-800">{products.length === 0 ? 'No products yet' : 'No products match these filters'}</p>
            <p className="mt-1 text-sm text-slate-500">
              {products.length === 0 ? 'Add a product so your assistant can start selling for you.' : 'Try a different search or clear your filters.'}
            </p>
            {products.length === 0 ? (
              <Link to="../add" className="mt-4 inline-flex items-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Add your first product</Link>
            ) : (
              <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-brand-700 hover:underline">Clear filters</button>
            )}
          </div>
        ) : (
          <ProductList products={shown} onDelete={setDeleting} onDuplicate={onDuplicate} onToggleActive={onToggle} />
        )}
      </div>

      <Link
        to="../add"
        className="fixed bottom-6 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-3.5 font-semibold text-white shadow-xl transition hover:bg-brand-700 md:hidden"
      >
        <Icon name="plus" className="h-5 w-5" /> Add product
      </Link>

      {deleting && <DeleteDialog product={deleting} onDeleted={removeProduct} onCancel={() => setDeleting(null)} />}
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}

export function ProductEditorPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { products, saveProduct } = useProductRoutes()
  const [toast, setToast] = useState<string | null>(null)
  const product = productId ? products.find((item) => item.id === productId) ?? null : null

  if (productId && !product) {
    return <ErrorState message="This product could not be found. It may have been deleted." onRetry={() => navigate('/app/products/list')} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{product ? 'Edit product' : 'Add product'}</h1>
        <p className="mt-1 text-slate-500">{product ? 'Update this product’s details.' : 'Create a product your assistant can offer to customers.'}</p>
      </div>
      <div className="max-w-3xl">
        <button
          type="button"
          onClick={() => navigate('/app/products/list')}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
        >
          <Icon name="arrow-left" className="h-4 w-4" /> Back to products
        </button>
        <ProductForm
          key={product?.id ?? 'new'}
          product={product}
          onSaved={(saved) => {
            saveProduct(saved)
            navigate('/app/products/list')
          }}
          onCancel={() => navigate('/app/products/list')}
          onToast={setToast}
        />
      </div>
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}

export function ProductCatalogPage() {
  const { products } = useProductRoutes()
  const [filters, setFilters] = useState<ProductFilters>(DEFAULT_FILTERS)
  const niches = useMemo(() => [...new Set(products.map((p) => p.niche).filter(Boolean))].sort(), [products])
  const shown = useMemo(() => {
    const search = filters.query.trim().toLowerCase()
    return sortProducts(products.filter((p) =>
      (!search || p.name.toLowerCase().includes(search)) &&
      (filters.niche === 'all' || p.niche === filters.niche) &&
      matchStock(p, filters.stock)), filters.sort)
  }, [products, filters])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Catalog</h1>
        <p className="mt-1 text-slate-500">Your permanent store link and a preview of what buyers see.</p>
      </div>
      <ProductCatalog products={shown} />
      <div className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex items-end justify-between gap-4">
          <p className="text-sm text-slate-500">Filter the preview catalog.</p>
          <p className="shrink-0 text-sm text-slate-500">{shown.length} {shown.length === 1 ? 'item' : 'items'}</p>
        </div>
        <Toolbar filters={filters} onChange={setFilters} niches={niches} />
        {shown.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">No products match these filters.</div>
        )}
      </div>
    </div>
  )
}

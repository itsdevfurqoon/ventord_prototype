import { useMemo, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ErrorState, Skeleton } from '../components/ui'
import { productsApi, type Product } from '../lib/api'
import { gsap, useGsap } from '../lib/useGsap'
import { useAsync } from '../lib/useAsync'
import type { ProductRoutesContext } from './products/productRoutesContext'

function jsonBody(product: Product | Pick<Product, 'name' | 'niche' | 'description' | 'price' | 'floor_price' | 'stock' | 'active'> & { image_url?: string | null }) {
  const body = new FormData()
  body.append('data', JSON.stringify(product))
  return body
}

export default function Products() {
  const { data, error, loading, reload, setData } = useAsync(() => productsApi.list())
  const root = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const products = useMemo(() => data?.products ?? [], [data])

  useGsap(root, () => {
    const rows = gsap.utils.toArray<HTMLElement>('.product-row')
    if (rows.length === 0) return
    gsap.fromTo(rows, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.035, ease: 'power2.out', clearProps: 'transform,opacity,visibility' })
  }, [loading, location.pathname, products.length])

  const saveProduct = (product: Product) => {
    const exists = products.some((item) => item.id === product.id)
    const next = exists ? products.map((item) => (item.id === product.id ? product : item)) : [...products, product]
    setData({ products: [...next].sort((a, b) => a.name.localeCompare(b.name)) })
  }

  const removeProduct = (id: string) => {
    setData({ products: products.filter((product) => product.id !== id) })
  }

  const duplicateProduct = async (product: Product) => {
    const body = jsonBody({
      name: `${product.name} (copy)`,
      niche: product.niche,
      description: product.description ?? '',
      price: product.price,
      floor_price: product.floor_price,
      stock: 0,
      active: product.active,
      image_url: product.image_url,
    })
    const res = await productsApi.create(body)
    saveProduct(res.product)
    return res.product
  }

  const toggleActive = async (product: Product, active: boolean) => {
    const body = jsonBody({
      name: product.name,
      niche: product.niche,
      description: product.description ?? '',
      price: product.price,
      floor_price: product.floor_price,
      stock: product.stock,
      active,
      ...(product.image_url ? { image_url: product.image_url } : {}),
    })
    const res = await productsApi.update(product.id, body)
    saveProduct(res.product)
    return res.product
  }

  if (loading && !data) {
    return (
      <div ref={root} className="space-y-3">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-16" />
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}
      </div>
    )
  }

  if (error || !data) {
    return <ErrorState message={error || 'No data.'} onRetry={reload} />
  }

  return (
    <div ref={root}>
      <Outlet context={{ products, saveProduct, removeProduct, duplicateProduct, toggleActive } satisfies ProductRoutesContext} />
    </div>
  )
}

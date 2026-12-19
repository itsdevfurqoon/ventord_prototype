import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PublicProduct } from '../lib/api'

export type CartItem = { product: PublicProduct; quantity: number }

type CartState = {
  items: CartItem[]
  add: (p: PublicProduct) => void
  inc: (id: string) => void
  dec: (id: string) => void
  remove: (id: string) => void
  clear: () => void
  count: number
  subtotal: number
}

const Ctx = createContext<CartState | null>(null)
export const useCart = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCart outside provider')
  return v
}

function keyFor(scope: string) { return `ventord_cart:${scope}` }

export function CartProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const storageKey = keyFor(scope)
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as CartItem[]) : []
    } catch { return [] }
  })

  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(items)) }, [items, storageKey])

  function add(p: PublicProduct) {
    if (p.stock_status === 'sold_out') return
    setItems((prev) => {
      const found = prev.find((i) => i.product.id === p.id)
      if (found) return prev.map((i) => i.product.id === p.id ? { ...i, quantity: i.quantity + 1 } : i)
      return [...prev, { product: p, quantity: 1 }]
    })
  }
  function inc(id: string) { setItems((prev) => prev.map((i) => i.product.id === id ? { ...i, quantity: i.quantity + 1 } : i)) }
  function dec(id: string) { setItems((prev) => prev.flatMap((i) => i.product.id === id ? (i.quantity > 1 ? [{ ...i, quantity: i.quantity - 1 }] : []) : [i])) }
  function remove(id: string) { setItems((prev) => prev.filter((i) => i.product.id !== id)) }
  function clear() { setItems([]) }

  const count = items.reduce((n, i) => n + i.quantity, 0)
  const subtotal = items.reduce((n, i) => n + i.product.price * i.quantity, 0)
  const value = useMemo(() => ({ items, add, inc, dec, remove, clear, count, subtotal }), [items, count, subtotal])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

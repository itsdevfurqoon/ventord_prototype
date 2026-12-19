// The ONLY file that touches product data. The agent imports searchProducts and getProduct
// and nothing else, so this can be swapped for Supabase without touching the agent.

import { admin } from '../agent/supabase.js'

export type Product = {
  id: string
  name: string
  niche: string
  price: number
  floor_price: number // about 80% of price; never leaves the server
  stock: number
}

const p = (id: string, name: string, niche: 'fashion' | 'beauty', price: number, stock: number): Product => ({
  id,
  name,
  niche,
  price,
  floor_price: Math.round((price * 0.8) / 100) * 100,
  stock,
})

const PRODUCTS: Product[] = [
  p('p01', 'Ankara Gown', 'fashion', 18500, 6),
  p('p02', 'Men’s Senator Wear', 'fashion', 25000, 4),
  p('p03', 'Lace Aso Ebi Set', 'fashion', 32000, 3),
  p('p04', 'Ladies Ankara Skirt', 'fashion', 9500, 12),
  p('p05', 'Men’s Kaftan', 'fashion', 15000, 8),
  p('p06', 'Leather Sandals', 'fashion', 12000, 10),
  p('p07', 'Beaded Handbag', 'fashion', 14500, 0),
  p('p08', 'Adire Fabric (6 yards)', 'fashion', 11000, 15),
  p('p09', 'Shea Butter (500g)', 'beauty', 3500, 12),
  p('p10', 'Black Soap (Pack of 3)', 'beauty', 2500, 20),
  p('p11', 'Argan Hair Oil', 'beauty', 6500, 9),
  p('p12', 'Matte Lipstick Set', 'beauty', 7500, 14),
  p('p13', 'Vitamin C Face Serum', 'beauty', 9000, 5),
  p('p14', 'Body Perfume Spray', 'beauty', 5500, 0),
  p('p15', 'Coconut Hair Cream', 'beauty', 4000, 18),
]

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ')

const wordsOf = (query: string) => norm(query).split(/\s+/).filter(Boolean)

// With a businessId these read that shop's rows from Supabase; without one they use the seed list.
export async function searchProducts(query: string, businessId?: string, limit = 5): Promise<Product[]> {
  const words = wordsOf(query)
  if (words.length === 0) return []

  if (businessId) {
    // words contain only letters and digits (see norm), so they are safe inside the filter string
    const filter = words.flatMap((w) => [`name.ilike.%${w}%`, `niche.ilike.%${w}%`]).join(',')
    const { data, error } = await admin
      .from('products')
      .select('id, name, niche, price, floor_price, stock')
      .eq('business_id', businessId)
      .or(filter)
      .limit(limit)
    if (error) throw new Error('Product search failed.')
    return (data ?? []) as Product[]
  }

  return PRODUCTS.filter((item) => {
    const hay = norm(`${item.name} ${item.niche}`)
    return words.some((w) => hay.includes(w))
  }).slice(0, limit)
}

export async function getProduct(id: string, businessId?: string): Promise<Product | undefined> {
  if (businessId) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined
    const { data, error } = await admin
      .from('products')
      .select('id, name, niche, price, floor_price, stock')
      .eq('business_id', businessId)
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error('Product lookup failed.')
    return (data as Product | null) ?? undefined
  }
  return PRODUCTS.find((item) => item.id === id)
}

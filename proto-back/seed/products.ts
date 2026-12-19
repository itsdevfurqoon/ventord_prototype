import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import path from 'node:path'

config({ path: path.resolve(import.meta.dirname, '../.env') })

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in proto-back/.env')
  process.exit(1)
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

type Seed = {
  name: string
  niche: 'fashion' | 'beauty' | 'electronics' | 'home' | 'food'
  price: number
  floor_price: number
  stock: number
}

// 40 sample products across 5 niches. Prices in Naira. floor ~80% of price.
// Includes 4 sold out (stock 0) and 5 low stock (1-4).
const PRODUCTS: Seed[] = [
  { name: 'Ankara Midi Gown', niche: 'fashion', price: 18500, floor_price: 14800, stock: 12 },
  { name: "Men's Senator Set", niche: 'fashion', price: 35000, floor_price: 28000, stock: 6 },
  { name: 'Lace Aso Ebi (5 yards)', niche: 'fashion', price: 28000, floor_price: 22400, stock: 3 },
  { name: 'Adire Bubu Dress', niche: 'fashion', price: 15000, floor_price: 12000, stock: 9 },
  { name: 'Unisex Slides', niche: 'fashion', price: 7500, floor_price: 6000, stock: 25 },
  { name: 'Beaded Tote Bag', niche: 'fashion', price: 12000, floor_price: 9600, stock: 0 },
  { name: "Men's Kaftan (White)", niche: 'fashion', price: 22000, floor_price: 17600, stock: 4 },
  { name: 'Silk Head Scarf', niche: 'fashion', price: 4500, floor_price: 3600, stock: 18 },

  { name: 'Shea Butter (500g)', niche: 'beauty', price: 3500, floor_price: 2800, stock: 20 },
  { name: 'Vitamin C Face Serum', niche: 'beauty', price: 9000, floor_price: 7200, stock: 7 },
  { name: 'Matte Lipstick Set', niche: 'beauty', price: 7500, floor_price: 6000, stock: 14 },
  { name: 'Black Soap Pack (3)', niche: 'beauty', price: 2500, floor_price: 2000, stock: 30 },
  { name: 'Argan Hair Oil', niche: 'beauty', price: 6500, floor_price: 5200, stock: 2 },
  { name: 'Body Perfume Mist', niche: 'beauty', price: 5500, floor_price: 4400, stock: 0 },
  { name: 'Coconut Hair Cream', niche: 'beauty', price: 4000, floor_price: 3200, stock: 16 },
  { name: 'Sunscreen SPF 50', niche: 'beauty', price: 11000, floor_price: 8800, stock: 5 },

  { name: 'Oraimo Power Bank 20000mAh', niche: 'electronics', price: 18500, floor_price: 14800, stock: 10 },
  { name: 'Wireless Earbuds', niche: 'electronics', price: 12000, floor_price: 9600, stock: 8 },
  { name: 'USB-C Fast Charger 25W', niche: 'electronics', price: 8500, floor_price: 6800, stock: 15 },
  { name: 'Phone Ring Light', niche: 'electronics', price: 6000, floor_price: 4800, stock: 0 },
  { name: 'Bluetooth Speaker Mini', niche: 'electronics', price: 14500, floor_price: 11600, stock: 6 },
  { name: 'Smart Watch Lite', niche: 'electronics', price: 25000, floor_price: 20000, stock: 3 },
  { name: 'Laptop Stand Adjustable', niche: 'electronics', price: 16000, floor_price: 12800, stock: 11 },
  { name: 'Memory Card 64GB', niche: 'electronics', price: 7000, floor_price: 5600, stock: 22 },

  { name: 'Scented Candle Set', niche: 'home', price: 6500, floor_price: 5200, stock: 13 },
  { name: 'Throw Pillow Covers (2)', niche: 'home', price: 8000, floor_price: 6400, stock: 9 },
  { name: 'Non-stick Frying Pan', niche: 'home', price: 12500, floor_price: 10000, stock: 7 },
  { name: 'LED Bedside Lamp', niche: 'home', price: 9500, floor_price: 7600, stock: 4 },
  { name: 'Cotton Bedsheet Set', niche: 'home', price: 18000, floor_price: 14400, stock: 5 },
  { name: 'Plastic Storage Baskets (3)', niche: 'home', price: 5500, floor_price: 4400, stock: 20 },
  { name: 'Electric Kettle 1.8L', niche: 'home', price: 13500, floor_price: 10800, stock: 0 },
  { name: 'Wall Clock Minimal', niche: 'home', price: 7000, floor_price: 5600, stock: 12 },

  { name: 'Honey Jar (500ml)', niche: 'food', price: 5500, floor_price: 4400, stock: 18 },
  { name: 'Chin Chin (Big Pack)', niche: 'food', price: 3000, floor_price: 2400, stock: 25 },
  { name: 'Smoked Catfish (1kg)', niche: 'food', price: 15000, floor_price: 12000, stock: 6 },
  { name: 'Groundnut Oil (2L)', niche: 'food', price: 8500, floor_price: 6800, stock: 10 },
  { name: 'Dried Pepper Mix', niche: 'food', price: 2500, floor_price: 2000, stock: 1 },
  { name: 'Plantain Chips (Pack of 5)', niche: 'food', price: 4000, floor_price: 3200, stock: 24 },
  { name: 'Ofada Rice (5kg)', niche: 'food', price: 12000, floor_price: 9600, stock: 8 },
  { name: 'Zobo Drink (Pack of 6)', niche: 'food', price: 4500, floor_price: 3600, stock: 0 },
]

async function main() {
  // Pick a target business: env BUSINESS_ID or the single business in DB.
  let businessId = (process.env.BUSINESS_ID ?? '').trim()
  if (!businessId) {
    const { data, error } = await admin.from('businesses').select('id, name').limit(2)
    if (error) throw new Error(`Could not load businesses: ${error.message}`)
    if (!data || data.length === 0) throw new Error('No business found. Complete setup first, then re-run.')
    if (data.length > 1) throw new Error('Multiple businesses found. Re-run with BUSINESS_ID=<uuid>.')
    businessId = (data[0] as { id: string }).id
    console.log(`Using business: ${(data[0] as { name?: string }).name ?? businessId}`)
  }

  const { data: existing, error: exErr } = await admin
    .from('products')
    .select('name')
    .eq('business_id', businessId)
  if (exErr) throw new Error(`Could not read products: ${exErr.message}`)
  const existingNames = new Set((existing ?? []).map((r: any) => String(r.name).toLowerCase()))

  const toInsert = PRODUCTS.filter((p) => !existingNames.has(p.name.toLowerCase())).map((p) => ({
    ...p,
    business_id: businessId,
    image_url: null, // neutral tiles; no images
  }))

  if (toInsert.length === 0) {
    console.log('Nothing to insert. All seed products already exist for this business.')
    return
  }

  const { error: insErr } = await admin.from('products').insert(toInsert)
  if (insErr) throw new Error(`Insert failed: ${insErr.message}`)
  console.log(`Inserted ${toInsert.length} products (skipped ${PRODUCTS.length - toInsert.length} existing).`)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})

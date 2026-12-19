import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ query: z.string().trim().min(1).max(80) })

registerTool({
  name: 'search_products',
  description: 'Search active products by name/niche. Returns public product info only.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string', description: 'What the customer is looking for' } },
    required: ['query'],
    additionalProperties: false,
  },
  async execute(raw) {
    const { query } = argsSchema.parse(raw)
    const words = query.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 6)
    if (!words.length) return { products: [] }
    const or = words.flatMap(w => [`name.ilike.%${w}%`, `niche.ilike.%${w}%`]).join(',')
    const { data, error } = await admin
      .from('products')
      .select('id,name,niche,description,price,stock,active,image_url')
      .eq('active', true)
      .or(or)
      .limit(8)
    if (error) return { error: 'Could not search products.' }
    const products = (data ?? []).map((p: any) => ({
      id: p.id,
      name: p.name,
      niche: p.niche,
      description: p.description,
      price: Number(p.price),
      in_stock: Number(p.stock) > 0,
      stock: Number(p.stock),
      image_url: p.image_url ?? null,
    }))
    return { products, count: products.length }
  },
})

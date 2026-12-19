import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ product_id: z.string().uuid() })

registerTool({
  name: 'check_stock',
  description: 'Check current stock and price for one product by id.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { product_id: { type: 'string' } },
    required: ['product_id'],
    additionalProperties: false,
  },
  async execute(raw) {
    const { product_id } = argsSchema.parse(raw)
    const { data, error } = await admin
      .from('products')
      .select('id,name,price,stock,active')
      .eq('id', product_id)
      .maybeSingle()
    if (error) return { error: 'Could not check stock.' }
    if (!data) return { error: 'Product not found.' }
    const p = data as any
    return { id: p.id, name: p.name, price: Number(p.price), stock: Number(p.stock), in_stock: Number(p.stock) > 0 && p.active !== false, active: p.active !== false }
  },
})

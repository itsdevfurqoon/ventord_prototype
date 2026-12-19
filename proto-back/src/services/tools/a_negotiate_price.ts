import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({
  product_id: z.string().uuid(),
  offered_price: z.number().positive().max(100000000),
})

function roundNaira(n: number) { return Math.round(n) }

registerTool({
  name: 'negotiate_price',
  description: 'Evaluate a customer price offer for a product. Enforces floor price in code. Returns accepted/rejected and counter price.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: {
      product_id: { type: 'string' },
      offered_price: { type: 'number', description: 'Customer offered price in NGN' },
    },
    required: ['product_id', 'offered_price'],
    additionalProperties: false,
  },
  async execute(raw) {
    const { product_id, offered_price } = argsSchema.parse(raw)
    const { data, error } = await admin
      .from('products')
      .select('id,name,price,floor_price,active,stock')
      .eq('id', product_id)
      .maybeSingle()
    if (error) return { error: 'Could not check price.' }
    if (!data) return { error: 'Product not found.' }
    const p = data as any
    if (p.active === false) return { error: 'Product is not available.' }
    const price = Number(p.price)
    const floor = Number(p.floor_price)
    const offer = roundNaira(offered_price)
    // Never reveal floor. Accept if >= floor.
    if (offer >= floor && offer <= price) {
      return { accepted: true, product_name: p.name, agreed_price: offer, message: 'Offer accepted.' }
    }
    // Counter: midpoint-ish but never below floor, never reveal floor.
    const counter = Math.min(price, Math.max(floor, roundNaira(Math.max(offer + (price - offer) * 0.4, floor))))
    const safeCounter = counter <= offer ? Math.min(price, counter + 500) : counter
    return { accepted: false, product_name: p.name, counter_price: safeCounter, message: 'Offer not accepted.' }
  },
})

import type { ChatCompletionTool } from 'openai/resources/chat/completions'
import { z } from 'zod'
import { getProduct, searchProducts, type Product } from '../data/products.js'
import { placeOrder } from '../lib/placeOrder.js'

// businessId is set when the chat belongs to a real shop. Without it the assistant uses the
// built-in sample products and cannot take orders.
export type AgentContext = { businessId?: string }

const baseTools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'search_products',
      description: 'Search the shop catalogue by name or category. Returns matching products with price and stock.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string', description: 'What the customer is looking for, e.g. "ankara gown"' } },
        required: ['query'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_stock',
      description: 'Get the current price and stock count for one product by its id.',
      parameters: {
        type: 'object',
        properties: { product_id: { type: 'string', description: 'The id returned by search_products' } },
        required: ['product_id'],
        additionalProperties: false,
      },
    },
  },
]

const orderTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'create_order',
    description:
      'Place an order AFTER the customer has confirmed. Prices and totals are set by the system, not by you. Returns the invoice number and link to give to the customer.',
    parameters: {
      type: 'object',
      properties: {
        customer_name: { type: 'string' },
        customer_phone: { type: 'string' },
        delivery_area: { type: 'string' },
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              product_id: { type: 'string', description: 'The id returned by search_products' },
              quantity: { type: 'integer', minimum: 1 },
            },
            required: ['product_id', 'quantity'],
            additionalProperties: false,
          },
        },
      },
      required: ['customer_name', 'customer_phone', 'delivery_area', 'items'],
      additionalProperties: false,
    },
  },
}

export const toolsFor = (ctx: AgentContext): ChatCompletionTool[] => (ctx.businessId ? [...baseTools, orderTool] : baseTools)

// floor_price is deliberately left out so the model can never repeat it to a customer.
const toPublic = (item: Product) => ({
  id: item.id,
  name: item.name,
  niche: item.niche,
  price: item.price,
  in_stock: item.stock > 0,
  stock: item.stock,
})

const searchArgs = z.object({ query: z.string().min(1) })
const stockArgs = z.object({ product_id: z.string().min(1) })
const orderArgs = z.object({
  customer_name: z.string().trim().min(1).max(100),
  customer_phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, 'invalid phone number'),
  delivery_area: z.string().trim().min(1).max(120),
  items: z.array(z.object({ product_id: z.string().min(1), quantity: z.number().int().min(1).max(100) })).min(1).max(20),
})

// Runs one tool. Errors are returned as data so the model can recover instead of crashing the chat.
export async function runTool(name: string, rawArgs: string, ctx: AgentContext = {}): Promise<unknown> {
  let args: unknown
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {}
  } catch {
    return { error: 'Arguments were not valid JSON.' }
  }

  switch (name) {
    case 'search_products': {
      const parsed = searchArgs.safeParse(args)
      if (!parsed.success) return { error: 'search_products needs a non-empty "query" string.' }
      const found = await searchProducts(parsed.data.query, ctx.businessId)
      return { products: found.map(toPublic) }
    }
    case 'check_stock': {
      const parsed = stockArgs.safeParse(args)
      if (!parsed.success) return { error: 'check_stock needs a "product_id" string.' }
      const item = await getProduct(parsed.data.product_id, ctx.businessId)
      return item ? toPublic(item) : { error: `No product with id "${parsed.data.product_id}".` }
    }
    case 'create_order': {
      if (!ctx.businessId) return { error: 'Orders are not available in this chat.' }
      const parsed = orderArgs.safeParse(args)
      if (!parsed.success) {
        return { error: `Missing or invalid order details: ${parsed.error.issues.map((i) => i.path.join('.') || i.message).join(', ')}. Ask the customer.` }
      }
      const d = parsed.data
      return placeOrder({
        businessId: ctx.businessId,
        customerName: d.customer_name,
        customerPhone: d.customer_phone,
        deliveryArea: d.delivery_area,
        items: d.items,
      })
    }
    default:
      return { error: `Unknown tool "${name}".` }
  }
}

import { env } from '../env.js'
import { admin } from '../agent/supabase.js'

export type PlaceOrderInput = {
  businessId: string
  customerName: string
  customerPhone: string
  deliveryArea: string
  items: { product_id: string; quantity: number }[]
}

export type PlaceOrderResult =
  | { ok: true; invoice_number: string; invoice_url: string; subtotal: number; delivery_fee: number; total: number; items: unknown }
  | { ok: false; error: string }

// Turns a database error from place_order() into a sentence the assistant can pass on.
function explain(message: string): string {
  if (message.includes('ORDER_LOW_STOCK')) {
    const [, name, left] = message.match(/ORDER_LOW_STOCK:([^:]*):(\d+)/) ?? []
    return `Not enough stock for "${name ?? 'that item'}". Only ${left ?? '0'} left.`
  }
  if (message.includes('ORDER_NO_PRODUCT')) return 'One of the products was not found in this shop.'
  if (message.includes('ORDER_BAD_QTY')) return 'Quantities must be whole numbers from 1 to 100.'
  if (message.includes('ORDER_EMPTY')) return 'The order has no items.'
  return 'The order could not be saved. Please try again.'
}

// The database function does the work in one transaction: it checks stock, takes every price from
// the products table, reduces stock and creates the order together with its invoice number and link.
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const { data, error } = await admin.rpc('place_order', {
    p_business_id: input.businessId,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_delivery_area: input.deliveryArea,
    p_items: input.items,
  })
  if (error || !data) return { ok: false, error: explain(error?.message ?? '') }

  const order = data as { invoice_number: string; share_token: string; subtotal: number; delivery_fee: number; total: number; items: unknown }
  return {
    ok: true,
    invoice_number: order.invoice_number,
    invoice_url: `${env.FRONTEND_URL.replace(/\/$/, '')}/invoice/${order.share_token}`,
    subtotal: order.subtotal,
    delivery_fee: order.delivery_fee,
    total: order.total,
    items: order.items,
  }
}

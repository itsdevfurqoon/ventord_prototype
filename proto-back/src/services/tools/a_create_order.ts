import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { getDeliveryOptions } from '../providers/index.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({
  items: z.array(z.object({
    product_id: z.string().uuid(),
    quantity: z.number().int().min(1).max(5),
  })).min(1).max(10),
  delivery_area: z.string().trim().min(1).max(120),
  customer_name: z.string().trim().min(1).max(100).optional(),
  customer_phone: z.string().trim().max(30).optional(),
  delivery_note: z.string().trim().max(300).optional(),
})

export function naira(n: number) { return `₦${Math.round(n).toLocaleString('en-NG')}` }

registerTool({
  name: 'create_order',
  description: 'Create an order after customer confirms. Validates stock and computes totals in code. Stock is NOT reduced. Status awaiting_payment.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: {
      items: { type: 'array', items: { type: 'object', properties: { product_id: { type: 'string' }, quantity: { type: 'integer', minimum: 1, maximum: 5 } }, required: ['product_id','quantity'], additionalProperties: false }, minItems: 1, maxItems: 10 },
      delivery_area: { type: 'string' },
      customer_name: { type: 'string' },
      customer_phone: { type: 'string' },
      delivery_note: { type: 'string' },
    },
    required: ['items', 'delivery_area'],
    additionalProperties: false,
  },
  async execute(raw, ctx: any) {
    const input = argsSchema.parse(raw)
    const conversationId = String(ctx?.conversationId || '')
    if (!conversationId) return { error: 'Missing conversation context.' }

    // fetch products
    const ids = [...new Set(input.items.map(i => i.product_id))]
    const { data: products, error } = await admin
      .from('products')
      .select('id,name,price,stock,active')
      .in('id', ids)
    if (error) return { error: 'Could not validate products.' }
    const map = new Map((products ?? []).map((p: any) => [p.id, p]))

    const lines: any[] = []
    let subtotal = 0
    for (const item of input.items) {
      const p: any = map.get(item.product_id)
      if (!p || p.active === false) return { error: `Product unavailable.` }
      const stock = Number(p.stock ?? 0)
      if (stock < item.quantity) return { error: `Not enough stock for ${p.name}. Only ${stock} left.` }
      const unit = Number(p.price ?? 0)
      const lineTotal = unit * item.quantity
      subtotal += lineTotal
      lines.push({ product_id: p.id, name: p.name, unit_price: unit, quantity: item.quantity, line_total: lineTotal })
    }

    const options = await getDeliveryOptions(input.delivery_area)
    const match = options.find(o => o.label.toLowerCase() === input.delivery_area.toLowerCase()) || options[0]
    if (!match) {
      const rules = ctx?.rules || {}
      const handoffOnMissing = !!ctx?.settings?.handoff_on_missing_area
      return { error: 'Delivery area not found.', handoff_recommended: handoffOnMissing, reason: 'missing_delivery_area' }
    }

    const deliveryFee = Number(match.fee ?? 0)
    const total = subtotal + deliveryFee

    // handoff amount rule
    const handoffAmount = Number(ctx?.rules?.handoff_amount ?? 0)
    if (handoffAmount > 0 && total > handoffAmount) {
      return { error: 'Order total requires seller confirmation.', handoff_recommended: true, reason: 'order_above_handoff_amount', total }
    }

    // ensure conversation exists & get customer details
    const { data: conv } = await admin.from('conversations').select('id,customer_name,customer_phone').eq('id', conversationId).maybeSingle()
    if (!conv) return { error: 'Conversation not found.' }

    const customerName = input.customer_name || (conv as any).customer_name || null
    const customerPhone = input.customer_phone || (conv as any).customer_phone || null
    const trackingToken = `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`

    const { data: order, error: insErr } = await admin.from('orders').insert({
      conversation_id: conversationId,
      items: lines,
      subtotal,
      delivery_area: match.label,
      delivery_fee: deliveryFee,
      total,
      status: 'awaiting_payment',
      payment_status: 'unpaid',
      delivery_status: 'pending',
      customer_name: customerName,
      customer_phone: customerPhone,
      delivery_address: { area: match.label },
      delivery_method: 'area',
      delivery_note: input.delivery_note || null,
      tracking_token: trackingToken,
    }).select('id,total,subtotal,delivery_fee,delivery_area,status,payment_status').single()

    if (insErr || !order) return { error: `Could not create order: ${insErr?.message ?? 'unknown'}` }

    await admin.from('conversations').update({ status: 'awaiting_payment', updated_at: new Date().toISOString() }).eq('id', conversationId)

    return {
      ok: true,
      order_id: (order as any).id,
      subtotal,
      delivery_fee: deliveryFee,
      total,
      delivery_area: match.label,
      payment_status: 'unpaid',
      status: 'awaiting_payment',
      message: `Order created. Total ${naira(total)}.`,
    }
  },
})

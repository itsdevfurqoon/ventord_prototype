import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ order_id: z.string().uuid() })

registerTool({
  name: 'get_order_status',
  description: 'Get status for an order in this conversation.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { order_id: { type: 'string' } },
    required: ['order_id'],
    additionalProperties: false,
  },
  async execute(raw, ctx: any) {
    const { order_id } = argsSchema.parse(raw)
    const conversationId = String(ctx?.conversationId || '')
    const { data: order, error } = await admin
      .from('orders')
      .select('id,conversation_id,status,payment_status,delivery_status,delivery_note,total,delivery_area,created_at')
      .eq('id', order_id)
      .maybeSingle()
    if (error) return { error: 'Could not load order.' }
    if (!order || (order as any).conversation_id !== conversationId) return { error: 'Order not found.' }
    const o = order as any
    return {
      id: o.id,
      status: o.status,
      payment_status: o.payment_status,
      delivery_status: o.delivery_status,
      delivery_note: o.delivery_note,
      total: Number(o.total),
      delivery_area: o.delivery_area,
      created_at: o.created_at,
    }
  },
})

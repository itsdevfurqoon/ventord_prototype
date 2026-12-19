import { z } from 'zod'
import { admin } from '../../agent/supabase.js'
import { getPaymentInstructions } from '../providers/index.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ order_id: z.string().uuid() })

registerTool({
  name: 'request_payment',
  description: 'Get payment instructions for an order in this conversation.',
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
      .select('id,conversation_id,total,payment_status,status,customer_name')
      .eq('id', order_id)
      .maybeSingle()
    if (error) return { error: 'Could not load order.' }
    if (!order || (order as any).conversation_id !== conversationId) return { error: 'Order not found.' }
    const o = order as any
    const instructions = await getPaymentInstructions({ id: o.id, total: Number(o.total), customer_name: o.customer_name ?? undefined })
    await admin.from('orders').update({ status: 'awaiting_payment' }).eq('id', o.id).eq('conversation_id', conversationId)
    return {
      ok: true,
      order_id: o.id,
      total: Number(o.total),
      payment_status: o.payment_status,
      instructions,
      message: instructions.mode === 'monnify' && instructions.provider === 'monnify'
        ? `Pay NGN ${Math.round(Number(o.total)).toLocaleString('en-NG')} to ${instructions.bank_name} ${instructions.account_number} (${instructions.account_name}). Reference: ${instructions.payment_reference}. ${instructions.note}`
        : 'Share bank transfer instructions with the customer and ask them to confirm after payment.',
    }
  },
})

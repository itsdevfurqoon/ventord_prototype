import { z } from 'zod'
import { registerTool } from './registry.js'

const argsSchema = z.object({
  text: z.string().trim().min(1).max(300),
  buttons: z.array(z.object({ id: z.string().trim().min(1).max(40), label: z.string().trim().min(1).max(40) })).min(1).max(5),
})

registerTool({
  name: 'send_buttons',
  description: 'Send reply with quick-reply buttons. Use for first contact or returning customer options.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string' },
      buttons: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' } }, required: ['id','label'], additionalProperties: false } },
    },
    required: ['text','buttons'],
    additionalProperties: false,
  },
  async execute(raw) {
    const input = argsSchema.parse(raw)
    return { ok: true, ...input }
  },
})

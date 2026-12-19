import { z } from 'zod'
import { registerTool } from './registry.js'

const argsSchema = z.object({ reason: z.string().trim().min(1).max(200) })

registerTool({
  name: 'handoff_to_seller',
  description: 'Hand the conversation to the seller when human help is needed or rules require it.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { reason: { type: 'string' } },
    required: ['reason'],
    additionalProperties: false,
  },
  async execute(raw, ctx: any) {
    const { reason } = argsSchema.parse(raw)
    const rules = ctx?.rules || {}
    // Honor switches: if handoff is disabled entirely? no explicit "enabled" flag, but rules exist; we respect handoff_on_missing_area at call sites.
    // Always allow explicit handoff_to_seller tool call (agent decides based on rules); this is the mechanism.
    return { ok: true, reason, reply: 'I\'ll connect you with the seller now. They will reply here shortly.' }
  },
})

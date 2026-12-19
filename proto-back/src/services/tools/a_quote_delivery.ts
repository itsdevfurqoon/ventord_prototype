import { z } from 'zod'
import { getDeliveryOptions } from '../providers/index.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ area: z.string().trim().min(1).max(120) })

registerTool({
  name: 'quote_delivery',
  description: 'Get delivery options/fee for an area from delivery_areas.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { area: { type: 'string' } },
    required: ['area'],
    additionalProperties: false,
  },
  async execute(raw) {
    const { area } = argsSchema.parse(raw)
    const options = await getDeliveryOptions(area)
    if (!options.length) return { found: false, area, message: 'No delivery option found for that area.' }
    return {
      found: true,
      area,
      options: options.map(o => ({ id: o.id, label: o.label, fee: o.fee, eta: o.eta })),
    }
  },
})

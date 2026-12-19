import { z } from 'zod'
import { createCatalogLink } from '../catalogLink.js'
import { registerTool } from './registry.js'

const argsSchema = z.object({ query: z.string().trim().min(1).max(120) })

registerTool({
  name: 'send_catalog_link',
  description: 'Create a catalog link for a product query and return a shareable URL payload.',
  lane: 'a',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string' } },
    required: ['query'],
    additionalProperties: false,
  },
  async execute(raw, ctx: any) {
    const { query } = argsSchema.parse(raw)
    const conversationId = String(ctx?.conversationId || '')
    if (!conversationId) return { error: 'Missing conversation context.' }
    try {
      const link = await createCatalogLink(conversationId, query)
      const base = (process.env.STORE_BASE_URL || process.env.FRONTEND_URL || '').replace(/\/$/, '')
      const url = base ? `${base}/catalog/${link.token}` : `/catalog/${link.token}`
      return { ok: true, url, label: 'View products', text: `Here are options for "${query}".` }
    } catch (e: any) {
      // Stub may not be ready (Lane B owns implementation). Return a safe fallback.
      return { ok: false, error: 'Catalog link is not available right now.' }
    }
  },
})

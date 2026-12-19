import { Router } from 'express'
import { z } from 'zod'
import { runAgent } from '../agent/agent.js'
import { getBusinessId } from '../lib/business.js'
import { HttpError, parse } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'

export const chatRouter: Router = Router()

const body = z.object({
  conversationId: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1, 'Type a message.').max(1000, 'Message is too long.'),
})

// If the request carries a valid login token, the chat runs against THAT user's shop: real
// products, and orders can be placed. Without a token it uses the sample products and cannot
// take orders. (A public customer chat for each shop comes later.)
async function shopFor(authorization: string | undefined) {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : ''
  if (!token) return null
  const { data } = await admin.auth.getUser(token)
  if (!data.user) throw new HttpError(401, 'Your session has expired. Please log in again.', 'unauthorized')
  return { userId: data.user.id, businessId: await getBusinessId(data.user.id) }
}

chatRouter.post('/', async (req, res) => {
  const { conversationId, message } = parse(body, req.body)
  const shop = await shopFor(req.header('authorization'))
  try {
    // Namespaced by user so one account can never read another's conversation.
    const key = shop ? `${shop.userId}:${conversationId}` : `anon:${conversationId}`
    res.json(await runAgent(key, message, shop ? { businessId: shop.businessId } : {}))
  } catch (err) {
    console.error('Agent error:', err instanceof Error ? err.message : err)
    throw new HttpError(502, 'The assistant is unavailable right now. Please try again.')
  }
})

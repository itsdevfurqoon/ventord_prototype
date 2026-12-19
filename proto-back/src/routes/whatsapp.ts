import { Router } from 'express'
import { runAgent } from '../agent/agent.js'
import { env } from '../env.js'
import { parseInboundMessages, resolveBusinessId, sendWhatsAppText, verifyWebhookSignature } from '../lib/whatsapp.js'

export const whatsappRouter: Router = Router()

// Simple in-memory dedupe for webhook retries. Lost on restart (fine for dev).
const seenMessageIds = new Set<string>()
function remember(id: string): boolean {
  if (seenMessageIds.has(id)) return false
  seenMessageIds.add(id)
  if (seenMessageIds.size > 5000) {
    const first = seenMessageIds.values().next().value
    if (first) seenMessageIds.delete(first)
  }
  return true
}

// Meta webhook verification (GET). Set the same verify token in Meta's webhook config.
whatsappRouter.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (mode === 'subscribe' && typeof token === 'string' && token === env.WHATSAPP_VERIFY_TOKEN && env.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(typeof challenge === 'string' ? challenge : '')
    return
  }

  res.status(403).send('Forbidden')
})

// Incoming WhatsApp messages (POST).
// NOTE: this route must receive the raw body for signature verification. index.ts mounts it with express.raw.
whatsappRouter.post('/webhook', async (req, res) => {
  const rawBody = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : undefined
  const signature = req.header('x-hub-signature-256')

  if (!verifyWebhookSignature(rawBody, signature)) {
    res.status(401).send('Invalid signature')
    return
  }

  let payload: unknown
  try {
    payload = rawBody ? JSON.parse(rawBody) : {}
  } catch {
    res.status(400).send('Invalid JSON')
    return
  }

  // Acknowledge immediately so Meta doesn't retry. Process messages async.
  res.sendStatus(200)

  const messages = parseInboundMessages(payload)
  for (const msg of messages) {
    if (!remember(msg.messageId)) continue
    if (!msg.text) {
      // Non-text (image/audio/etc.) not handled yet.
      try {
        await sendWhatsAppText(msg.from, 'Please send a text message so I can help you.')
      } catch (err) {
        console.error('WhatsApp send error (non-text):', err instanceof Error ? err.message : err)
      }
      continue
    }

    try {
      const businessId = await resolveBusinessId(msg.phoneNumberId)
      const conversationId = `whatsapp:${businessId}:${msg.from}`
      const { reply } = await runAgent(conversationId, msg.text, { businessId })
      await sendWhatsAppText(msg.from, reply)
    } catch (err) {
      console.error('WhatsApp handler error:', err instanceof Error ? err.message : err)
      try {
        await sendWhatsAppText(msg.from, 'Sorry, something went wrong. Please try again in a moment.')
      } catch (sendErr) {
        console.error('WhatsApp send error (fallback):', sendErr instanceof Error ? sendErr.message : sendErr)
      }
    }
  }
})

import crypto from 'node:crypto'
import { env } from '../env.js'
import { admin } from '../agent/supabase.js'

export type WhatsAppInbound = {
  messageId: string
  from: string
  text: string
  phoneNumberId: string
  displayPhone: string | null
  profileName: string | null
}

type WebhookBody = {
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { phone_number_id?: string; display_phone_number?: string }
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>
        messages?: Array<{
          id?: string
          from?: string
          type?: string
          text?: { body?: string }
        }>
        statuses?: unknown[]
      }
    }>
  }>
}

function ensureConfigured() {
  const missing: string[] = []
  if (!env.WHATSAPP_TOKEN) missing.push('WHATSAPP_TOKEN')
  if (!env.WHATSAPP_PHONE_NUMBER_ID) missing.push('WHATSAPP_PHONE_NUMBER_ID')
  if (missing.length) {
    throw new Error(`WhatsApp is not configured: missing ${missing.join(', ')}`)
  }
}

export function verifyWebhookSignature(rawBody: string | undefined, header: string | undefined): boolean {
  if (!env.WHATSAPP_APP_SECRET) {
    // If no app secret is set, skip signature verification (useful for first-time setup).
    return true
  }
  if (!rawBody || !header || !header.startsWith('sha256=')) return false
  const expected = crypto.createHmac('sha256', env.WHATSAPP_APP_SECRET).update(rawBody).digest('hex')
  const received = header.slice('sha256='.length)
  if (expected.length !== received.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received, 'hex'))
}

export function parseInboundMessages(body: unknown): WhatsAppInbound[] {
  const data = body as WebhookBody
  const out: WhatsAppInbound[] = []
  for (const entry of data.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value
      const phoneNumberId = value?.metadata?.phone_number_id ?? ''
      const displayPhone = value?.metadata?.display_phone_number ?? null
      const nameByWaId = new Map<string, string | null>()
      for (const contact of value?.contacts ?? []) {
        if (contact.wa_id) nameByWaId.set(contact.wa_id, contact.profile?.name ?? null)
      }
      for (const msg of value?.messages ?? []) {
        if (!msg.id || !msg.from) continue
        const text = msg.type === 'text' ? (msg.text?.body ?? '').trim() : ''
        out.push({
          messageId: msg.id,
          from: msg.from,
          text,
          phoneNumberId,
          displayPhone,
          profileName: nameByWaId.get(msg.from) ?? null,
        })
      }
    }
  }
  return out
}

// Resolve which business this WhatsApp number belongs to.
// Priority: explicit WHATSAPP_BUSINESS_ID env -> single business in DB.
export async function resolveBusinessId(incomingPhoneNumberId: string): Promise<string> {
  if (env.WHATSAPP_BUSINESS_ID) return env.WHATSAPP_BUSINESS_ID

  // If the configured sending number doesn't match the webhook's number, still allow
  // (useful when env not set yet) but prefer a clear config.
  void incomingPhoneNumberId

  const { data, error } = await admin.from('businesses').select('id').limit(2)
  if (error) throw new Error(`Could not resolve business for WhatsApp message: ${error.message}`)
  if (!data || data.length === 0) throw new Error('No business found. Complete business setup first.')
  const first = data[0]
  if (data.length === 1 && first) return first.id as string

  throw new Error(
    'Multiple businesses exist. Set WHATSAPP_BUSINESS_ID in .env to the business that should receive WhatsApp messages.',
  )
}

export async function sendWhatsAppText(to: string, body: string): Promise<void> {
  ensureConfigured()
  const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`WhatsApp send failed (${res.status}): ${detail.slice(0, 500)}`)
  }
}

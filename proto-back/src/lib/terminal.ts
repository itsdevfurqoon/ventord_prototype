import { env } from '../env.js'

export type TerminalQuote = {
  id: string | null
  rate_id: string | null
  carrier_name: string
  carrier_logo: string | null
  amount: number
  currency: string
  delivery_time: string | null
  pickup_time: string | null
  carrier_slug: string | null
}

type Address = { name?: string; phone?: string; email?: string; line1?: string; city?: string; state?: string; country?: string; zip?: string }

function asStr(v: unknown) { return typeof v === 'string' ? v : '' }

export async function getTerminalQuotes(input: {
  pickup: Address
  delivery: Address
  parcel: { weightKg: number; lengthCm: number; widthCm: number; heightCm: number; value?: number; description?: string }
}): Promise<{ ok: true; quotes: TerminalQuote[] } | { ok: false; error: string }> {
  const base = (env.TERMINAL_AFRICA_URL || '').replace(/\/$/, '')
  const key = env.TERMINAL_AFRICA_SECRET_KEY
  if (!base || !key) return { ok: false, error: 'Terminal Africa is not configured.' }

  const pickup = {
    first_name: input.pickup.name || 'Sender',
    last_name: 'Shop',
    email: input.pickup.email || 'sender@example.com',
    phone: input.pickup.phone || '+2348000000000',
    line1: input.pickup.line1 || 'Pickup address',
    city: input.pickup.city || '',
    state: input.pickup.state || '',
    country: input.pickup.country || 'NG',
    zip: input.pickup.zip || '',
  }
  const delivery = {
    first_name: input.delivery.name || 'Customer',
    last_name: ' ',
    email: input.delivery.email || 'customer@example.com',
    phone: input.delivery.phone || '+2348000000000',
    line1: input.delivery.line1 || input.delivery.city || 'Delivery address',
    city: input.delivery.city || '',
    state: input.delivery.state || '',
    country: input.delivery.country || 'NG',
    zip: input.delivery.zip || '',
  }

  if (!pickup.city || !pickup.state || !delivery.city || !delivery.state) {
    return { ok: false, error: 'Pickup and delivery city/state are required to fetch courier rates.' }
  }

  const weight = Math.max(0.1, Number(input.parcel.weightKg) || 1)
  const payload = {
    pickup_address: pickup,
    delivery_address: delivery,
    parcel: {
      description: input.parcel.description || 'Order parcel',
      weight_unit: 'kg',
      items: [
        {
          name: input.parcel.description || 'Order item',
          description: input.parcel.description || 'Order item',
          quantity: 1,
          value: Math.max(500, Math.round(Number(input.parcel.value) || 5000)),
          currency: 'NGN',
          weight,
        },
      ],
      // packaging omitted (quotes endpoint rejected inline packaging object in test)
    },
    currency: 'NGN',
  }

  try {
    const res = await fetch(`${base}/v1/rates/shipment/quotes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    const text = await res.text()
    let json: any = null
    try { json = JSON.parse(text) } catch { /* ignore */ }
    if (!res.ok || json?.status === false) {
      const msg = asStr(json?.message) || `Terminal rates request failed (${res.status}).`
      return { ok: false, error: msg }
    }
    const arr = Array.isArray(json?.data) ? json.data : []
    const quotes: TerminalQuote[] = arr.map((r: any) => ({
      id: asStr(r?.id) || null,
      rate_id: asStr(r?.rate_id) || null,
      carrier_name: asStr(r?.carrier_name) || asStr(r?.carrier_slug) || 'Courier',
      carrier_logo: asStr(r?.carrier_logo) || null,
      amount: Number(r?.amount ?? 0),
      currency: asStr(r?.currency) || 'NGN',
      delivery_time: asStr(r?.delivery_time) || asStr(r?.delivery_timeline) || null,
      pickup_time: asStr(r?.pickup_time) || asStr(r?.pickup_timeline) || null,
      carrier_slug: asStr(r?.carrier_slug) || null,
    }))
      .filter((q: TerminalQuote) => Number.isFinite(q.amount) && q.amount >= 0)
      .sort((a: TerminalQuote, b: TerminalQuote) => a.amount - b.amount)

    return { ok: true, quotes }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Terminal request failed.' }
  }
}

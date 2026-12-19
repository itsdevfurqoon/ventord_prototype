import { api } from './api'

export type ShippingQuote = {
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

export const shippingApi = {
  getRates: (body: { order_id: string; delivery_city?: string; delivery_state?: string; delivery_line1?: string; delivery_zip?: string; delivery_country?: string }) =>
    api<{ quotes: ShippingQuote[]; cheapest3: ShippingQuote[] }>('/shipping/rates', { method: 'POST', body }),
}

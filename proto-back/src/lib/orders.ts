import { HttpError } from './errors.js'

export const ORDER_COLUMNS =
  'id, invoice_number, share_token, customer_name, customer_phone, delivery_area, delivery_fee, subtotal, total, payment_status, delivery_status, created_at, items'

export type OrderItem = { name: string; unit_price: number; quantity: number; line_total: number }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

// Orders saved in older shapes may have missing or odd fields; always return a clean list.
export function normalizeItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry): OrderItem[] => {
    if (!entry || typeof entry !== 'object') return []
    const o = entry as Record<string, unknown>
    const quantity = num(o.quantity) || 1
    const unit_price = num(o.unit_price ?? o.price)
    return [
      {
        name: typeof o.name === 'string' && o.name ? o.name : 'Item',
        unit_price,
        quantity,
        line_total: num(o.line_total) || unit_price * quantity,
      },
    ]
  })
}

export function toOrder<T extends { items: unknown }>(row: T): Omit<T, 'items'> & { items: OrderItem[] } {
  return { ...row, items: normalizeItems(row.items) }
}

const EDITABLE = ['payment_status', 'delivery_status']

// Orders are locked after creation. Rejects any field except the two statuses, so a
// request that tries to change a price, item or customer fails loudly instead of being ignored.
export function assertOnlyStatusFields(body: unknown): void {
  const keys = body && typeof body === 'object' ? Object.keys(body) : []
  if (keys.some((k) => !EDITABLE.includes(k))) {
    throw new HttpError(400, 'Orders cannot be edited. Only payment and delivery status can change.', 'order_locked')
  }
}

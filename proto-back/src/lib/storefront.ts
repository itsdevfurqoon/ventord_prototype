import { admin } from '../agent/supabase.js'
import { HttpError } from './errors.js'

export type DeliveryOption = { id: string; label: string; fee: number; eta?: string }
export type PaymentInstructions = { bank_name?: string; account_name?: string; account_number?: string; note?: string }

export type PublicBusiness = {
  id: string
  name: string
  phone: string | null
  address: string | null
  logo_url: string | null
  assistant_name: string | null
  store_slug: string | null
  store_link_enabled: boolean
  delivery_options: DeliveryOption[]
  payment_instructions: PaymentInstructions
}

export type PublicProduct = {
  id: string
  name: string
  niche: string
  price: number
  stock_status: 'in_stock' | 'low_stock' | 'sold_out'
  image_url: string | null
}

const DELIVERY_OPTION = (v: unknown): DeliveryOption | null => {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const label = typeof o.label === 'string' ? o.label.trim() : ''
  const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim() : label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const fee = typeof o.fee === 'number' && Number.isFinite(o.fee) && o.fee >= 0 ? Math.round(o.fee) : NaN
  if (!label || !Number.isFinite(fee)) return null
  const eta = typeof o.eta === 'string' && o.eta.trim() ? o.eta.trim() : undefined
  return { id, label, fee, ...(eta ? { eta } : {}) }
}

export function normalizeDeliveryOptions(raw: unknown): DeliveryOption[] {
  if (!Array.isArray(raw)) return []
  const out: DeliveryOption[] = []
  for (const item of raw) {
    const d = DELIVERY_OPTION(item)
    if (d) out.push(d)
  }
  return out
}

export function normalizePaymentInstructions(raw: unknown): PaymentInstructions {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  const pick = (k: string) => (typeof o[k] === 'string' && o[k].trim() ? o[k].trim() : undefined)
  const bank_name = pick('bank_name')
  const account_name = pick('account_name')
  const account_number = pick('account_number')
  const note = pick('note')
  return { ...(bank_name ? { bank_name } : {}), ...(account_name ? { account_name } : {}), ...(account_number ? { account_number } : {}), ...(note ? { note } : {}) }
}

function toPublicBusiness(row: Record<string, unknown>): PublicBusiness {
  return {
    id: String(row.id),
    name: typeof row.name === 'string' ? row.name : 'Shop',
    phone: typeof row.phone === 'string' ? row.phone : null,
    address: typeof row.address === 'string' ? row.address : null,
    logo_url: typeof row.logo_url === 'string' ? row.logo_url : null,
    assistant_name: typeof row.assistant_name === 'string' ? row.assistant_name : null,
    store_slug: typeof row.store_slug === 'string' ? row.store_slug : null,
    store_link_enabled: row.store_link_enabled !== false,
    delivery_options: normalizeDeliveryOptions(row.delivery_options),
    payment_instructions: normalizePaymentInstructions(row.payment_instructions),
  }
}

export const PUBLIC_BUSINESS_COLUMNS =
  'id, name, phone, address, logo_url, assistant_name, store_slug, store_link_enabled, delivery_options, payment_instructions'

export const PUBLIC_PRODUCT_COLUMNS = 'id, name, niche, price, stock, image_url'

// Never expose floor_price/cost or exact stock counts.
export function toPublicProduct(row: Record<string, unknown>): PublicProduct {
  const stock = typeof row.stock === 'number' && Number.isFinite(row.stock) ? row.stock : 0
  const s = Math.max(0, Math.round(stock))
  return {
    id: String(row.id),
    name: typeof row.name === 'string' ? row.name : 'Item',
    niche: typeof row.niche === 'string' && row.niche ? row.niche : 'other',
    price: typeof row.price === 'number' && Number.isFinite(row.price) ? row.price : 0,
    stock_status: s <= 0 ? 'sold_out' : s <= 5 ? 'low_stock' : 'in_stock',
    image_url: typeof row.image_url === 'string' ? row.image_url : null,
  }
}

export async function getPublicBusinessBySlug(slug: string): Promise<PublicBusiness | null> {
  const { data, error } = await admin
    .from('businesses')
    .select(PUBLIC_BUSINESS_COLUMNS)
    .eq('store_slug', slug)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this shop.')
  return data ? toPublicBusiness(data as Record<string, unknown>) : null
}

export async function getPublicBusinessById(id: string): Promise<PublicBusiness | null> {
  const { data, error } = await admin
    .from('businesses')
    .select(PUBLIC_BUSINESS_COLUMNS)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this shop.')
  return data ? toPublicBusiness(data as Record<string, unknown>) : null
}

export function getDeliveryOptions(business: PublicBusiness): DeliveryOption[] {
  return business.delivery_options
}

export function getPaymentInstructions(business: PublicBusiness): PaymentInstructions {
  return business.payment_instructions
}

const BASE_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')

const TOKEN_KEY = 'ventord_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  if (!BASE_URL) {
    throw new ApiError('VITE_API_URL is not set. Add it to proto-front/.env and restart pnpm dev.', 0)
  }
  const token = tokenStore.get()
  const isForm = options.body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers: {
        // For FormData the browser sets the multipart boundary itself.
        ...(options.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isForm ? (options.body as FormData) : options.body ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error ?? 'Something went wrong. Please try again.',
      res.status,
      (data as { code?: string }).code,
    )
  }
  return data as T
}

// `onboarded` is false until the user has finished the business setup wizard.
export type User = { id: string; email: string; name?: string; onboarded?: boolean }

export type Niche = 'fashion' | 'beauty' | 'other'

export type Product = {
  id: string
  name: string
  niche: Niche
  description: string | null
  price: number
  floor_price: number
  stock: number
  image_url: string | null
  active: boolean
  created_at: string | null
  updated_at: string | null
}
export type ProductInput = Pick<Product, 'name' | 'niche' | 'description' | 'price' | 'floor_price' | 'stock' | 'active'> & { image_url?: string | null }

export const productsApi = {
  list: () => api<{ products: Product[] }>('/products'),
  create: (body: FormData) => api<{ product: Product }>('/products', { method: 'POST', body }),
  update: (id: string, body: FormData) => api<{ product: Product }>(`/products/${id}`, { method: 'PUT', body }),
  remove: (id: string) => api<{ message: string }>(`/products/${id}`, { method: 'DELETE' }),
}

export type Metrics = {
  products: { total: number; outOfStock: number; lowStock: number; inventoryValue: number }
  lowStockItems: { id: string; name: string; stock: number }[]
  conversations: { total: number; last7: number; needsHuman: number }
  orders: { total: number; pending: number; unpaid: number; revenue: number; last7Count: number; last7Revenue: number }
  series: { date: string; orders: number; revenue: number }[]
  recentOrders: {
    id: string
    total: number
    payment_status: PaymentStatus
    delivery_status: DeliveryStatus
    delivery_area: string | null
    customer_name: string | null
    created_at: string
    itemCount: number
  }[]
}

export type PaymentStatus = 'unpaid' | 'paid'
export type DeliveryStatus = 'pending' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'to_dispatch' | 'on_the_way' | 'failed'
export type OrderItem = { name: string; unit_price: number; quantity: number; line_total: number }

export type Order = {
  id: string
  conversation_id?: string | null
  invoice_number: string
  share_token?: string
  customer_name: string | null
  customer_phone: string | null
  delivery_area: string | null
  delivery_address?: Record<string, unknown> | null
  delivery_fee: number
  subtotal: number
  total: number
  payment_status: PaymentStatus
  payment_claimed_at?: string | null
  payment_reference?: string | null
  delivery_status: DeliveryStatus
  delivery_note?: string | null
  courier_name?: string | null
  tracking_token?: string | null
  created_at: string
  updated_at?: string | null
  items: OrderItem[]
}

// Orders are locked after creation: only these two fields can ever be changed.
export type OrderStatusChange = { payment_status?: PaymentStatus; delivery_status?: DeliveryStatus }

export const ordersApi = {
  list: () => api<{ orders: Order[] }>('/orders'),
  updateStatus: (id: string, body: OrderStatusChange) =>
    api<{ order: Order }>(`/orders/${id}/status`, { method: 'PUT', body }),
}

export type Invoice = {
  invoice_number: string
  created_at: string
  customer_name: string | null
  customer_phone: string | null
  delivery_area: string | null
  items: OrderItem[]
  subtotal: number
  delivery_fee: number
  total: number
  payment_status: PaymentStatus
  delivery_status: DeliveryStatus
  business: { name: string; phone: string | null; address: string | null; logo_url: string | null }
}

// Public: works without logging in.
export const invoicesApi = {
  get: (token: string) => api<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(token)}`),
}

export const dashboardApi = {
  metrics: () => api<Metrics>('/dashboard/metrics'),
}

export const businessApi = {
  // multipart: `data` (JSON string), optional `logo` and `assistantImage` files
  saveSetup: (form: FormData) => api<{ message: string }>('/business/setup', { method: 'PUT', body: form }),
}

export const authApi = {
  signup: (body: { name: string; email: string; password: string }) =>
    api<{ message: string }>('/auth/signup', { body }),
  login: (body: { email: string; password: string }) =>
    api<{ token: string; user: User }>('/auth/login', { body }),
  resend: (email: string) =>
    api<{ message: string }>('/auth/resend-confirmation', { body: { email } }),
  me: () => api<{ user: User }>('/auth/me'),
}

// ----- Lane B: public storefront -----
export type StoreDeliveryOption = { id: string; label: string; fee: number; eta?: string }
export type StorePaymentInstructions = { bank_name?: string; account_name?: string; account_number?: string; note?: string }
export type PublicShop = {
  name: string
  phone: string | null
  address: string | null
  logo_url: string | null
  assistant_name: string | null
  store_slug: string | null
  store_link_enabled: boolean
  delivery_options: StoreDeliveryOption[]
  payment_instructions: StorePaymentInstructions
}
export type PublicProduct = { id: string; name: string; niche: string; price: number; stock_status: 'in_stock' | 'low_stock' | 'sold_out'; image_url: string | null }
export type StorefrontResponse = { kind: 'store'; shop: PublicShop; products: PublicProduct[]; closed: boolean }
export type CatalogLinkResponse = { kind: 'catalog'; shop: PublicShop; products: PublicProduct[]; query: string; expires_at: string }
export type PublicOrder = {
  invoice_number: string
  customer_name: string | null
  customer_phone: string | null
  customer_address: string | null
  delivery_landmark: string | null
  delivery_area: string | null
  delivery_fee: number
  subtotal: number
  total: number
  payment_status: PaymentStatus
  delivery_status: DeliveryStatus
  payment_claimed_at: string | null
  payment_reference?: string | null
  created_at: string
  items: OrderItem[]
  business: { name: string; phone: string | null }
}
export type PublicPaymentInstructions = {
  mode: 'bank' | 'monnify'
  provider?: 'monnify' | 'bank_fallback' | 'bank'
  bank_name: string | null
  account_name: string | null
  account_number: string | null
  amount?: number
  payment_reference?: string | null
  expires_at?: string | null
  note?: string
}

export const storefrontApi = {
  getStore: (slug: string) => api<StorefrontResponse>(`/shop/store/${encodeURIComponent(slug)}`),
  getCatalogLink: (token: string) => api<CatalogLinkResponse>(`/shop/link/${encodeURIComponent(token)}`),
  checkout: (body: {
    source: 'store_link' | 'catalog_link'
    store_slug?: string
    catalog_token?: string
    customer_name: string
    customer_phone: string
    delivery_area: string
    customer_address: string
    delivery_landmark?: string
    items: { product_id: string; quantity: number }[]
  }) => api<{ order: { invoice_number: string; tracking_token: string; tracking_url: string; subtotal: number; delivery_fee: number; total: number; payment_status: PaymentStatus; delivery_status: DeliveryStatus } }>('/checkout', { method: 'POST', body }),
  getOrder: (trackingToken: string) => api<{ order: PublicOrder }>(`/shop/order/${encodeURIComponent(trackingToken)}`),
  getPaymentInstructions: (trackingToken: string) => api<{ paid: boolean; instructions: PublicPaymentInstructions | null }>(`/shop/order/${encodeURIComponent(trackingToken)}/payment-instructions`),
  claimPaid: (trackingToken: string) => api<{ ok: boolean; payment_claimed_at: string | null; already_paid?: boolean; already_claimed?: boolean }>(`/shop/order/${encodeURIComponent(trackingToken)}/claim-paid`, { method: 'POST', body: {} }),
}

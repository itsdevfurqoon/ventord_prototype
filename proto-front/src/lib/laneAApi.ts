import { api, type ApiError, type Order } from './api'

export type ConversationStatus = 'agent' | 'needs_seller' | 'awaiting_payment' | 'paid'
export type ConversationChannel = 'simulated' | 'whatsapp' | 'store link'
export type MessageRole = 'customer' | 'agent' | 'seller' | 'system'
export type MessageType = 'text' | 'buttons' | 'list' | 'cta_url' | 'image'

export type Conversation = {
  id: string
  customer_name: string | null
  customer_phone: string | null
  channel: ConversationChannel
  status: ConversationStatus
  handoff_reason: string | null
  unread: boolean
  created_at: string
  updated_at: string
  last_message?: string | null
  last_message_role?: MessageRole | null
  last_message_at?: string | null
}

export type Message = {
  id: string
  conversation_id: string
  role: MessageRole
  type: MessageType
  content: string | null
  payload: any
  tool_trace: any
  created_at: string
}

/* ------------------------------- Inbox ---------------------------------- */

export const inboxApi = {
  listConversations: () => api<{ conversations: Conversation[] }>('/lane-a/conversations'),
  createConversation: (body: { customer_name?: string; customer_phone?: string; channel?: ConversationChannel }) =>
    api<{ conversation: Conversation }>('/lane-a/conversations', { method: 'POST', body }),
  getMessages: (id: string) => api<{ conversation: Conversation; messages: Message[] }>(`/lane-a/conversations/${id}/messages`),
  sendMessage: (id: string, body: { content: string; as: 'customer' | 'seller'; type?: MessageType; payload?: unknown }) =>
    api<{ message: Message; agent: any; messages?: Message[] }>(`/lane-a/conversations/${id}/messages`, { method: 'POST', body }),
  takeover: (id: string) => api<{ conversation: Conversation }>(`/lane-a/conversations/${id}/takeover`, { method: 'POST' }),
  handback: (id: string) => api<{ conversation: Conversation }>(`/lane-a/conversations/${id}/handback`, { method: 'POST' }),
}

/* -------------------------------- Orders -------------------------------- */

export const laneAOrdersApi = {
  list: () => api<{ orders: Order[] }>('/lane-a/orders'),
  get: (id: string) => api<{ order: Order }>(`/lane-a/orders/${id}`),
  patch: (id: string, body: { payment_status?: string; delivery_status?: string; delivery_note?: string | null; mark_paid?: boolean }) =>
    api<{ order: Order }>(`/lane-a/orders/${id}`, { method: 'PATCH', body }),
}

/* ------------------------------- Settings -------------------------------- */

export type HandoffRules = {
  keywords?: string[]
  auto_handoff_on_payment_claim?: boolean
  ask_person?: boolean
  below_floor?: boolean
  missing_area?: boolean
  complaint?: boolean
  order_above_amount?: boolean
  handoff_amount?: number
  agent_unsure?: boolean
  [key: string]: unknown
}

export type ShopSettings = {
  id: boolean
  shop_name: string | null
  description: string | null
  business_hours: string | null
  agent_name: string | null
  tone: 'friendly' | 'professional' | 'playful' | null
  greeting: string | null
  seller_phone: string | null
  bank_name: string | null
  account_name: string | null
  account_number: string | null
  payment_mode: 'bank' | 'monnify'
  handoff_rules: HandoffRules
  handoff_on_missing_area: boolean
  followup_enabled: boolean
  followup_after_hours: number
  store_slug: string | null
  store_link_enabled: boolean
  pickup_address: { line1?: string; city?: string; state?: string; country?: string } | null
  parcel_weight_kg: number
  parcel_length_cm: number
  parcel_width_cm: number
  parcel_height_cm: number
  use_live_rates: boolean
  created_at: string | null
  updated_at: string | null
}

export type SettingsPatch = Partial<Omit<ShopSettings, 'id' | 'created_at' | 'updated_at'>>

export const settingsApi = {
  get: () => api<{ settings: ShopSettings }>('/settings'),
  update: (body: SettingsPatch) => api<{ settings: ShopSettings }>('/settings', { method: 'PUT', body }),
  simulateFollowup: () => api<{ ok: boolean; message?: string }>('/jobs/followup/run', { method: 'POST', body: {} }),
}

export type StoreLink = { slug: string | null; enabled: boolean; url: string | null }

export const storeLinkApi = {
  get: () => api<{ storeLink: StoreLink }>('/settings/store-link'),
  update: (body: { store_slug?: string; store_link_enabled?: boolean }) =>
    api<{ storeLink: StoreLink }>('/settings/store-link', { method: 'PUT', body }),
  regenerate: () => api<{ storeLink: StoreLink }>('/settings/store-link/regenerate', { method: 'POST', body: {} }),
}

/* ------------------------------- Knowledge ------------------------------- */

export type Faq = {
  id: string
  question: string
  answer: string
  active: boolean
  created_at: string | null
  updated_at: string | null
}

export const faqApi = {
  list: () => api<{ faqs: Faq[] }>('/faq'),
  create: (body: { question: string; answer: string; active?: boolean }) =>
    api<{ faq: Faq }>('/faq', { method: 'POST', body }),
  update: (id: string, body: { question: string; answer: string; active?: boolean }) =>
    api<{ faq: Faq }>(`/faq/${id}`, { method: 'PUT', body }),
  remove: (id: string) => api<{ message: string }>(`/faq/${id}`, { method: 'DELETE' }),
}

/* -------------------------------- Delivery ------------------------------- */

export type DeliveryArea = {
  id: string
  name: string
  fee: number
  eta_text: string | null
  active: boolean
  created_at: string | null
  updated_at: string | null
}

export const deliveryAreasApi = {
  list: () => api<{ areas: DeliveryArea[] }>('/delivery-areas'),
  create: (body: { name: string; fee: number; eta_text?: string | null; active?: boolean }) =>
    api<{ area: DeliveryArea }>('/delivery-areas', { method: 'POST', body }),
  update: (id: string, body: { name: string; fee: number; eta_text?: string | null; active?: boolean }) =>
    api<{ area: DeliveryArea }>(`/delivery-areas/${id}`, { method: 'PUT', body }),
  remove: (id: string) => api<{ message: string }>(`/delivery-areas/${id}`, { method: 'DELETE' }),
}

export type DeliveryPatch = {
  delivery_status?: string
  delivery_note?: string | null
  failure_reason?: string
}

export const deliveriesApi = {
  list: () => api<{ deliveries: Order[] }>('/deliveries'),
  patch: (orderId: string, body: DeliveryPatch) =>
    api<{ order: Order }>(`/deliveries/${orderId}`, { method: 'PATCH', body }),
}

export function isNotFound(err: unknown): boolean {
  return !!err && typeof err === 'object' && 'status' in err && (err as ApiError).status === 404
}

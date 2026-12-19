export type ConversationStatus = 'agent' | 'needs_seller' | 'awaiting_payment' | 'paid'
export type ConversationChannel = 'simulated' | 'whatsapp' | 'store link'

export type Conversation = {
  id: string
  business_id?: string | null
  customer_name: string | null
  customer_phone: string | null
  channel: ConversationChannel
  status: ConversationStatus
  handoff_reason: string | null
  unread: boolean
  created_at: string
  updated_at: string
}

export type MessageRole = 'customer' | 'agent' | 'seller' | 'system'
export type MessageType = 'text' | 'buttons' | 'list' | 'cta_url' | 'image'

export type Message = {
  id: string
  conversation_id: string
  role: MessageRole
  type: MessageType
  content: string | null
  payload: unknown | null
  tool_trace: unknown | null
  created_at: string
}

export type OrderPaymentStatus = 'unpaid' | 'paid'
export type OrderDeliveryStatus =
  | 'pending'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'to_dispatch'
  | 'on_the_way'
  | 'failed'
export type OrderDeliveryMethod = 'area' | 'rate' | null
export type OrderStatus = 'pending' | 'awaiting_payment' | 'paid' | 'cancelled' | 'completed'

export type Order = {
  id: string
  business_id?: string | null
  conversation_id: string | null
  invoice_number?: string | null
  share_token?: string | null
  items: unknown
  subtotal: number
  delivery_area: string | null
  delivery_fee: number
  total: number
  status: OrderStatus
  payment_status: OrderPaymentStatus
  payment_claimed_at: string | null
  payment_reference: string | null
  customer_name: string | null
  customer_phone: string | null
  delivery_address: unknown | null
  delivery_method: OrderDeliveryMethod
  courier_name: string | null
  delivery_status: OrderDeliveryStatus
  delivery_note: string | null
  tracking_token: string | null
  followed_up_at: string | null
  created_at: string
  updated_at?: string
}

export type ShopSettings = {
  id: true
  shop_name: string | null
  description: string | null
  business_hours: string | null
  agent_name: string | null
  tone: string | null
  greeting: string | null
  seller_phone: string | null
  bank_name: string | null
  account_name: string | null
  account_number: string | null
  payment_mode: 'bank' | 'monnify'
  handoff_rules: unknown
  handoff_on_missing_area: boolean
  followup_enabled: boolean
  followup_after_hours: number
  store_slug: string | null
  store_link_enabled: boolean
  pickup_address: unknown | null
  parcel_weight_kg: number
  parcel_length_cm: number
  parcel_width_cm: number
  parcel_height_cm: number
  use_live_rates: boolean
  created_at: string
  updated_at: string
}

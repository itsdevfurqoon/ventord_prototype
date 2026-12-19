import { admin } from '../../agent/supabase.js'
import { env } from '../../env.js'
import { initMonnifyTransfer } from '../../lib/monnify.js'

export type DeliveryOption = {
  id: string
  label: string
  fee: number
  eta: string | null
  source: 'delivery_areas' | 'rate'
  courier_name?: string
}

export type PaymentInstructions = {
  mode: 'bank' | 'monnify'
  bank_name: string | null
  account_name: string | null
  account_number: string | null
  note: string
  // Monnify per-order fields (when mode=monnify and init succeeded)
  payment_reference?: string
  amount?: number
  expires_at?: string | null
  provider?: 'monnify' | 'bank_fallback'
}

async function getBankSettings() {
  const { data, error } = await admin
    .from('shop_settings')
    .select('payment_mode, bank_name, account_name, account_number')
    .eq('id', true)
    .maybeSingle()
  if (error) throw new Error(`Could not load payment instructions: ${error.message}`)
  const s = (data ?? {}) as {
    payment_mode?: 'bank' | 'monnify'
    bank_name?: string | null
    account_name?: string | null
    account_number?: string | null
  }
  return s
}

export async function getDeliveryOptions(area: string): Promise<DeliveryOption[]> {
  const q = area.trim()
  // Terminal Africa live rates: only when use_live_rates is on and address is complete.
  // We fall back to delivery_areas on any failure. (Wiring of real rate call happens
  // after terminal-test.ts is confirmed; this keeps safe behavior.)
  try {
    const { data: settings } = await admin
      .from('shop_settings')
      .select('use_live_rates, pickup_address, parcel_weight_kg, parcel_length_cm, parcel_width_cm, parcel_height_cm')
      .eq('id', true)
      .maybeSingle()
    const s = (settings ?? {}) as any
    const pickup = s.pickup_address
    const useLive = s.use_live_rates === true
    const hasPickup = pickup && typeof pickup === 'object' && pickup.city && pickup.state
    // We only attempt live rates when the caller passes a structured/complete-ish destination
    // (for now: area text contains a comma like "Lekki, Lagos" OR we have explicit state hint).
    const looksComplete = /\b(lagos|abuja|kwara|oyo|ogun|rivers|kano|enugu|anambra|delta|edo|kaduna|ibadan|ilorin|port harcourt)\b/i.test(q) && q.length >= 4
    if (useLive && hasPickup && looksComplete) {
      // Live-rate integration is intentionally NOT wired until terminal-test.ts result is confirmed.
      // Fall back to area fee for now.
      // (See proto-back/scripts/terminal-test.ts)
    }
  } catch {
    // fall through to area fees
  }

  let query = admin
    .from('delivery_areas')
    .select('id, name, fee, eta_text, active')
    .eq('active', true)
    .order('name')

  if (q) query = query.ilike('name', `%${q}%`)

  const { data, error } = await query.limit(20)
  if (error) throw new Error(`Could not load delivery options: ${error.message}`)

  return ((data ?? []) as Array<{ id: string; name: string; fee: number; eta_text: string | null }>).map((r) => ({
    id: r.id,
    label: r.name,
    fee: Number(r.fee ?? 0),
    eta: r.eta_text ?? null,
    source: 'delivery_areas' as const,
  }))
}

export async function getPaymentInstructions(order?: { id?: string; total?: number; customer_name?: string }): Promise<PaymentInstructions> {
  const s = await getBankSettings()
  const bank = {
    mode: 'bank' as const,
    bank_name: s.bank_name ?? null,
    account_name: s.account_name ?? null,
    account_number: s.account_number ?? null,
    note: 'Pay by bank transfer and share your payment reference.',
  }

  if (s.payment_mode !== 'monnify') return bank

  // Monnify mode: create per-order transfer account. Fall back to bank on any failure.
  if (!order?.id || !order?.total || !Number.isFinite(order.total) || order.total <= 0) {
    return { ...bank, mode: 'monnify', provider: 'bank_fallback', note: 'Monnify unavailable for this order; use bank transfer details.' }
  }

  const paymentReference = `ORD-${order.id.replace(/-/g, '').slice(0, 16)}-${Date.now().toString(36)}`
  const init = await initMonnifyTransfer({
    paymentReference,
    amount: Math.round(order.total),
    customerName: order.customer_name || 'Customer',
    narration: `Order ${paymentReference}`,
  })

  if (!init.ok) {
    return { ...bank, mode: 'monnify', provider: 'bank_fallback', note: 'Could not create a Monnify account right now; use bank transfer details.' }
  }

  // Persist reference on the order for webhook reconciliation (best-effort).
  await admin.from('orders').update({ payment_reference: init.paymentReference }).eq('id', order.id)

  return {
    mode: 'monnify',
    provider: 'monnify',
    bank_name: init.bankName,
    account_name: init.accountName,
    account_number: init.accountNumber,
    amount: init.amount,
    payment_reference: init.paymentReference,
    expires_at: init.expiresAt,
    note: 'Transfer the exact amount to this account. It expires in about 40 minutes.',
  }
}

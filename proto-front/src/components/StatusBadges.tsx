import type { DeliveryStatus, PaymentStatus } from '../lib/api'

export const PAYMENT_OPTIONS: { value: PaymentStatus; label: string; style: string }[] = [
  { value: 'unpaid', label: 'Unpaid', style: 'bg-amber-100 text-amber-700' },
  { value: 'paid', label: 'Paid', style: 'bg-brand-100 text-brand-700' },
]

export const DELIVERY_OPTIONS: { value: DeliveryStatus; label: string; style: string }[] = [
  { value: 'pending', label: 'Pending', style: 'bg-slate-100 text-slate-600' },
  { value: 'out_for_delivery', label: 'Out for delivery', style: 'bg-sky-100 text-sky-700' },
  { value: 'delivered', label: 'Delivered', style: 'bg-brand-100 text-brand-700' },
  { value: 'cancelled', label: 'Cancelled', style: 'bg-red-100 text-red-700' },
]

const base = 'inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold'

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const o = PAYMENT_OPTIONS.find((x) => x.value === status) ?? PAYMENT_OPTIONS[0]!
  return <span className={`${base} ${o.style}`}>{o.label}</span>
}

export function DeliveryBadge({ status }: { status: DeliveryStatus }) {
  const o = DELIVERY_OPTIONS.find((x) => x.value === status) ?? DELIVERY_OPTIONS[0]!
  return <span className={`${base} ${o.style}`}>{o.label}</span>
}

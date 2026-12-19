const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 })

export const formatNaira = (n: number) => naira.format(n)

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const formatCompactNaira = (n: number) => (n >= 100_000 ? `₦${compact.format(n)}` : naira.format(n))

export function formatShortDay(isoDate: string) {
  // isoDate is YYYY-MM-DD; parse as noon UTC so the weekday never shifts with timezone
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'short', timeZone: 'UTC' })
}

export function formatRelative(iso: string, now = Date.now()) {
  const mins = Math.round((now - Date.parse(iso)) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return days < 30 ? `${days}d ago` : new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

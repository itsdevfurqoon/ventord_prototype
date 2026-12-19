export const invoiceUrl = (token: string) => `${window.location.origin}/invoice/${token}`

// Opens WhatsApp with the invoice link ready to send. `phone` is a Nigerian number like 08012345678.
export function whatsappShareUrl(phone: string | null, invoiceNumber: string, link: string, shop?: string): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  const intl = digits.startsWith('234') ? digits : digits.startsWith('0') ? `234${digits.slice(1)}` : digits
  const text = `Hello! Here is your invoice ${invoiceNumber}${shop ? ` from ${shop}` : ''}: ${link}`
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

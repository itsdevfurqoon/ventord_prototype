import { admin } from '../agent/supabase.js'
import { HttpError } from './errors.js'
import { normalizeItems } from './orders.js'

export type InvoiceData = {
  invoice_number: string
  created_at: string
  customer_name: string | null
  customer_phone: string | null
  delivery_area: string | null
  delivery_address: string | null
  items: Array<{ name: string; unit_price: number; quantity: number; line_total: number }>
  subtotal: number
  delivery_fee: number
  total: number
  payment_status: string
  delivery_status: string
  business: { name: string; phone: string | null; address: string | null; logo_url: string | null }
}

export async function getInvoiceByTrackingToken(trackingToken: string): Promise<InvoiceData> {
  if (!/^[a-f0-9]{64}$/.test(trackingToken)) throw new HttpError(404, 'Invoice not found.')
  const { data: row, error } = await admin
    .from('orders')
    .select('id, invoice_number, created_at, customer_name, customer_phone, delivery_area, customer_address, items, subtotal, delivery_fee, total, payment_status, delivery_status, business_id')
    .eq('tracking_token', trackingToken)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this invoice.')
  if (!row) throw new HttpError(404, 'Invoice not found.')
  const r = row as Record<string, unknown>
  const { data: business } = await admin
    .from('businesses')
    .select('name, phone, address, logo_url')
    .eq('id', r.business_id)
    .maybeSingle()
  const b = (business ?? {}) as Record<string, unknown>
  return {
    invoice_number: String(r.invoice_number ?? ''),
    created_at: String(r.created_at ?? ''),
    customer_name: (r.customer_name as string | null) ?? null,
    customer_phone: (r.customer_phone as string | null) ?? null,
    delivery_area: (r.delivery_area as string | null) ?? null,
    delivery_address: (r.customer_address as string | null) ?? null,
    items: normalizeItems(r.items),
    subtotal: Number(r.subtotal ?? 0),
    delivery_fee: Number(r.delivery_fee ?? 0),
    total: Number(r.total ?? 0),
    payment_status: String(r.payment_status ?? 'unpaid'),
    delivery_status: String(r.delivery_status ?? 'pending'),
    business: {
      name: typeof b.name === 'string' ? b.name : 'Shop',
      phone: typeof b.phone === 'string' ? b.phone : null,
      address: typeof b.address === 'string' ? b.address : null,
      logo_url: typeof b.logo_url === 'string' ? b.logo_url : null,
    },
  }
}

function naira(n: number) { return `NGN ${Math.round(n).toLocaleString('en-NG')}` }

let fontCache: Buffer | null = null
async function loadFont(): Promise<Buffer | null> {
  if (fontCache) return fontCache
  try {
    const res = await fetch('https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiA.woff')
    if (res.ok) {
      fontCache = Buffer.from(await res.arrayBuffer())
      return fontCache
    }
  } catch { /* ignore */ }
  return null
}

export async function renderInvoicePng(inv: InvoiceData): Promise<Buffer> {
  // Use satori + @resvg/resvg-js (installed as deps).
  const satoriMod: any = await import('satori')
  const resvgMod: any = await import('@resvg/resvg-js')
  const satori = satoriMod.default ?? satoriMod
  const { Resvg } = resvgMod
  const font = await loadFont()
  const date = new Date(inv.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
  const paid = inv.payment_status === 'paid'
  const items = inv.items

  const markup = {
    type: 'div',
    props: {
      style: { width: '640px', background: '#f8fafc', padding: '20px', fontFamily: 'Inter, sans-serif', display: 'flex' },
      children: [{
        type: 'div',
        props: {
          style: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '32px', width: '100%', display: 'flex', flexDirection: 'column' },
          children: [
            { type: 'div', props: { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }, children: [
              { type: 'div', props: { style: { display: 'flex', flexDirection: 'column' }, children: [
                { type: 'div', props: { style: { fontSize: '24px', fontWeight: 700, color: '#0f172a' }, children: inv.business.name } },
                { type: 'div', props: { style: { fontSize: '12px', color: '#64748b', marginTop: '4px' }, children: [inv.business.address, inv.business.phone].filter(Boolean).join(' · ') || ' ' } },
              ] } },
              { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }, children: [
                { type: 'div', props: { style: { fontSize: '11px', color: '#64748b', letterSpacing: '1px' }, children: 'INVOICE' } },
                { type: 'div', props: { style: { fontSize: '20px', fontWeight: 700, color: '#0f172a' }, children: inv.invoice_number } },
                { type: 'div', props: { style: { fontSize: '12px', color: '#64748b', marginTop: '2px' }, children: date } },
              ] } },
            ] } },
            { type: 'div', props: { style: { height: '1px', background: '#e2e8f0', marginTop: '20px', marginBottom: '20px', display: 'flex' } } },
            { type: 'div', props: { style: { display: 'flex', justifyContent: 'space-between' }, children: [
              { type: 'div', props: { style: { display: 'flex', flexDirection: 'column' }, children: [
                { type: 'div', props: { style: { fontSize: '11px', color: '#64748b', fontWeight: 700 }, children: 'BILL TO' } },
                { type: 'div', props: { style: { fontSize: '15px', fontWeight: 600, color: '#0f172a', marginTop: '6px' }, children: inv.customer_name || 'Customer' } },
                { type: 'div', props: { style: { fontSize: '13px', color: '#475569', marginTop: '2px' }, children: inv.customer_phone || '' } },
                { type: 'div', props: { style: { fontSize: '13px', color: '#475569', marginTop: '2px' }, children: [inv.delivery_area, inv.delivery_address].filter(Boolean).join(' · ') || '' } },
              ] } },
              { type: 'div', props: { style: { display: 'flex', background: paid ? '#dcfce7' : '#f1f5f9', color: paid ? '#166534' : '#475569', padding: '8px 16px', borderRadius: '999px', fontSize: '13px', fontWeight: 700, height: '34px', alignItems: 'center' }, children: paid ? 'PAID' : inv.payment_status.toUpperCase() } },
            ] } },
            { type: 'div', props: { style: { display: 'flex', background: '#f8fafc', borderRadius: '10px', padding: '12px 10px', marginTop: '24px', fontSize: '11px', fontWeight: 700, color: '#64748b' }, children: [
              { type: 'div', props: { style: { flex: 1, display: 'flex' }, children: 'ITEM' } },
              { type: 'div', props: { style: { width: '60px', textAlign: 'center', display: 'flex', justifyContent: 'center' }, children: 'QTY' } },
              { type: 'div', props: { style: { width: '110px', textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }, children: 'PRICE' } },
              { type: 'div', props: { style: { width: '110px', textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }, children: 'TOTAL' } },
            ] } },
            ...items.map((it) => ({ type: 'div', props: { style: { display: 'flex', padding: '10px 10px', borderBottom: '1px solid #f1f5f9', fontSize: '14px', color: '#334155' }, children: [
              { type: 'div', props: { style: { flex: 1, display: 'flex' }, children: it.name } },
              { type: 'div', props: { style: { width: '60px', textAlign: 'center', display: 'flex', justifyContent: 'center' }, children: String(it.quantity) } },
              { type: 'div', props: { style: { width: '110px', textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }, children: naira(it.unit_price) } },
              { type: 'div', props: { style: { width: '110px', textAlign: 'right', display: 'flex', justifyContent: 'flex-end', fontWeight: 600, color: '#0f172a' }, children: naira(it.line_total) } },
            ] } })),
            { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: '20px', gap: '8px' }, children: [
              { type: 'div', props: { style: { display: 'flex', gap: '24px', fontSize: '14px' }, children: [{ type: 'div', props: { style: { color: '#475569', display: 'flex' }, children: 'Subtotal' } }, { type: 'div', props: { style: { width: '120px', textAlign: 'right', color: '#0f172a', display: 'flex', justifyContent: 'flex-end' }, children: naira(inv.subtotal) } }] } },
              { type: 'div', props: { style: { display: 'flex', gap: '24px', fontSize: '14px' }, children: [{ type: 'div', props: { style: { color: '#475569', display: 'flex' }, children: 'Delivery' } }, { type: 'div', props: { style: { width: '120px', textAlign: 'right', color: '#0f172a', display: 'flex', justifyContent: 'flex-end' }, children: naira(inv.delivery_fee) } }] } },
              { type: 'div', props: { style: { display: 'flex', gap: '24px', fontSize: '18px', fontWeight: 700, marginTop: '6px' }, children: [{ type: 'div', props: { style: { color: '#0f172a', display: 'flex' }, children: 'Total' } }, { type: 'div', props: { style: { width: '140px', textAlign: 'right', color: '#0f172a', display: 'flex', justifyContent: 'flex-end' }, children: naira(inv.total) } }] } },
            ] } },
            { type: 'div', props: { style: { marginTop: '28px', textAlign: 'center', fontSize: '11px', color: '#94a3b8', display: 'flex', justifyContent: 'center' }, children: 'Thank you for your order.' } },
          ],
        },
      }],
    },
  } as any

  const svg = await satori(markup, {
    width: 640,
    height: undefined as any,
    fonts: font ? [{ name: 'Inter', data: font, weight: 400, style: 'normal' }, { name: 'Inter', data: font, weight: 700, style: 'normal' }] : [],
  })
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1280 } })
  return Buffer.from(resvg.render().asPng())
}

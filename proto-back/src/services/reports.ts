import { admin } from '../agent/supabase.js'
import { llm } from '../agent/client.js'
import { env } from '../env.js'

type MetricRow = { [k: string]: unknown }

export type DailyReportData = {
  orders_today: number
  paid_revenue: number
  awaiting_payment_amount: number
  top_products: Array<{ name: string; quantity: number }>
  needs_seller_count: number
  waiting_over_30_minutes: number
  low_stock_products: Array<{ name: string; stock: number }>
}

export type DailyReport = {
  date: string
  data: DailyReportData
  summary: string
  created_at: string
}

export type SavedReport = DailyReport & { id: string; business_id: string | null }

function lagosDateString(date = new Date()): string {
  // Africa/Lagos is UTC+1 with no DST.
  const lagos = new Date(date.getTime() + 60 * 60 * 1000)
  return lagos.toISOString().slice(0, 10)
}

function lagosDayBounds(dateStr: string): { startIso: string; endIso: string } {
  // Lagos midnight -> UTC previous day 23:00:00.
  const start = new Date(`${dateStr}T00:00:00.000+01:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { startIso: start.toISOString(), endIso: end.toISOString() }
}

function asNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

export async function computeDailyReport(dateInput?: string): Promise<DailyReport> {
  const date = dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput) ? dateInput : lagosDateString()
  const { startIso, endIso } = lagosDayBounds(date)
  const now = Date.now()

  const [ordersRes, convRes, lowStockRes] = await Promise.all([
    admin
      .from('orders')
      .select('id,total,payment_status,items,created_at')
      .gte('created_at', startIso)
      .lt('created_at', endIso),
    admin
      .from('conversations')
      .select('id,status,updated_at'),
    admin
      .from('products')
      .select('name,stock')
      .lte('stock', 5)
      .order('stock', { ascending: true })
      .limit(20),
  ])

  if (ordersRes.error) throw new Error(`Could not compute report (orders): ${ordersRes.error.message}`)
  if (convRes.error) throw new Error(`Could not compute report (conversations): ${convRes.error.message}`)
  if (lowStockRes.error) throw new Error(`Could not compute report (products): ${lowStockRes.error.message}`)

  const orders = (ordersRes.data ?? []) as MetricRow[]
  const conversations = (convRes.data ?? []) as MetricRow[]
  const lowStock = (lowStockRes.data ?? []) as Array<{ name: string; stock: number }>

  const ordersToday = orders.length
  const paidRevenue = orders
    .filter((o) => o.payment_status === 'paid')
    .reduce((sum, o) => sum + asNumber(o.total), 0)
  const awaitingPaymentAmount = orders
    .filter((o) => o.payment_status !== 'paid')
    .reduce((sum, o) => sum + asNumber(o.total), 0)

  const productCounts = new Map<string, number>()
  for (const o of orders) {
    const items = Array.isArray(o.items) ? (o.items as Array<Record<string, unknown>>) : []
    for (const item of items) {
      const name = typeof item.name === 'string' && item.name ? item.name : 'Item'
      const qty = Math.max(0, Math.floor(asNumber(item.quantity) || 1))
      productCounts.set(name, (productCounts.get(name) ?? 0) + qty)
    }
  }
  const topProducts = [...productCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, quantity]) => ({ name, quantity }))

  const needsSellerCount = conversations.filter((c) => c.status === 'needs_seller').length
  const waitingOver30Minutes = conversations.filter((c) => {
    if (c.status !== 'needs_seller') return false
    const updated = typeof c.updated_at === 'string' ? Date.parse(c.updated_at) : NaN
    if (!Number.isFinite(updated)) return false
    return now - updated > 30 * 60 * 1000
  }).length

  const lowStockProducts = lowStock.map((p) => ({ name: p.name, stock: Number(p.stock ?? 0) }))

  const data: DailyReportData = {
    orders_today: ordersToday,
    paid_revenue: paidRevenue,
    awaiting_payment_amount: awaitingPaymentAmount,
    top_products: topProducts,
    needs_seller_count: needsSellerCount,
    waiting_over_30_minutes: waitingOver30Minutes,
    low_stock_products: lowStockProducts,
  }

  const summary = await summarizeReport(date, data)

  return { date, data, summary, created_at: new Date().toISOString() }
}

function fallbackSummary(date: string, d: DailyReportData): string {
  const lines = [
    `${date} (Africa/Lagos): ${d.orders_today} order${d.orders_today === 1 ? '' : 's'} recorded.`,
    `Paid revenue: NGN ${d.paid_revenue.toLocaleString('en-NG')}.`,
    `Awaiting payment: NGN ${d.awaiting_payment_amount.toLocaleString('en-NG')}.`,
    d.top_products.length ? `Top products: ${d.top_products.map((p) => `${p.name} (${p.quantity})`).join(', ')}.` : 'Top products: none recorded.',
    `${d.needs_seller_count} conversation${d.needs_seller_count === 1 ? '' : 's'} need seller attention; ${d.waiting_over_30_minutes} waiting over 30 minutes.`,
    d.low_stock_products.length ? `Low stock: ${d.low_stock_products.map((p) => `${p.name} (${p.stock})`).slice(0, 3).join(', ')}.` : 'Low stock: no products at or below 5.',
  ]
  return lines.slice(0, 6).join('\n')
}

async function summarizeReport(date: string, data: DailyReportData): Promise<string> {
  // Model-written summary, 6 lines max, using ONLY these numbers (no new numbers).
  const facts = JSON.stringify({ date, ...data })
  const prompt = [
    `Write a daily shop report summary.`,
    `Rules:`,
    `- Exactly 1 to 6 short lines. Use line breaks between lines.`,
    `- Use ONLY the numbers and names given below. Do not invent, estimate, or add any new numbers.`,
    `- Do not add percentages or comparisons not present.`,
    `- Plain text only.`,
    ``,
    `Facts (JSON): ${facts}`,
  ].join('\n')

  try {
    const completion = await llm.chat.completions.create({
      model: env.AI_MODEL,
      temperature: 0.2,
      messages: [
        { role: 'system', content: 'You write factual business report summaries. Never invent numbers.' },
        { role: 'user', content: prompt },
      ],
    })
    const text = (completion.choices[0]?.message?.content ?? '').trim()
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 6)
    if (lines.length === 0) return fallbackSummary(date, data)
    // Safety: reject if it contains numbers not present in the facts.
    const allowed = new Set((facts.match(/\d+/g) ?? []).map(String))
    // also allow single-digit line formatting artifacts? no, we just check digits sequences
    const used = (lines.join(' ').match(/\d+/g) ?? []).map(String)
    const invented = used.some((n) => !allowed.has(n))
    if (invented) return fallbackSummary(date, data)
    return lines.join('\n')
  } catch (e) {
    console.error('[reports] summary generation failed, using fallback:', e instanceof Error ? e.message : e)
    return fallbackSummary(date, data)
  }
}

export async function generateAndSaveDailyReport(dateInput?: string, businessId?: string | null): Promise<SavedReport> {
  const report = await computeDailyReport(dateInput)

  // Upsert by date (schema has unique index on date). Keep business_id when provided.
  const payload: Record<string, unknown> = {
    date: report.date,
    data: report.data,
    summary: report.summary,
    created_at: report.created_at,
  }
  if (businessId) payload.business_id = businessId

  // Try to find existing by date (and business_id when given) to preserve id.
  let existing: { id: string } | null = null
  {
    let q = admin.from('reports').select('id').eq('date', report.date)
    if (businessId) q = q.eq('business_id', businessId)
    const { data } = await q.maybeSingle()
    existing = (data as { id: string } | null) ?? null
  }

  let row: any
  if (existing?.id) {
    const { data, error } = await admin.from('reports').update({ data: report.data, summary: report.summary }).eq('id', existing.id).select('*').single()
    if (error) throw new Error(`Could not save report: ${error.message}`)
    row = data
  } else {
    const { data, error } = await admin.from('reports').insert(payload).select('*').single()
    if (error) {
      // Race / unique conflict on date: fetch and update.
      const { data: found } = await admin.from('reports').select('id').eq('date', report.date).maybeSingle()
      if (found?.id) {
        const { data: upd, error: upErr } = await admin.from('reports').update({ data: report.data, summary: report.summary }).eq('id', (found as any).id).select('*').single()
        if (upErr) throw new Error(`Could not save report: ${upErr.message}`)
        row = upd
      } else {
        throw new Error(`Could not save report: ${error.message}`)
      }
    } else {
      row = data
    }
  }

  return {
    id: String(row.id),
    business_id: (row.business_id as string | null) ?? businessId ?? null,
    date: String(row.date),
    data: (row.data as DailyReportData) ?? report.data,
    summary: String(row.summary ?? report.summary),
    created_at: String(row.created_at ?? report.created_at),
  }
}

export async function listReports(limit = 30, businessId?: string | null): Promise<SavedReport[]> {
  let q = admin.from('reports').select('id,business_id,date,data,summary,created_at').order('date', { ascending: false }).limit(limit)
  if (businessId) q = q.eq('business_id', businessId)
  const { data, error } = await q
  if (error) throw new Error(`Could not load reports: ${error.message}`)
  return ((data ?? []) as any[]).map((row) => ({
    id: String(row.id),
    business_id: (row.business_id as string | null) ?? null,
    date: String(row.date),
    data: (row.data as DailyReportData) ?? ({} as DailyReportData),
    summary: String(row.summary ?? ''),
    created_at: String(row.created_at ?? ''),
  }))
}

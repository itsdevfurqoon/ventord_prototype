import { api } from './api'

export type DailyReportData = {
  orders_today: number
  paid_revenue: number
  awaiting_payment_amount: number
  top_products: Array<{ name: string; quantity: number }>
  needs_seller_count: number
  waiting_over_30_minutes: number
  low_stock_products: Array<{ name: string; stock: number }>
}

export type Report = {
  id: string
  business_id: string | null
  date: string
  data: DailyReportData
  summary: string
  created_at: string
}

export const reportsApi = {
  list: () => api<{ reports: Report[] }>('/reports'),
  run: (date?: string) => api<{ report: Report }>('/reports/run', { method: 'POST', body: date ? { date } : {} }),
}

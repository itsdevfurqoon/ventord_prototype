import { useMemo, useState } from 'react'
import { useAsync } from '../lib/useAsync'
import { reportsApi, type Report } from '../lib/reportsApi'
import { ErrorState, Skeleton } from '../components/ui'
import { Toast } from '../components/Toast'
import { formatDate, formatNaira } from '../lib/format'

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

function ReportCard({ report, active, onClick }: { report: Report; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`w-full rounded-xl border p-4 text-left transition ${active ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-slate-900">{formatDate(report.date)}</p>
        <span className="text-xs text-slate-500">{report.data?.orders_today ?? 0} orders</span>
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{(report.summary || '').split('\n')[0]}</p>
    </button>
  )
}

export function ReportsPage() {
  const { data, error, loading, reload, setData } = useAsync(() => reportsApi.list())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const reports = data?.reports ?? []
  const selected = useMemo(() => reports.find((r) => r.id === selectedId) ?? reports[0] ?? null, [reports, selectedId])

  async function generateNow() {
    setRunning(true)
    try {
      const res = await reportsApi.run()
      setData({ reports: [res.report, ...reports.filter((r) => r.date !== res.report.date)] })
      setSelectedId(res.report.id)
      setToast('Report generated.')
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not generate report.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Reports</h1>
          <p className="mt-1 text-slate-500">Daily numbers and a short summary. Generated at 20:00 Africa/Lagos, or on demand.</p>
        </div>
        <button type="button" onClick={generateNow} disabled={running} className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
          {running ? 'Generating...' : 'Generate report now'}
        </button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0,1,2,3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-900">No reports yet</p>
          <p className="mt-1 text-sm text-slate-500">Generate your first report to see today&apos;s numbers and summary.</p>
          <button type="button" onClick={generateNow} disabled={running} className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {running ? 'Generating...' : 'Generate report now'}
          </button>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-700">Past reports</p>
            <div className="space-y-2 max-h-[70vh] overflow-auto pr-1">
              {reports.map((r) => <ReportCard key={r.id} report={r} active={selected?.id === r.id} onClick={() => setSelectedId(r.id)} />)}
            </div>
          </div>

          {selected && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Orders" value={selected.data?.orders_today ?? 0} />
                <Stat label="Paid revenue" value={formatNaira(selected.data?.paid_revenue ?? 0)} />
                <Stat label="Awaiting payment" value={formatNaira(selected.data?.awaiting_payment_amount ?? 0)} />
                <Stat label="Needs seller" value={selected.data?.needs_seller_count ?? 0} />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-slate-900">Summary</h2>
                    <p className="text-sm text-slate-500">{formatDate(selected.date)} · Africa/Lagos</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{selected.data?.waiting_over_30_minutes ?? 0} waiting &gt; 30 min</span>
                </div>
                <div className="mt-4 space-y-2">
                  {(selected.summary || '').split('\n').filter(Boolean).map((line, i) => (
                    <p key={i} className="text-sm leading-6 text-slate-700">{line}</p>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-semibold text-slate-900">Top products</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(selected.data?.top_products?.length ? selected.data.top_products : [{ name: 'No sales recorded', quantity: 0 }]).map((p, i) => (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <span className="text-slate-700">{p.name}</span>
                        <span className="font-medium text-slate-900">{p.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-semibold text-slate-900">Low stock</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(selected.data?.low_stock_products?.length ? selected.data.low_stock_products : [{ name: 'No low-stock products', stock: 0 }]).map((p, i) => (
                      <li key={i} className="flex items-center justify-between gap-3">
                        <span className="text-slate-700">{p.name}</span>
                        <span className={`font-medium ${p.stock <= 0 ? 'text-red-600' : 'text-amber-700'}`}>{p.stock}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}

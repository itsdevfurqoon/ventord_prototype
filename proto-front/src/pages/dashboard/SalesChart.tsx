import { useState } from 'react'
import type { Metrics } from '../../lib/api'
import { formatCompactNaira, formatNaira, formatShortDay } from '../../lib/format'

type Mode = 'revenue' | 'orders'

// 7-day bar chart built with plain divs. Bars grow in with a CSS transition.
export function SalesChart({ series }: { series: Metrics['series'] }) {
  const [mode, setMode] = useState<Mode>('revenue')
  const values = series.map((s) => s[mode])
  const max = Math.max(...values, 1)
  const total = values.reduce((a, b) => a + b, 0)
  const empty = total === 0

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Last 7 days</h2>
          <p className="text-sm text-slate-500">
            {mode === 'revenue' ? formatNaira(total) : `${total} order${total === 1 ? '' : 's'}`} in total
          </p>
        </div>
        <div role="tablist" aria-label="Chart metric" className="flex rounded-xl bg-slate-100 p-1 text-sm font-medium">
          {(['revenue', 'orders'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-3.5 py-1.5 capitalize transition ${mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-6">
        <div className="flex h-52 items-end gap-2 sm:gap-4" role="img" aria-label={`${mode} for each of the last 7 days`}>
          {series.map((s, i) => {
            const v = s[mode]
            const pct = (v / max) * 100
            return (
              <div key={s.date} className="group relative flex h-full flex-1 flex-col justify-end">
                <div className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                  {mode === 'revenue' ? formatNaira(v) : `${v} order${v === 1 ? '' : 's'}`}
                </div>
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-brand-600 to-brand-400 transition-[height] duration-700 ease-out group-hover:from-brand-700 group-hover:to-brand-500"
                  style={{ height: `${Math.max(pct, v > 0 ? 4 : 1)}%`, transitionDelay: `${i * 60}ms`, opacity: v > 0 ? 1 : 0.25 }}
                />
              </div>
            )
          })}
        </div>
        <div className="mt-2 flex gap-2 sm:gap-4">
          {series.map((s) => (
            <span key={s.date} className="flex-1 text-center text-xs text-slate-500">{formatShortDay(s.date)}</span>
          ))}
        </div>
        {empty && (
          <p className="absolute inset-x-0 top-16 text-center text-sm font-medium text-slate-400">
            No {mode === 'revenue' ? 'sales' : 'orders'} in the last 7 days yet
          </p>
        )}
        <span className="sr-only">Busiest scale: {mode === 'revenue' ? formatCompactNaira(max) : max}</span>
      </div>
    </div>
  )
}

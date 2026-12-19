import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorState, Skeleton } from '../components/ui'
import { invoicesApi } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { downloadImage, downloadPdf } from './invoice/download'
import { InvoiceSheet } from './invoice/InvoiceSheet'

type Busy = null | 'pdf' | 'image'

// PUBLIC page: customers open it from the link, no login needed.
export default function Invoice() {
  const { token = '' } = useParams()
  const { data, error, loading, reload } = useAsync(() => invoicesApi.get(token))
  const sheet = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [failed, setFailed] = useState('')

  async function download(kind: 'pdf' | 'image') {
    if (!sheet.current || !data) return
    setBusy(kind)
    setFailed('')
    try {
      const run = kind === 'pdf' ? downloadPdf : downloadImage
      await run(sheet.current, data.invoice.invoice_number)
    } catch {
      setFailed('Could not create the file. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const btn = 'inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60'

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        {loading && !data ? (
          <Skeleton className="h-[34rem] bg-white" />
        ) : error || !data ? (
          error.toLowerCase().includes('not found') ? (
            <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
              <h1 className="text-xl font-bold text-slate-900">Invoice not found</h1>
              <p className="mt-2 text-slate-500">This link may be incorrect or incomplete. Please ask the shop to send it again.</p>
              <Link to="/" className="mt-5 inline-block text-sm font-semibold text-brand-700 hover:underline">Go to Ventord</Link>
            </div>
          ) : (
            <ErrorState message={error || 'Could not load this invoice.'} onRetry={reload} />
          )
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <p className="text-sm text-slate-500">Invoice from <b className="text-slate-800">{data.invoice.business.name}</b></p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => download('pdf')} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>
                  {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
                </button>
                <button type="button" disabled={busy !== null} onClick={() => download('image')} className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
                  {busy === 'image' ? 'Preparing…' : 'Download image'}
                </button>
              </div>
            </div>
            {failed && <p role="alert" className="mb-3 text-sm font-medium text-red-600">{failed}</p>}
            <div className="overflow-hidden rounded-3xl shadow-xl shadow-slate-300/50">
              <InvoiceSheet ref={sheet} invoice={data.invoice} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}

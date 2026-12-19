import { useState } from 'react'
import { useAsync } from '../lib/useAsync'
import { api } from '../lib/api'
import { storeLinkApi } from '../lib/laneAApi'
import { ErrorState, Skeleton } from '../components/ui'
import { Toast } from '../components/Toast'

type WaStatus = { connected: boolean; reason?: string; phone_number_id_set: boolean; token_set: boolean; verify_token_set: boolean; business_id: string | null }

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`text-sm font-medium ${ok === true ? 'text-emerald-700' : ok === false ? 'text-amber-700' : 'text-slate-900'}`}>{value}</span>
    </div>
  )
}

export function ChannelsPage() {
  const store = useAsync(() => storeLinkApi.get())
  const wa = useAsync(() => api<WaStatus>('/webhooks/whatsapp/status').catch(() => ({ connected: false, reason: 'Status unavailable', phone_number_id_set: false, token_set: false, verify_token_set: false, business_id: null })))
  const [toast, setToast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const link = store.data?.storeLink ?? null
  const waStatus = wa.data ?? null

  async function copy(text: string, label: string) {
    try { await navigator.clipboard.writeText(text); setToast(`${label} copied.`) } catch { setToast('Could not copy.') }
  }

  async function toggleStore(enabled: boolean) {
    if (!link) return
    setBusy(true)
    try {
      const res = await storeLinkApi.update({ store_link_enabled: enabled })
      store.setData({ storeLink: res.storeLink })
      setToast(enabled ? 'Store link enabled.' : 'Store link disabled.')
    } catch (e) { setToast(e instanceof Error ? e.message : 'Could not update store link.') }
    finally { setBusy(false) }
  }

  async function regenerate() {
    if (!confirm('Regenerate your store link? The old link will stop working.')) return
    setBusy(true)
    try {
      const res = await storeLinkApi.regenerate()
      store.setData({ storeLink: res.storeLink })
      setToast('Store link regenerated.')
    } catch (e) { setToast(e instanceof Error ? e.message : 'Could not regenerate link.') }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Channels</h1>
        <p className="mt-1 text-slate-500">Connect where customers reach you. WhatsApp and your store link.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">WhatsApp</h2>
              <p className="mt-1 text-sm text-slate-600">Receive messages and let the AI agent reply.</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${waStatus?.token_set && waStatus?.phone_number_id_set ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'}`}>
              {waStatus?.token_set && waStatus?.phone_number_id_set ? 'Configured (test)' : 'Not connected'}
            </span>
          </div>

          {wa.loading && !wa.data ? <div className="mt-4"><Skeleton className="h-24" /></div> : (
            <div className="mt-4 space-y-3">
              <Row label="Access token" value={waStatus?.token_set ? 'Set' : 'Missing'} ok={!!waStatus?.token_set} />
              <Row label="Phone number ID" value={waStatus?.phone_number_id_set ? 'Set' : 'Missing'} ok={!!waStatus?.phone_number_id_set} />
              <Row label="Verify token" value={waStatus?.verify_token_set ? 'Set' : 'Missing'} ok={!!waStatus?.verify_token_set} />
              <Row label="Business ID (optional)" value={waStatus?.business_id ? 'Set' : 'Auto (single business)'} ok={true} />
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Webhook (set in Meta)</p>
                <p className="mt-1 break-all"><span className="font-medium">Callback URL:</span> <code>https://&lt;your-public-backend&gt;/whatsapp/webhook</code></p>
                <p className="mt-1"><span className="font-medium">Verify token:</span> use the value of <code>WHATSAPP_VERIFY_TOKEN</code> from your backend <code>.env</code>.</p>
                <p className="mt-2 text-amber-800">For local testing, expose the backend (port 3001) via a tunnel and use that public URL. Subscribe to <code>messages</code>.</p>
              </div>
              <p className="text-xs text-slate-500">Status here is config-based. “Live” delivery depends on Meta setup (number registered, test recipient added). Webhook verification endpoint is already working.</p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Store link</h2>
              <p className="mt-1 text-sm text-slate-600">A permanent link customers can browse and order from.</p>
            </div>
            {link && (
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${link.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                {link.enabled ? 'Enabled' : 'Disabled'}
              </span>
            )}
          </div>

          {store.loading && !store.data ? <div className="mt-4"><Skeleton className="h-24" /></div>
            : store.error ? <div className="mt-4"><ErrorState message={store.error} onRetry={store.reload} /></div>
            : link ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your store URL</p>
                  <p className="mt-2 break-all text-sm font-medium text-slate-900">{link.url || (link.slug ? `/s/${link.slug}` : 'No slug yet')}</p>
                  {link.url && <p className="mt-1 text-xs text-slate-500">Opens the public storefront (uses frontend URL).</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!link.url} onClick={() => link.url && copy(link.url, 'Store link')} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">Copy link</button>
                  <button type="button" disabled={!link.url} onClick={() => link.url && window.open(link.url, '_blank', 'noopener,noreferrer')} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">Open</button>
                  <button type="button" disabled={busy} onClick={() => toggleStore(!link.enabled)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">{link.enabled ? 'Disable' : 'Enable'}</button>
                  <button type="button" disabled={busy} onClick={regenerate} className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">Regenerate link</button>
                </div>
              </div>
            ) : <p className="mt-4 text-sm text-slate-600">No store link found.</p>}
        </section>
      </div>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}

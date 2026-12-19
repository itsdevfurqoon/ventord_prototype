import { useState } from 'react'
import { Icon } from '../../components/icons'
import { Modal } from '../../components/Modal'
import { ApiError } from '../../lib/api'
import { formatNaira } from '../../lib/format'
import { deliveryAreasApi, settingsApi, type DeliveryArea, type ShopSettings } from '../../lib/laneAApi'
import { inputClass, Label, Panel, Switch, SwitchRow } from '../settings/ui'

type Draft = { id: string | null; name: string; fee: string; eta: string; active: boolean }
const empty: Draft = { id: null, name: '', fee: '', eta: '', active: true }

type Props = {
  areas: DeliveryArea[]
  settings: ShopSettings
  onAreas: (areas: DeliveryArea[]) => void
  onSettings: (settings: ShopSettings) => void
  onToast: (m: string) => void
}

export function Areas({ areas, settings, onAreas, onSettings, onToast }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleting, setDeleting] = useState<DeliveryArea | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!draft) return
    const fee = Number(draft.fee)
    if (!draft.name.trim()) return setError('Enter an area name.')
    if (!Number.isFinite(fee) || fee < 0) return setError('Enter a fee of 0 or more.')
    setError('')
    setBusy(true)
    try {
      const body = { name: draft.name.trim(), fee, eta_text: draft.eta.trim() || null, active: draft.active }
      const res = draft.id ? await deliveryAreasApi.update(draft.id, body) : await deliveryAreasApi.create(body)
      onAreas(draft.id ? areas.map((a) => a.id === draft.id ? res.area : a) : [...areas, res.area].sort((a, b) => a.name.localeCompare(b.name)))
      setDraft(null)
      onToast(draft.id ? 'Area updated.' : 'Area added.')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save this area.')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(area: DeliveryArea) {
    try {
      const res = await deliveryAreasApi.update(area.id, { name: area.name, fee: area.fee, eta_text: area.eta_text, active: !area.active })
      onAreas(areas.map((a) => a.id === area.id ? res.area : a))
      onToast(res.area.active ? 'Area is active.' : 'Area is inactive.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not update this area.')
    }
  }

  async function remove() {
    if (!deleting) return
    setBusy(true)
    try {
      await deliveryAreasApi.remove(deleting.id)
      onAreas(areas.filter((a) => a.id !== deleting.id))
      setDeleting(null)
      onToast('Area deleted.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not delete this area.')
    } finally {
      setBusy(false)
    }
  }

  async function missingAreaToggle(v: boolean) {
    try {
      const res = await settingsApi.update({ handoff_on_missing_area: v, handoff_rules: { missing_area: v } })
      onSettings(res.settings)
      onToast(v ? 'Assistant will hand over for unlisted areas.' : 'Assistant will quote unlisted areas as unavailable.')
    } catch (e) {
      onToast(e instanceof ApiError ? e.message : 'Could not save this setting.')
    }
  }

  return (
    <div className="space-y-5">
      <Panel
        title="Areas and fees"
        subtitle="Delivery prices your assistant quotes to customers."
        footer={<button type="button" onClick={() => { setError(''); setDraft({ ...empty }) }} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700"><Icon name="plus" className="h-4 w-4" /> Add area</button>}
      >
        {areas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
            <p className="font-semibold text-slate-800">No delivery areas yet</p>
            <p className="mt-1 text-sm text-slate-500">Add each area you deliver to and its fee.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Area</th><th className="px-4 py-3">Fee</th><th className="px-4 py-3">ETA</th><th className="px-4 py-3">Active</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {areas.map((area) => (
                  <tr key={area.id} className="bg-white">
                    <td className="px-4 py-3 font-semibold text-slate-900">{area.name}</td>
                    <td className="px-4 py-3 text-slate-700">{formatNaira(area.fee)}</td>
                    <td className="px-4 py-3 text-slate-500">{area.eta_text ?? '—'}</td>
                    <td className="px-4 py-3"><Switch checked={area.active} onChange={() => toggle(area)} label={`${area.active ? 'Deactivate' : 'Activate'} ${area.name}`} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => { setError(''); setDraft({ id: area.id, name: area.name, fee: String(area.fee), eta: area.eta_text ?? '', active: area.active }) }} aria-label={`Edit ${area.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="edit" className="h-4 w-4" /></button>
                        <button type="button" onClick={() => setDeleting(area)} aria-label={`Delete ${area.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-red-500 hover:bg-red-50"><Icon name="trash" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Unlisted areas" subtitle="What the assistant does when a customer's area is not in your list.">
        <SwitchRow title="Hand over to seller when the area is not listed" checked={settings.handoff_on_missing_area} onChange={missingAreaToggle} />
      </Panel>

      {draft && (
        <Modal title={draft.id ? 'Edit delivery area' : 'Add delivery area'} onClose={() => setDraft(null)}>
          <div className="space-y-4">
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
            <div><Label htmlFor="area-name">Area name</Label><input id="area-name" data-autofocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Tanke" className={inputClass()} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="area-fee">Fee (₦)</Label><input id="area-fee" type="number" min="0" step="100" value={draft.fee} onChange={(e) => setDraft({ ...draft, fee: e.target.value })} placeholder="1500" className={inputClass()} /></div>
              <div><Label htmlFor="area-eta">Estimated delivery</Label><input id="area-eta" value={draft.eta} onChange={(e) => setDraft({ ...draft, eta: e.target.value })} placeholder="Same day" className={inputClass()} /></div>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"><span className="text-sm font-semibold text-slate-800">Active</span><Switch checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} label="Area active" /></div>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDraft(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={save} disabled={busy} className="flex-1 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-70">{busy ? 'Saving…' : draft.id ? 'Save area' : 'Add area'}</button>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete this area?" onClose={() => setDeleting(null)}>
          <div className="space-y-4">
            <p className="text-slate-600"><b className="text-slate-900">{deleting.name}</b> will no longer be available for delivery quotes.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleting(null)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={remove} disabled={busy} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-70">Delete</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { isNotFound, settingsApi, type ShopSettings } from '../../lib/laneAApi'
import { inputClass, Label, Panel, SaveButton, SwitchRow } from './ui'

export function Agent({ settings, onSaved, onToast }: { settings: ShopSettings; onSaved: (s: ShopSettings) => void; onToast: (m: string) => void }) {
  const [name, setName] = useState(settings.agent_name ?? '')
  const [tone, setTone] = useState<'friendly' | 'professional' | 'playful'>(settings.tone ?? 'friendly')
  const [greeting, setGreeting] = useState(settings.greeting ?? '')
  const [followup, setFollowup] = useState(settings.followup_enabled)
  const [after, setAfter] = useState(String(settings.followup_after_hours ?? 2))
  const [saving, setSaving] = useState(false)
  const [simulating, setSimulating] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const hours = Number(after)
    if (!Number.isInteger(hours) || hours < 2 || hours > 5) {
      onToast('Follow up after must be between 2 and 5 hours.')
      return
    }
    setSaving(true)
    try {
      const res = await settingsApi.update({ agent_name: name.trim() || null, tone, greeting: greeting.trim() || null, followup_enabled: followup, followup_after_hours: hours })
      onSaved(res.settings)
      onToast('Assistant settings saved.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save assistant settings.')
    } finally {
      setSaving(false)
    }
  }

  async function simulate() {
    setSimulating(true)
    try {
      await settingsApi.simulateFollowup()
      onToast('Follow-up check finished.')
    } catch (err) {
      if (isNotFound(err) || err instanceof ApiError && err.status === 404) onToast('Follow-up simulation is not ready yet.')
      else onToast(err instanceof Error ? err.message : 'Could not run the follow-up check.')
    } finally {
      setSimulating(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Panel title="Assistant personality" subtitle="How your assistant introduces itself and speaks to customers.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="agent-name">Assistant name</Label>
            <input id="agent-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kemi" className={inputClass()} />
          </div>
          <div>
            <Label htmlFor="tone">Tone</Label>
            <select id="tone" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)} className={inputClass()}>
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
              <option value="playful">Playful</option>
            </select>
          </div>
        </div>
        <div>
          <Label htmlFor="greeting">Greeting</Label>
          <textarea id="greeting" rows={3} value={greeting} onChange={(e) => setGreeting(e.target.value)} placeholder="Hi! How can I help today?" className={inputClass()} />
        </div>
      </Panel>

      <Panel title="Unpaid order follow-up" subtitle="Remind customers who have not paid yet.">
        <SwitchRow title="Follow up on unpaid orders" checked={followup} onChange={setFollowup} />
        {followup && (
          <div className="sm:max-w-xs">
            <Label htmlFor="followup-hours">Follow up after (hours)</Label>
            <input id="followup-hours" type="number" min={2} max={5} step={1} value={after} onChange={(e) => setAfter(e.target.value)} className={inputClass()} />
          </div>
        )}
        <button type="button" onClick={simulate} disabled={simulating} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60">
          {simulating && <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />}
          Simulate time passing
        </button>
      </Panel>

      <div className="flex justify-end"><SaveButton saving={saving} /></div>
    </form>
  )
}

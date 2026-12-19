import { useState, type FormEvent } from 'react'
import { settingsApi, type HandoffRules, type ShopSettings } from '../../lib/laneAApi'
import { inputClass, Label, Panel, SaveButton, SwitchRow } from './ui'

type Keys = 'ask_person' | 'below_floor' | 'missing_area' | 'complaint' | 'order_above_amount' | 'agent_unsure'

const RULES: { key: Keys; title: string; description: string }[] = [
  { key: 'ask_person', title: 'Customer asks for a person', description: 'Hand over when they ask to speak with a human.' },
  { key: 'below_floor', title: 'Price below floor', description: 'Hand over when a customer offers less than your floor price.' },
  { key: 'missing_area', title: 'Area not covered', description: 'Hand over when their delivery area is not in your list.' },
  { key: 'complaint', title: 'Complaint or angry customer', description: 'Hand over when the customer is upset or complaining.' },
  { key: 'order_above_amount', title: 'Order above an amount', description: 'Hand over large orders for your personal review.' },
  { key: 'agent_unsure', title: 'Agent unsure', description: 'Hand over when the assistant does not have a confident answer.' },
]

const enabled = (rules: HandoffRules, key: Keys) => key === 'missing_area' ? rules.missing_area === true : rules[key] === true

export function Handoff({ settings, onSaved, onToast }: { settings: ShopSettings; onSaved: (s: ShopSettings) => void; onToast: (m: string) => void }) {
  const [rules, setRules] = useState<Record<Keys, boolean>>(() => ({
    ask_person: enabled(settings.handoff_rules, 'ask_person'),
    below_floor: enabled(settings.handoff_rules, 'below_floor'),
    missing_area: enabled(settings.handoff_rules, 'missing_area'),
    complaint: enabled(settings.handoff_rules, 'complaint'),
    order_above_amount: enabled(settings.handoff_rules, 'order_above_amount'),
    agent_unsure: enabled(settings.handoff_rules, 'agent_unsure'),
  }))
  const [amount, setAmount] = useState(String(settings.handoff_rules.handoff_amount ?? 100000))
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const patch: HandoffRules = {
        ask_person: rules.ask_person,
        below_floor: rules.below_floor,
        missing_area: rules.missing_area,
        complaint: rules.complaint,
        order_above_amount: rules.order_above_amount,
        agent_unsure: rules.agent_unsure,
        handoff_amount: Number(amount) || 0,
      }
      const res = await settingsApi.update({ handoff_rules: patch, handoff_on_missing_area: rules.missing_area })
      onSaved(res.settings)
      onToast('Handoff rules saved.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save handoff rules.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Panel title="When should the assistant hand over?" subtitle="Your assistant stops selling and asks you to step in for these situations.">
        <div className="space-y-3">
          {RULES.map((rule) => (
            <SwitchRow
              key={rule.key}
              title={rule.title}
              description={rule.description}
              checked={rules[rule.key]}
              onChange={(v) => setRules((r) => ({ ...r, [rule.key]: v }))}
            />
          ))}
          {rules.order_above_amount && (
            <div className="sm:max-w-xs">
              <Label htmlFor="handoff-amount">Hand over orders above (₦)</Label>
              <input id="handoff-amount" type="number" min="0" step="100" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass()} />
            </div>
          )}
        </div>
      </Panel>
      <div className="flex justify-end"><SaveButton saving={saving} /></div>
    </form>
  )
}

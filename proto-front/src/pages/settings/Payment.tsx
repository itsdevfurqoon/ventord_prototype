import { useState, type FormEvent } from 'react'
import { settingsApi, type ShopSettings } from '../../lib/laneAApi'
import { ErrorText, inputClass, Label, Panel, SaveButton } from './ui'

type Errors = { account_number?: string }

export function Payment({ settings, onSaved, onToast }: { settings: ShopSettings; onSaved: (s: ShopSettings) => void; onToast: (m: string) => void }) {
  const [bank, setBank] = useState(settings.bank_name ?? '')
  const [accountName, setAccountName] = useState(settings.account_name ?? '')
  const [accountNumber, setAccountNumber] = useState(settings.account_number ?? '')
  const [mode, setMode] = useState<'bank' | 'monnify'>(settings.payment_mode)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const number = accountNumber.trim()
    if (number && !/^\d{10}$/.test(number)) {
      setErrors({ account_number: 'Account number must be 10 digits.' })
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const res = await settingsApi.update({ bank_name: bank.trim() || null, account_name: accountName.trim() || null, account_number: number || null, payment_mode: mode })
      onSaved(res.settings)
      onToast('Payment settings saved.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save payment settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Panel title="How customers pay" subtitle="These details appear in the payment instructions your assistant sends.">
        <div>
          <Label>Payment mode</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['bank', 'monnify'] as const).map((value) => (
              <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition ${mode === value ? 'border-brand-500 bg-brand-50 text-brand-800 ring-4 ring-brand-100' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                <input type="radio" name="payment_mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="accent-brand-600" />
                {value === 'bank' ? 'Bank transfer' : 'Monnify'}
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="bank">Bank name</Label>
            <input id="bank" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="e.g. OPay" className={inputClass()} />
          </div>
          <div>
            <Label htmlFor="account-name">Account name</Label>
            <input id="account-name" value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the account" className={inputClass()} />
          </div>
        </div>
        <div className="sm:max-w-xs">
          <Label htmlFor="account-number">Account number</Label>
          <input id="account-number" inputMode="numeric" value={accountNumber} onChange={(e) => { setAccountNumber(e.target.value); setErrors({}) }} placeholder="10 digits" maxLength={10} className={inputClass(errors.account_number)} />
          <ErrorText message={errors.account_number} />
        </div>
      </Panel>
      <div className="flex justify-end"><SaveButton saving={saving} /></div>
    </form>
  )
}

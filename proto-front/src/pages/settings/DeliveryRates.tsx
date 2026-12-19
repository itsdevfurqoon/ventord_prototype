import { useState, type FormEvent } from 'react'
import { settingsApi, type ShopSettings } from '../../lib/laneAApi'
import { inputClass, Label, Panel, SaveButton, SwitchRow } from './ui'

type Address = NonNullable<ShopSettings['pickup_address']>

export function DeliveryRates({ settings, onSaved, onToast }: { settings: ShopSettings; onSaved: (s: ShopSettings) => void; onToast: (m: string) => void }) {
  const [address, setAddress] = useState<Address>({
    line1: settings.pickup_address?.line1 ?? '',
    city: settings.pickup_address?.city ?? '',
    state: settings.pickup_address?.state ?? '',
    country: settings.pickup_address?.country ?? 'Nigeria',
  })
  const [weight, setWeight] = useState(String(settings.parcel_weight_kg ?? 1))
  const [length, setLength] = useState(String(settings.parcel_length_cm ?? 30))
  const [width, setWidth] = useState(String(settings.parcel_width_cm ?? 20))
  const [height, setHeight] = useState(String(settings.parcel_height_cm ?? 10))
  const [live, setLive] = useState(settings.use_live_rates)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await settingsApi.update({
        pickup_address: Object.values(address).some((v) => v?.trim()) ? address : null,
        parcel_weight_kg: Number(weight) || 0,
        parcel_length_cm: Number(length) || 0,
        parcel_width_cm: Number(width) || 0,
        parcel_height_cm: Number(height) || 0,
        use_live_rates: live,
      })
      onSaved(res.settings)
      onToast('Delivery settings saved.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save delivery settings.')
    } finally {
      setSaving(false)
    }
  }

  const set = (key: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => setAddress((a) => ({ ...a, [key]: e.target.value }))

  return (
    <form onSubmit={submit} className="space-y-5">
      <Panel title="Pickup address" subtitle="Where couriers collect orders from you.">
        <div>
          <Label htmlFor="line1">Street address</Label>
          <input id="line1" value={address.line1 ?? ''} onChange={set('line1')} placeholder="Shop or street address" className={inputClass()} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="city">City</Label><input id="city" value={address.city ?? ''} onChange={set('city')} placeholder="Ilorin" className={inputClass()} /></div>
          <div><Label htmlFor="state">State</Label><input id="state" value={address.state ?? ''} onChange={set('state')} placeholder="Kwara" className={inputClass()} /></div>
          <div><Label htmlFor="country">Country</Label><input id="country" value={address.country ?? ''} onChange={set('country')} className={inputClass()} /></div>
        </div>
      </Panel>

      <Panel title="Default parcel details" subtitle="Used when requesting a live courier rate.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><Label htmlFor="weight">Weight (kg)</Label><input id="weight" type="number" min="0" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputClass()} /></div>
          <div><Label htmlFor="length">Length (cm)</Label><input id="length" type="number" min="0" step="0.1" value={length} onChange={(e) => setLength(e.target.value)} className={inputClass()} /></div>
          <div><Label htmlFor="width">Width (cm)</Label><input id="width" type="number" min="0" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} className={inputClass()} /></div>
          <div><Label htmlFor="height">Height (cm)</Label><input id="height" type="number" min="0" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className={inputClass()} /></div>
        </div>
      </Panel>

      <Panel title="Courier rates" subtitle="Optional live pricing from your delivery provider.">
        <SwitchRow title="Use live courier rates" description="Off by default. We fall back to your area fees if anything fails." checked={live} onChange={setLive} />
      </Panel>

      <div className="flex justify-end"><SaveButton saving={saving} /></div>
    </form>
  )
}

import { useState, type FormEvent } from 'react'
import { settingsApi, type ShopSettings } from '../../lib/laneAApi'
import { ErrorText, inputClass, Label, Panel, SaveButton } from './ui'

export function Shop({ settings, onSaved, onToast }: { settings: ShopSettings; onSaved: (s: ShopSettings) => void; onToast: (m: string) => void }) {
  const [name, setName] = useState(settings.shop_name ?? '')
  const [description, setDescription] = useState(settings.description ?? '')
  const [hours, setHours] = useState(settings.business_hours ?? '')
  const [phone, setPhone] = useState(settings.seller_phone ?? '')
  const [errors, setErrors] = useState<{ phone?: string }>({})
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (phone && !/^[+\d][\d\s-]{6,19}$/.test(phone.trim())) {
      setErrors({ phone: 'Enter a phone number in international format.' })
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const res = await settingsApi.update({
        shop_name: name.trim() || null,
        description: description.trim() || null,
        business_hours: hours.trim() || null,
        seller_phone: phone.trim() || null,
      })
      onSaved(res.settings)
      onToast('Shop details saved.')
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save shop details.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Panel title="Shop details" subtitle="These details are used by your assistant and the buyer catalog.">
        <div>
          <Label htmlFor="shop-name">Shop name</Label>
          <input id="shop-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your shop name" className={inputClass()} />
        </div>
        <div>
          <Label htmlFor="shop-description">Description</Label>
          <textarea id="shop-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What do you sell?" className={inputClass()} />
        </div>
        <div>
          <Label htmlFor="hours">Business hours</Label>
          <input id="hours" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Mon-Sat 9:00 AM - 7:00 PM" className={inputClass()} />
        </div>
        <div className="sm:max-w-sm">
          <Label htmlFor="seller-phone" hint="Only this number can use the seller assistant.">Seller phone</Label>
          <input id="seller-phone" type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErrors({}) }} placeholder="+2348012345678" className={inputClass(errors.phone)} />
          <ErrorText message={errors.phone} />
        </div>
        <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900 ring-1 ring-brand-100">Only this number can use the seller assistant.</p>
      </Panel>
      <div className="flex justify-end"><SaveButton saving={saving} /></div>
    </form>
  )
}

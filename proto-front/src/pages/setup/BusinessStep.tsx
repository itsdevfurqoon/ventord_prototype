import { Field } from '../../components/Field'
import { ImageUpload } from '../../components/ImageUpload'
import { NICHES, type DayHours, type SetupData } from './types'

type Props = {
  data: SetupData
  logo: File | null
  onLogo: (f: File | null) => void
  onChange: (patch: Partial<SetupData>) => void
}

export function BusinessStep({ data, logo, onLogo, onChange }: Props) {
  function toggleNiche(n: string) {
    const has = data.niches.includes(n)
    onChange({ niches: has ? data.niches.filter((x) => x !== n) : [...data.niches, n] })
  }

  function updateDay(i: number, patch: Partial<DayHours>) {
    onChange({ hours: data.hours.map((h, idx) => (idx === i ? { ...h, ...patch } : h)) })
  }

  return (
    <div className="space-y-6">
      <ImageUpload
        label="Business logo"
        hint="PNG, JPG or WebP, up to 2 MB. Optional."
        file={logo}
        onChange={onLogo}
        fallback="🏪"
      />
      <Field label="Business name" name="name" icon="store" required placeholder="e.g. Bisi Styles" value={data.name} onChange={(e) => onChange({ name: e.target.value })} />
      <Field label="Phone / WhatsApp number" name="phone" type="tel" icon="phone" required placeholder="08012345678" value={data.phone} onChange={(e) => onChange({ phone: e.target.value })} />

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">What do you sell?</span>
        <div className="flex flex-wrap gap-2">
          {NICHES.map((n) => {
            const active = data.niches.includes(n)
            return (
              <button
                key={n}
                type="button"
                aria-pressed={active}
                onClick={() => toggleNiche(n)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {n}
              </button>
            )
          })}
        </div>
      </div>

      <Field label="Shop address" name="address" icon="pin" autoComplete="street-address" placeholder="e.g. 12 Ahmadu Bello Way, Ilorin" value={data.address} onChange={(e) => onChange({ address: e.target.value })} />

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Days and times you’re available</span>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {data.hours.map((h, i) => (
            <div key={h.day} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5">
              <label className="flex w-32 items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={h.open} onChange={(e) => updateDay(i, { open: e.target.checked })} className="h-4 w-4 accent-brand-600" />
                {h.day}
              </label>
              {h.open ? (
                <div className="flex items-center gap-2 text-sm">
                  <input type="time" aria-label={`${h.day} opens`} value={h.from} onChange={(e) => updateDay(i, { from: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1" />
                  <span className="text-slate-400">to</span>
                  <input type="time" aria-label={`${h.day} closes`} value={h.to} onChange={(e) => updateDay(i, { to: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1" />
                </div>
              ) : (
                <span className="text-sm text-slate-400">Closed</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

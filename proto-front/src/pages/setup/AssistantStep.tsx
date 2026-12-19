import { Field } from '../../components/Field'
import { ImageUpload } from '../../components/ImageUpload'
import { TONES, type SetupData, type Tone } from './types'

type Props = {
  data: SetupData
  image: File | null
  onImage: (f: File | null) => void
  onChange: (patch: Partial<SetupData>) => void
}

const GREETINGS: Record<Tone, (assistant: string, business: string) => string> = {
  friendly: (a, b) => `Hi there! 😊 I'm ${a} from ${b}. What can I help you find today?`,
  professional: (a, b) => `Good day. I'm ${a}, the virtual assistant for ${b}. How may I assist you?`,
  playful: (a, b) => `Heyyy! ✨ ${a} here from ${b}. Ready to find something you'll love?`,
}

export function AssistantStep({ data, image, onImage, onChange }: Props) {
  const assistant = data.assistantName.trim() || 'your assistant'
  const business = data.name.trim() || 'your shop'

  return (
    <div className="space-y-6">
      <ImageUpload
        label="Assistant image"
        hint="A friendly face or mascot. Optional."
        file={image}
        onChange={onImage}
        shape="round"
        fallback="🤖"
      />
      <Field label="Assistant name" name="assistantName" icon="bot" required placeholder="e.g. Bisi" value={data.assistantName} onChange={(e) => onChange({ assistantName: e.target.value })} />

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Tone</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {TONES.map((t) => {
            const active = data.tone === t.value
            return (
              <label
                key={t.value}
                className={`cursor-pointer rounded-xl border p-3.5 transition ${
                  active ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-300 hover:bg-slate-50'
                }`}
              >
                <input type="radio" name="tone" value={t.value} checked={active} onChange={() => onChange({ tone: t.value })} className="sr-only" />
                <span className="block text-sm font-semibold text-slate-900">{t.label}</span>
                <span className="mt-1 block text-xs text-slate-500">{t.hint}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="rounded-2xl bg-slate-50 p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Preview</p>
        <div className="flex items-start gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
            {assistant.charAt(0).toUpperCase()}
          </div>
          <div className="rounded-2xl rounded-tl-sm bg-white px-4 py-2.5 text-sm text-slate-800 shadow-sm">
            {GREETINGS[data.tone](assistant, business)}
          </div>
        </div>
      </div>
    </div>
  )
}

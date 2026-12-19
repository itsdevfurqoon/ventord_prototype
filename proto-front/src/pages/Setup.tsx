import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ErrorBox, SubmitButton } from '../components/Field'
import { Logo } from '../components/Logo'
import { ApiError, businessApi } from '../lib/api'
import { AssistantStep } from './setup/AssistantStep'
import { BusinessStep } from './setup/BusinessStep'
import { DEFAULT_HOURS, type SetupData } from './setup/types'

const STEPS = ['Your business', 'Your assistant']

export default function Setup() {
  const { markOnboarded, signOut } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [data, setData] = useState<SetupData>({
    name: '',
    phone: '',
    niches: [],
    address: '',
    hours: DEFAULT_HOURS,
    assistantName: '',
    tone: 'friendly',
  })
  const [logo, setLogo] = useState<File | null>(null)
  const [assistantImage, setAssistantImage] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const patch = (p: Partial<SetupData>) => setData((d) => ({ ...d, ...p }))

  function validateBusiness(): string {
    if (!data.name.trim()) return 'Please enter your business name.'
    if (!/^[+\d][\d\s-]{6,}$/.test(data.phone.trim())) return 'Please enter a valid phone number.'
    if (data.niches.length === 0) return 'Pick at least one thing you sell.'
    return ''
  }

  function next() {
    const msg = validateBusiness()
    setError(msg)
    if (!msg) setStep(1)
  }

  async function finish(e: FormEvent) {
    e.preventDefault()
    if (step === 0) return next()
    if (!data.assistantName.trim()) return setError('Give your assistant a name.')
    setError('')
    setLoading(true)
    try {
      const form = new FormData()
      form.append('data', JSON.stringify(data))
      if (logo) form.append('logo', logo)
      if (assistantImage) form.append('assistantImage', assistantImage)
      await businessApi.saveSetup(form)
      markOnboarded()
      navigate('/app', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your setup.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-6">
          <Logo />
          <button onClick={signOut} className="text-sm font-semibold text-slate-500 hover:text-slate-800">Log out</button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-10">
        <ol className="mb-8 flex items-center gap-3" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${i <= step ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                {i + 1}
              </span>
              <span className={`text-sm font-medium ${i <= step ? 'text-slate-900' : 'text-slate-400'}`}>{label}</span>
              {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${step > i ? 'bg-brand-600' : 'bg-slate-200'}`} />}
            </li>
          ))}
        </ol>

        <form onSubmit={finish} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {step === 0 ? 'Tell us about your business' : 'Set up your assistant'}
          </h1>
          <p className="mb-6 mt-1 text-slate-500">
            {step === 0 ? 'Customers will see these details.' : 'This is who your customers will chat with.'}
          </p>

          <div className="space-y-6">
            {error && <ErrorBox message={error} />}
            {step === 0 ? (
              <BusinessStep data={data} logo={logo} onLogo={setLogo} onChange={patch} />
            ) : (
              <AssistantStep data={data} image={assistantImage} onImage={setAssistantImage} onChange={patch} />
            )}
          </div>

          <div className="mt-8 flex items-center gap-3">
            {step === 1 && (
              <button type="button" onClick={() => { setError(''); setStep(0) }} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">
                Back
              </button>
            )}
            <div className="flex-1">
              <SubmitButton loading={loading}>{step === 0 ? 'Continue' : 'Finish setup'}</SubmitButton>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}

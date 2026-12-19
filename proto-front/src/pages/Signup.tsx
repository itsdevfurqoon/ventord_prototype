import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorBox, Field, SubmitButton } from '../components/Field'
import { ApiError, authApi } from '../lib/api'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [resendMsg, setResendMsg] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setLoading(true)
    try {
      await authApi.signup({ name: name.trim(), email: email.trim(), password })
      setSentTo(email.trim())
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create your account.')
    } finally {
      setLoading(false)
    }
  }

  async function resend() {
    if (!sentTo) return
    setResendMsg('')
    try {
      await authApi.resend(sentTo)
      setResendMsg('Email sent again.')
    } catch (err) {
      setResendMsg(err instanceof ApiError ? err.message : 'Could not resend the email.')
    }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle="One more step to activate your account.">
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5 text-sm text-slate-700">
          <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </div>
          We sent a confirmation link to <strong className="text-slate-900">{sentTo}</strong>. Click it to
          confirm your email, then log in.
        </div>
        <p className="mt-5 text-sm text-slate-600">
          Didn’t get it?{' '}
          <button type="button" onClick={resend} className="font-semibold text-brand-700 hover:underline">
            Resend email
          </button>
          {resendMsg && <span className="ml-2 text-slate-500">{resendMsg}</span>}
        </p>
        <Link to="/login" className="mt-6 block w-full rounded-xl bg-brand-600 px-4 py-2.5 text-center font-semibold text-white shadow-sm transition hover:bg-brand-700">
          Go to log in
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Create your account" subtitle="Set up your shop assistant in minutes.">
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <ErrorBox message={error} />}
        <Field label="Your name" name="name" icon="user" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Email" name="email" type="email" icon="mail" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" name="password" type="password" icon="lock" autoComplete="new-password" required hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Confirm password" name="confirm" type="password" icon="lock" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <SubmitButton loading={loading}>Create account</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link>
      </p>
    </AuthLayout>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { AuthLayout } from '../components/AuthLayout'
import { ErrorBox, Field, SubmitButton } from '../components/Field'
import { ApiError, authApi } from '../lib/api'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [resent, setResent] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setUnconfirmed(false)
    setResent(false)
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate('/app', { replace: true })
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null
      setError(apiErr?.message ?? 'Could not log in. Please try again.')
      setUnconfirmed(apiErr?.code === 'email_not_confirmed')
    } finally {
      setLoading(false)
    }
  }

  async function resend() {
    try {
      await authApi.resend(email.trim())
      setResent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the email.')
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to manage your shop assistant.">
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <ErrorBox message={error} />}
        {unconfirmed && (
          <p className="text-sm text-slate-600">
            {resent ? (
              'Confirmation email sent. Check your inbox.'
            ) : (
              <button type="button" onClick={resend} className="font-semibold text-brand-700 hover:underline">
                Resend confirmation email
              </button>
            )}
          </p>
        )}
        <Field label="Email" name="email" type="email" icon="mail" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" name="password" type="password" icon="lock" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <SubmitButton loading={loading}>Log in</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        New here?{' '}
        <Link to="/signup" className="font-semibold text-brand-700 hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  )
}

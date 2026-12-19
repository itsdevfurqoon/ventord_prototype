import { Router } from 'express'
import { z } from 'zod'
import { env } from '../env.js'
import { HttpError, parse } from '../lib/errors.js'
import { admin, authClient } from '../agent/supabase.js'
import { requireAuth, type AuthedRequest } from '../middleware/auth.js'

export const authRouter = Router()

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'))

const signupBody = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters.').max(72),
})
const loginBody = z.object({ email, password: z.string().min(1, 'Enter your password.') })
const resendBody = z.object({ email })

// After confirming their email, users land on the login page.
const redirectTo = `${env.FRONTEND_URL.replace(/\/$/, '')}/login`

// onboarded = the user has finished the setup wizard (a businesses row exists).
async function toUser(user: { id: string; email?: string | undefined; user_metadata?: Record<string, unknown> | undefined }) {
  const { data, error } = await admin.from('businesses').select('id').eq('owner_id', user.id).maybeSingle()
  if (error) throw new HttpError(500, 'Could not load your account.')
  const name = user.user_metadata?.name
  return {
    id: user.id,
    email: user.email ?? '',
    ...(typeof name === 'string' ? { name } : {}),
    onboarded: Boolean(data),
  }
}

authRouter.post('/signup', async (req, res) => {
  const body = parse(signupBody, req.body)
  const { error } = await authClient().auth.signUp({
    email: body.email,
    password: body.password,
    options: { data: { name: body.name }, emailRedirectTo: redirectTo },
  })
  if (error) {
    if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
      throw new HttpError(429, 'Too many attempts. Please wait a minute and try again.')
    }
    if (error.code === 'weak_password') throw new HttpError(400, 'That password is too weak. Try a longer one.')
    throw new HttpError(400, error.message)
  }
  // Same response whether or not the email already exists, so we don't reveal who has an account.
  res.status(201).json({ message: 'Check your email to confirm your account.' })
})

authRouter.post('/login', async (req, res) => {
  const body = parse(loginBody, req.body)
  const { data, error } = await authClient().auth.signInWithPassword(body)
  if (error || !data.session) {
    if (error?.code === 'email_not_confirmed') {
      throw new HttpError(403, 'Please confirm your email first. Check your inbox.', 'email_not_confirmed')
    }
    throw new HttpError(401, 'Incorrect email or password.', 'invalid_credentials')
  }
  res.json({ token: data.session.access_token, user: await toUser(data.user) })
})

authRouter.post('/resend-confirmation', async (req, res) => {
  const body = parse(resendBody, req.body)
  const { error } = await authClient().auth.resend({
    type: 'signup',
    email: body.email,
    options: { emailRedirectTo: redirectTo },
  })
  if (error?.status === 429 || error?.code === 'over_email_send_rate_limit') {
    throw new HttpError(429, 'Please wait a minute before asking for another email.')
  }
  // Generic reply on purpose, so this can't be used to check which emails are registered.
  res.json({ message: 'If that email needs confirming, we just sent a new link.' })
})

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await toUser((req as AuthedRequest).user) })
})

import type { NextFunction, Request, Response } from 'express'
import type { User } from '@supabase/supabase-js'
import { HttpError } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'

export type AuthedRequest = Request & { user: User }

// The verified user's id. Only call this on routes behind requireAuth.
export const userIdOf = (req: Request): string => (req as unknown as AuthedRequest).user.id

// Requires "Authorization: Bearer <access token>" and attaches the verified user.
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) throw new HttpError(401, 'Please log in to continue.', 'unauthorized')

  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) throw new HttpError(401, 'Your session has expired. Please log in again.', 'unauthorized')

  ;(req as AuthedRequest).user = data.user
  next()
}

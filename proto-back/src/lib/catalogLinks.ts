import { randomBytes } from 'node:crypto'
import { admin } from '../agent/supabase.js'
import { HttpError } from './errors.js'

function token() {
  return randomBytes(24).toString('hex') // 48 chars
}

export async function createCatalogLink(input: { businessId: string; query?: string; ttlMinutes?: number }) {
  const value = token()
  const ttl = Math.max(1, Math.min(60, Math.round(input.ttlMinutes ?? 15)))
  const expiresAt = new Date(Date.now() + ttl * 60_000).toISOString()
  const { data, error } = await admin
    .from('catalog_links')
    .insert({ business_id: input.businessId, token: value, query: (input.query ?? '').trim().slice(0, 200), expires_at: expiresAt })
    .select('token, query, expires_at')
    .single()
  if (error || !data) throw new HttpError(500, 'Could not create catalog link.')
  return { token: String(data.token), query: String(data.query ?? ''), expires_at: String(data.expires_at) }
}

export async function getCatalogLink(tokenValue: string) {
  if (!/^[a-f0-9]{48}$/.test(tokenValue)) return null
  const { data, error } = await admin
    .from('catalog_links')
    .select('token, business_id, query, expires_at, created_at')
    .eq('token', tokenValue)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not load this link.')
  return data as { token: string; business_id: string; query: string; expires_at: string; created_at: string } | null
}

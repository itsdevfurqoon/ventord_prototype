import { createClient } from '@supabase/supabase-js'
import { env } from '../env.js'

const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
}

// Full access (bypasses RLS). Server-side only: used for database and storage work.
export const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options)

// A fresh anon client per call for signup/login, so sessions never leak between requests.
export const authClient = () => createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options)

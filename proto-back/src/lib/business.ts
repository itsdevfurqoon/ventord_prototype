import { HttpError } from './errors.js'
import { admin } from '../agent/supabase.js'

// Finds the signed-in owner's business. Every data route uses this id to scope its queries,
// so one vendor can never read or change another vendor's rows.
export async function getBusinessId(userId: string): Promise<string> {
  const { data, error } = await admin.from('businesses').select('id').eq('owner_id', userId).maybeSingle()
  if (error) throw new HttpError(500, 'Could not load your business.')
  if (!data) throw new HttpError(403, 'Finish setting up your business first.', 'no_business')
  return data.id as string
}

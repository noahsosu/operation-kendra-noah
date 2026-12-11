import { readSession } from '../lib/platformAuth'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export async function loadCustomerExperienceResults(experienceId) {
  const session = readSession()
  if (!session?.access_token) throw new Error('Please log in to view your experience results.')
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('The platform database is not configured yet.')

  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_customer_experience_results`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_experience_id: experienceId }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.message || data?.details || 'These results could not be loaded.')
  }
  if (!data || typeof data !== 'object' || !data.experience) {
    throw new Error('This experience has not been published or does not belong to your account.')
  }
  return data
}

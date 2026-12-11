const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

function requirePublicConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('This experience is not available yet. The platform connection has not been configured.')
  }
}

// M10 will provide these two SECURITY DEFINER RPC functions. The public
// function must return only published, recipient-safe fields and questions.
// The submit function must validate the token, validate answer IDs, enforce
// submission limits and write the response without exposing owner data.
async function callPublicRpc(name, payload) {
  requirePublicConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = data?.message || data?.details || 'This experience could not be loaded.'
    throw new Error(message)
  }
  return data
}

export async function loadPublishedExperience(publicToken) {
  if (!publicToken || typeof publicToken !== 'string' || publicToken.length > 160) {
    throw new Error('This experience link is invalid.')
  }
  const data = await callPublicRpc('get_public_experience', { p_public_token: publicToken })
  if (!data || typeof data !== 'object' || !data.id || !Array.isArray(data.questions)) {
    throw new Error('This experience link is invalid, unpublished or no longer available.')
  }
  return data
}

export async function submitPublicExperienceResponse(publicToken, answers, finalResponse = null) {
  if (!publicToken || typeof publicToken !== 'string') throw new Error('This experience link is invalid.')
  return callPublicRpc('submit_recipient_response', {
    p_public_token: publicToken,
    p_answers: answers,
    p_final_response: finalResponse,
  })
}

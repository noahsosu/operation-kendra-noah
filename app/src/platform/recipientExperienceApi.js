const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

function requirePublicConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('This experience is not available yet. The platform connection has not been configured.')
  }
}

// The platform migration defines these SECURITY DEFINER RPC functions.
// The public function returns only published, recipient-safe fields and
// questions. The submit function validates the token and answer IDs before
// writing a response without exposing owner data.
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

export async function submitPublicExperienceResponse(publicToken, answers, finalResponse = null, respondentName = '') {
  if (!publicToken || typeof publicToken !== 'string') throw new Error('This experience link is invalid.')
  if (respondentName.trim()) {
    return callPublicRpc('submit_group_recipient_response', {
      p_public_token: publicToken,
      p_answers: answers,
      p_final_response: finalResponse,
      p_respondent_name: respondentName.trim(),
    })
  }
  return callPublicRpc('submit_recipient_response', {
    p_public_token: publicToken,
    p_answers: answers,
    p_final_response: finalResponse,
  })
}

export async function updatePublicExperienceFinalResponse(publicToken, responseId, finalResponse) {
  if (!publicToken || typeof publicToken !== 'string') throw new Error('This experience link is invalid.')
  if (!responseId || typeof responseId !== 'string') throw new Error('The response reference is missing.')
  return callPublicRpc('update_recipient_final_response', {
    p_public_token: publicToken,
    p_response_id: responseId,
    p_final_response: finalResponse,
  })
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const SESSION_KEY = 'okn-admin-session'

export const isResponseStorageConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

function requireConfig() {
  if (!isResponseStorageConfigured) {
    throw new Error('Response storage is not configured yet.')
  }
}

async function request(path, { method = 'GET', body, token, prefer } = {}) {
  requireConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(detail || `Database request failed (${response.status}).`)
  }

  if (response.status === 204) return null
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

export async function saveSubmission({ id, answers, result }) {
  const answeredCount = Object.keys(answers || {}).length
  await request('submissions', {
    method: 'POST',
    body: { id, answers, result, answered_count: answeredCount },
    prefer: 'return=minimal',
  })
}

export async function saveFinalResponse(submissionId, choice) {
  if (!submissionId) throw new Error('The submission ID is missing.')
  await request('final_responses', {
    method: 'POST',
    body: { submission_id: submissionId, choice },
    prefer: 'return=minimal',
  })
}

export async function signInAdmin(email, password) {
  requireConfig()
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })

  const session = await response.json()
  if (!response.ok) {
    throw new Error(session.msg || session.message || 'Unable to sign in. Check your email and password.')
  }
  if (session.user?.app_metadata?.role !== 'admin') {
    throw new Error('This account does not have dashboard access.')
  }

  const safeSession = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: Date.now() + (session.expires_in || 3600) * 1000,
    email: session.user.email,
  }
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(safeSession))
  return safeSession
}

export function readAdminSession() {
  try {
    const session = JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || 'null')
    if (!session?.access_token || session.expires_at <= Date.now()) return null
    return session
  } catch {
    return null
  }
}

export function signOutAdmin() {
  window.sessionStorage.removeItem(SESSION_KEY)
}

async function adminRequest(path, session, options = {}) {
  if (!session?.access_token || session.expires_at <= Date.now()) {
    signOutAdmin()
    throw new Error('Your admin session expired. Please sign in again.')
  }
  return request(path, { ...options, token: session.access_token })
}

export async function loadAdminSubmissions(session) {
  const [submissions, finalResponses] = await Promise.all([
    adminRequest('submissions?select=*&order=created_at.desc', session),
    adminRequest('final_responses?select=*', session),
  ])

  const finalBySubmission = Object.fromEntries(
    finalResponses.map((response) => [response.submission_id, response]),
  )

  return submissions.map((submission) => ({
    ...submission,
    finalResponse: finalBySubmission[submission.id] || null,
  }))
}

export async function deleteAdminSubmission(id, session) {
  await adminRequest(`submissions?id=eq.${encodeURIComponent(id)}`, session, {
    method: 'DELETE',
    prefer: 'return=minimal',
  })
}

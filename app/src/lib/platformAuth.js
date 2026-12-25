const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const SESSION_KEY = 'connection-platform-auth-session'
const USERNAME_AUTH_URL = `${SUPABASE_URL}/functions/v1/username-auth`

export const isAuthConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

function requireConfig() {
  if (!isAuthConfigured) throw new Error('Supabase authentication is not configured. Add the public Supabase URL and anon key to the Vercel environment.')
}

function saveSession(session) {
  if (session?.access_token && session?.refresh_token) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      ...session,
      expires_at: Date.now() + (Number(session.expires_in) || 3600) * 1000,
    }))
  }
  window.dispatchEvent(new Event('connection-auth-change'))
}

export function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null')
    return session?.access_token && session?.refresh_token ? session : null
  } catch {
    return null
  }
}

async function authRequest(path, options = {}) {
  requireConfig()
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: options.method || 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = data.msg || data.message || data.error_description || data.error || 'Authentication request failed.'
    throw new Error(message)
  }
  return data
}

async function usernameAuthRequest(payload) {
  requireConfig()
  const response = await fetch(USERNAME_AUTH_URL, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 404) throw new Error('Username sign-in is not activated yet. The platform owner must deploy the username-auth function in Supabase.')
    throw new Error(data.error || 'Could not complete username sign-in.')
  }
  if (!data.access_token || !data.user) throw new Error('The authentication service did not return a valid account session.')
  saveSession(data)
  return data
}

export async function registerAccount({ name, username, password }) {
  return usernameAuthRequest({ action: 'register', name: name.trim(), username: username.trim(), password })
}

export async function loginAccount({ username, password }) {
  return usernameAuthRequest({ action: 'login', username: username.trim(), password })
}

export async function loginAdminAccount({ email, password }) {
  const data = await authRequest('token?grant_type=password', {
    body: { email: email.trim().toLowerCase(), password },
  })
  if (!data.access_token || !data.user) throw new Error('Supabase did not return a valid administrator session.')
  saveSession(data)
  return data
}

export async function refreshSession(session = readSession()) {
  if (!session?.refresh_token) return null
  try {
    const data = await authRequest('token?grant_type=refresh_token', {
      body: { refresh_token: session.refresh_token },
    })
    saveSession(data)
    return data
  } catch {
    clearSession()
    return null
  }
}

export async function getCurrentUser(session = readSession()) {
  if (!session?.access_token) return null

  // The password-token response already contains the authenticated user.
  // Use that locally for UI session restoration instead of immediately
  // calling /auth/v1/user. Safari can stop after the CORS preflight for that
  // cross-origin GET, which previously caused a valid session to be cleared.
  const expiresAt = Number(session.expires_at || 0)
  const needsRefresh = !session.user || !expiresAt || expiresAt <= Date.now() + 60_000

  if (!needsRefresh) return session.user

  const refreshed = await refreshSession(session)
  return refreshed?.user || null
}

export async function logoutAccount() {
  const session = readSession()
  if (session?.access_token && isAuthConfigured) {
    try {
      await authRequest('logout', { token: session.access_token })
    } catch {
      // Local session is cleared even if the remote revoke request is unavailable.
    }
  }
  clearSession()
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('connection-auth-change'))
}

export async function updateAccountName(name) {
  const session = readSession()
  if (!session?.access_token) throw new Error('Please sign in again.')
  const data = await authRequest('user', {
    method: 'PUT',
    token: session.access_token,
    body: { data: { ...session.user?.user_metadata, full_name: name.trim() } },
  })
  return data
}

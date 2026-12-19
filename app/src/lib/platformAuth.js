const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const SESSION_KEY = 'connection-platform-auth-session'
const RECOVERY_VERIFIER_KEY = 'connection-password-recovery-verifier'

export const isAuthConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

function requireConfig() {
  if (!isAuthConfigured) throw new Error('Supabase authentication is not configured. Add the public Supabase URL and anon key to the Vercel environment.')
}

function saveSession(session) {
  if (session?.access_token && session?.refresh_token) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      ...session,
      expires_at: Date.now() + (Number(session.expires_in) || 3600) * 1000,
    }))
  }
  window.dispatchEvent(new Event('connection-auth-change'))
}

export function readSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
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

export async function registerAccount({ name, email, password }) {
  const data = await authRequest('signup', {
    body: { email: email.trim().toLowerCase(), password, data: { full_name: name.trim() } },
  })
  if (data.access_token && data.user?.email_confirmed_at) saveSession(data)
  else if (data.access_token) data.access_token = null
  return data
}

function encodeBase64Url(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_')
}

export async function requestPasswordReset(email) {
  const verifierBytes = crypto.getRandomValues(new Uint8Array(64))
  const verifier = encodeBase64Url(verifierBytes)
  const challengeBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const challenge = encodeBase64Url(new Uint8Array(challengeBytes))
  sessionStorage.setItem(RECOVERY_VERIFIER_KEY, verifier)
  try {
    return await authRequest(`recover?redirect_to=${encodeURIComponent(`${window.location.origin}/reset-password`)}`, {
      body: {
        email: email.trim().toLowerCase(),
        code_challenge: challenge,
        code_challenge_method: 's256',
      },
    })
  } catch (error) {
    sessionStorage.removeItem(RECOVERY_VERIFIER_KEY)
    throw error
  }
}

export async function completePasswordRecovery() {
  const code = new URLSearchParams(window.location.search).get('code')
  if (!code) return null
  const verifier = sessionStorage.getItem(RECOVERY_VERIFIER_KEY)
  if (!verifier) throw new Error('This password reset link was opened in a different browser or device. Request a new link here.')
  const data = await authRequest('token?grant_type=pkce', {
    body: { auth_code: code, code_verifier: verifier },
  })
  if (!data.access_token || !data.user) throw new Error('The password reset link could not be verified. Request a new one.')
  saveSession(data)
  sessionStorage.removeItem(RECOVERY_VERIFIER_KEY)
  return data
}

export async function updateAccountPassword(password, accessToken) {
  if (typeof password !== 'string' || password.length < 8) throw new Error('Use a password with at least eight characters.')
  if (!accessToken) throw new Error('This password reset link is invalid or has expired. Request a new one.')
  return authRequest('user', { method: 'PUT', token: accessToken, body: { password } })
}

export async function loginAccount({ email, password }) {
  const data = await authRequest('token?grant_type=password', {
    body: { email: email.trim().toLowerCase(), password },
  })
  if (!data.access_token || !data.user) throw new Error('Supabase did not return a valid account session.')
  if (!data.user.email_confirmed_at) throw new Error('Please verify your email address before signing in. Check your inbox for the confirmation link.')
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
  try {
    const data = await authRequest('user', { method: 'GET', token: session.access_token })
    if (!data.email_confirmed_at) { clearSession(); return null }
    return data
  } catch {
    if (session.expires_at && session.expires_at < Date.now()) {
      const refreshed = await refreshSession(session)
      if (refreshed?.access_token) return getCurrentUser(refreshed)
    }
    clearSession()
    return null
  }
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
  sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('connection-auth-change'))
}

export async function updateAccountName(name) {
  const session = readSession()
  if (!session?.access_token) throw new Error('Please sign in again.')
  const data = await authRequest('user', {
    method: 'PUT',
    token: session.access_token,
    body: { data: { full_name: name.trim() } },
  })
  return data
}

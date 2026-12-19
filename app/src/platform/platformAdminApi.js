import { isAuthConfigured } from '../lib/platformAuth'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export function isPlatformAdmin(user) {
  return user?.app_metadata?.role === 'admin'
}

async function adminRpc(name, payload, accessToken) {
  if (!isAuthConfigured || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('The platform database is not configured yet.')
  }
  if (!accessToken) throw new Error('Your administrator session has expired. Please sign in again.')
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.message || data?.details || 'The administrator request failed.')
  return data
}

// Each SECURITY DEFINER RPC independently verifies the authenticated
// app-metadata administrator role; the UI role check is not a security boundary.
export function loadPlatformAdminOverview(accessToken) {
  return adminRpc('get_platform_admin_overview', {}, accessToken)
}

export function reviewQuestionSuggestion(suggestionId, status, accessToken) {
  return adminRpc('review_platform_question_suggestion', {
    p_suggestion_id: suggestionId,
    p_status: status,
  }, accessToken)
}

export function reviewPlatformReport(reportId, status, accessToken) {
  return adminRpc('review_platform_report', {
    p_report_id: reportId,
    p_status: status,
  }, accessToken)
}

export function setCustomerAccountStatus(userId, suspended, accessToken) {
  return adminRpc('set_customer_account_status', {
    p_user_id: userId,
    p_suspended: suspended,
  }, accessToken)
}

export function savePlatformQuestion(question, accessToken) {
  return adminRpc('upsert_platform_question', { p_question: question }, accessToken)
}

export function deletePlatformQuestion(questionId, accessToken) {
  return adminRpc('delete_platform_question', { p_question_id: questionId }, accessToken)
}

export function savePlatformSettings(settings, accessToken) {
  return adminRpc('update_platform_settings', { p_settings: settings }, accessToken)
}

export function loadPlatformBillingSettings(accessToken) {
  return adminRpc('get_platform_billing_settings', {}, accessToken)
}

export function savePlatformBillingSettings({ paymentsEnabled, slotPriceKobo }, accessToken) {
  return adminRpc('update_platform_billing_settings', {
    p_payments_enabled: Boolean(paymentsEnabled),
    p_slot_price_kobo: Math.round(Number(slotPriceKobo) || 0),
  }, accessToken)
}

export function seedPlatformQuestionLibrary(questions, accessToken) {
  return adminRpc('seed_platform_question_library', { p_questions: questions }, accessToken)
}

export function archivePlatformExperience(experienceId, accessToken) {
  return adminRpc('archive_platform_experience', { p_experience_id: experienceId }, accessToken)
}

export function loadPlatformAdminExperienceDetail(experienceId, accessToken) {
  return adminRpc('get_platform_admin_experience_detail', { p_experience_id: experienceId }, accessToken)
}

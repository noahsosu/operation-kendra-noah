const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isCloudDataConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

function requireCloudConfig() {
  if (!isCloudDataConfigured) throw new Error('Cloud storage is not configured. Add the public Supabase URL and anon key.')
}

async function parseResponse(response) {
  const text = await response.text()
  const data = text ? (() => { try { return JSON.parse(text) } catch { return text } })() : null
  if (!response.ok) {
    const message = typeof data === 'string' ? data : data?.message || data?.error || data?.details || data?.hint
    throw new Error(message || `Supabase request failed (${response.status}).`)
  }
  return data
}

function authHeaders(session, extra = {}) {
  if (!session?.access_token) throw new Error('Please sign in again.')
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

export async function loadSharedQuestionLibrary() {
  requireCloudConfig()
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/platform_questions?select=id,category,prompt,measures,options,kevin_intro&is_active=eq.true&order=sort_order.asc`,
    { headers: { apikey: SUPABASE_ANON_KEY } },
  )
  const rows = await parseResponse(response)
  return Array.isArray(rows) ? rows.map((row) => ({
    id: row.id,
    category: row.category,
    prompt: row.prompt,
    measures: row.measures || '',
    options: row.options || [],
    ...(row.kevin_intro ? { kevinIntro: row.kevin_intro } : {}),
  })) : []
}

export async function getPublicPlatformSettings() {
  requireCloudConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_platform_public_settings`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: '{}',
  })
  return parseResponse(response)
}

export function mapExperienceRow(row) {
  const draftData = row.draft_data && typeof row.draft_data === 'object' ? row.draft_data : {}
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    publicToken: row.public_token,
    experienceMode: row.experience_mode || 'individual',
    participationOpen: row.participation_open !== false,
    responseCount: Array.isArray(row.recipient_responses) ? Number(row.recipient_responses[0]?.count || 0) : 0,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    data: {
      ...draftData,
      title: row.title,
      experienceMode: row.experience_mode || draftData.experienceMode || 'individual',
      creatorName: row.creator_name || '',
      otherName: row.recipient_name || '',
      direction: row.direction || 'I am asking someone',
      welcomeMessage: row.welcome_message || '',
      closingMessage: row.closing_message || '',
      theme: row.theme || 'rose',
      selectedIds: Array.isArray(draftData.selectedIds) ? draftData.selectedIds : (row.questions || []).map((question) => question.id),
      customQuestions: Array.isArray(draftData.customQuestions) ? draftData.customQuestions : [],
      questionSnapshots: Array.isArray(row.questions) ? row.questions : [],
      creatorAnswers: row.creator_answers || {},
      images: {
        ...(row.cover_image_url ? { cover: row.cover_image_url } : {}),
        ...(row.creator_image_url ? { creator: row.creator_image_url } : {}),
        ...(row.recipient_image_url ? { recipient: row.recipient_image_url } : {}),
      },
    },
  }
}

export async function loadCustomerExperiences(userId, session) {
  requireCloudConfig()
  const query = new URLSearchParams({
    select: '*,recipient_responses(count)',
    owner_id: `eq.${userId}`,
    order: 'updated_at.desc',
  })
  const response = await fetch(`${SUPABASE_URL}/rest/v1/experiences?${query}`, {
    headers: authHeaders(session),
  })
  const rows = await parseResponse(response)
  return Array.isArray(rows) ? rows.map(mapExperienceRow) : []
}

async function removeExperienceImage(userId, experienceId, slot, session) {
  const path = `${userId}/${experienceId}/${slot}.jpg`
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/experience-images`, {
    method: 'DELETE',
    headers: authHeaders(session),
    body: JSON.stringify({ prefixes: [path] }),
  })
  await parseResponse(response)
}

async function uploadExperienceImage(imageValue, userId, experienceId, slot, session, existingUrl) {
  if (!imageValue) {
    if (existingUrl) await removeExperienceImage(userId, experienceId, slot, session)
    return null
  }
  const isNewImage = imageValue.startsWith('data:image/')
  const isManagedImage = imageValue.startsWith(`${SUPABASE_URL}/storage/v1/object/public/experience-images/`)
  // Copy managed images when an experience is duplicated so deleting the
  // original cannot break the duplicate's image URLs.
  if (!isNewImage && !isManagedImage) return imageValue
  const blob = await fetch(imageValue).then((response) => {
    if (!response.ok) throw new Error('An experience image could not be read for storage.')
    return response.blob()
  })
  const path = `${userId}/${experienceId}/${slot}.jpg`
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/experience-images/${path}`, {
    method: 'POST',
    headers: authHeaders(session, { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }),
    body: blob,
  })
  await parseResponse(response)
  return `${SUPABASE_URL}/storage/v1/object/public/experience-images/${path}`
}

export async function saveCustomerExperience({ id, userId, draft, questions, session }) {
  requireCloudConfig()
  const row = {
    owner_id: userId,
    title: draft.title.trim(),
    creator_name: draft.creatorName || '',
    recipient_name: draft.otherName || '',
    direction: draft.direction || 'I am asking someone',
    welcome_message: draft.welcomeMessage || '',
    closing_message: draft.closingMessage || '',
    theme: draft.theme || 'rose',
    experience_mode: draft.experienceMode || 'individual',
    draft_data: {
      selectedIds: draft.selectedIds || [],
      customQuestions: draft.customQuestions || [],
    },
    questions,
    creator_answers: draft.creatorAnswers || {},
    status: 'draft',
  }
  const isExisting = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id || '')
  const endpoint = isExisting
    ? `${SUPABASE_URL}/rest/v1/experiences?id=eq.${encodeURIComponent(id)}`
    : `${SUPABASE_URL}/rest/v1/experiences`
  const response = await fetch(endpoint, {
    method: isExisting ? 'PATCH' : 'POST',
    headers: authHeaders(session, { Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  })
  const savedRows = await parseResponse(response)
  const saved = Array.isArray(savedRows) ? savedRows[0] : savedRows
  if (!saved?.id) throw new Error('Supabase did not return the saved experience.')

  const images = draft.images || {}
  try {
    const uploaded = {}
    uploaded.cover_image_url = await uploadExperienceImage(images.cover, userId, saved.id, 'cover', session, saved.cover_image_url)
    uploaded.creator_image_url = await uploadExperienceImage(images.creator, userId, saved.id, 'creator', session, saved.creator_image_url)
    uploaded.recipient_image_url = await uploadExperienceImage(images.recipient, userId, saved.id, 'recipient', session, saved.recipient_image_url)

    const imageUpdate = await fetch(`${SUPABASE_URL}/rest/v1/experiences?id=eq.${saved.id}`, {
      method: 'PATCH',
      headers: authHeaders(session, { Prefer: 'return=representation' }),
      body: JSON.stringify(uploaded),
    })
    const updatedRows = await parseResponse(imageUpdate)
    const updated = Array.isArray(updatedRows) ? updatedRows[0] : updatedRows
    if (!updated?.id) throw new Error('The experience image changes could not be saved.')
    return mapExperienceRow(updated)
  } catch (error) {
    // If a new cloud record could not finish saving, remove its partial
    // storage objects and row so a browser-only fallback does not leave an
    // orphaned or misleading cloud draft behind.
    if (!isExisting) {
      await Promise.all(['cover', 'creator', 'recipient'].map((slot) =>
        removeExperienceImage(userId, saved.id, slot, session).catch(() => {}),
      ))
      await fetch(`${SUPABASE_URL}/rest/v1/experiences?id=eq.${saved.id}`, {
        method: 'DELETE',
        headers: authHeaders(session, { Prefer: 'return=minimal' }),
      }).catch(() => {})
    }
    throw error
  }
}

export async function publishCustomerExperience(experienceId, session) {
  requireCloudConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/publish_customer_experience`, {
    method: 'POST',
    headers: authHeaders(session),
    body: JSON.stringify({ p_experience_id: experienceId }),
  })
  return parseResponse(response)
}

export async function deleteCustomerExperience(experienceId, userId, session, images = {}) {
  requireCloudConfig()
  await Promise.all(['cover', 'creator', 'recipient'].filter((slot) => images[slot]).map((slot) => removeExperienceImage(userId, experienceId, slot, session)))
  const response = await fetch(`${SUPABASE_URL}/rest/v1/experiences?id=eq.${encodeURIComponent(experienceId)}`, {
    method: 'DELETE',
    headers: authHeaders(session, { Prefer: 'return=minimal' }),
  })
  await parseResponse(response)
}

export async function submitQuestionSuggestion({ prompt, category, options }, session) {
  requireCloudConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/platform_question_suggestions`, {
    method: 'POST',
    headers: authHeaders(session, { Prefer: 'return=representation' }),
    body: JSON.stringify({ prompt, category, options }),
  })
  return parseResponse(response)
}

export async function createPlatformReport({ experienceId, reason, details }, session) {
  requireCloudConfig()
  const response = await fetch(`${SUPABASE_URL}/rest/v1/platform_reports`, {
    method: 'POST',
    headers: authHeaders(session, { Prefer: 'return=representation' }),
    body: JSON.stringify({ experience_id: experienceId || null, reason, details: details || '' }),
  })
  return parseResponse(response)
}

export async function loadCreatorSlotStatus(session) {
  requireCloudConfig()
  const response = await fetch(SUPABASE_URL + '/rest/v1/rpc/get_creator_slot_status', {
    method: 'POST', headers: authHeaders(session), body: '{}',
  })
  return parseResponse(response)
}

export async function createPaystackSlotCheckout(slots = 1, session = readSession()) {
  requireCloudConfig()
  const response = await fetch(SUPABASE_URL + '/functions/v1/paystack-slot-checkout', {
    method: 'POST',
    headers: authHeaders(session),
    body: JSON.stringify({ slots }),
  })
  return parseResponse(response)
}

export async function setExperienceParticipation(experienceId, isOpen, session) {
  requireCloudConfig()
  const response = await fetch(SUPABASE_URL + '/rest/v1/rpc/set_experience_participation', {
    method: 'POST', headers: authHeaders(session),
    body: JSON.stringify({ p_experience_id: experienceId, p_is_open: isOpen }),
  })
  return parseResponse(response)
}

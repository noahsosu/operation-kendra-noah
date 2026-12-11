import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('public recipient Supabase API', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://sample.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-anon-key')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('loads only the public experience RPC and does not send a bearer token', async () => {
    const experience = { id: 'experience-1', title: 'A small story', questions: [] }
    fetch.mockResolvedValue({ ok: true, json: async () => experience })
    const api = await import('./recipientExperienceApi')
    const result = await api.loadPublishedExperience('public-token-123')

    expect(result).toEqual(experience)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toContain('/rest/v1/rpc/get_public_experience')
    expect(options.headers).toEqual({ apikey: 'public-anon-key', 'Content-Type': 'application/json' })
    expect(JSON.parse(options.body)).toEqual({ p_public_token: 'public-token-123' })
  })

  it('submits answers and an optional final response through the public RPC', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ success: true }) })
    const api = await import('./recipientExperienceApi')
    const answers = { q1: 'q1-a' }
    await api.submitPublicExperienceResponse('public-token-123', answers, 'not_ready')

    const [url, options] = fetch.mock.calls[0]
    expect(url).toContain('/rest/v1/rpc/submit_recipient_response')
    expect(JSON.parse(options.body)).toEqual({
      p_public_token: 'public-token-123',
      p_answers: answers,
      p_final_response: 'not_ready',
    })
    expect(options.headers.Authorization).toBeUndefined()
  })

  it('rejects malformed public experience responses', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ id: 'missing-questions' }) })
    const api = await import('./recipientExperienceApi')
    await expect(api.loadPublishedExperience('public-token-123')).rejects.toThrow(/invalid, unpublished or no longer available/i)
  })
})

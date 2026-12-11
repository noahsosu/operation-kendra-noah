import { describe, expect, it } from 'vitest'
import { isPlatformAdmin } from './platformAdminApi'

describe('platform administrator role checks', () => {
  it('recognises only the server-issued app_metadata admin role', () => {
    expect(isPlatformAdmin({ app_metadata: { role: 'admin' } })).toBe(true)
    expect(isPlatformAdmin({ user_metadata: { role: 'admin' } })).toBe(false)
    expect(isPlatformAdmin({ app_metadata: { role: 'customer' } })).toBe(false)
    expect(isPlatformAdmin(null)).toBe(false)
  })
})

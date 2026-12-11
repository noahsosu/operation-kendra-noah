import { describe, expect, it } from 'vitest'
import { ACCEPTED_IMAGE_TYPES, MAX_SOURCE_IMAGE_BYTES, validateImageFile } from './imageUtils'

describe('experience image validation', () => {
  it('accepts supported image formats under the source size limit', () => {
    for (const type of ACCEPTED_IMAGE_TYPES) {
      expect(validateImageFile({ type, size: 1024 })).toBe('')
    }
  })

  it('rejects unsupported formats', () => {
    expect(validateImageFile({ type: 'image/gif', size: 1024 })).toMatch(/JPG, PNG or WebP/)
  })

  it('rejects files larger than 5 MB', () => {
    expect(validateImageFile({ type: 'image/jpeg', size: MAX_SOURCE_IMAGE_BYTES + 1 })).toMatch(/smaller than 5 MB/)
  })

  it('requires a selected file', () => {
    expect(validateImageFile(null)).toMatch(/Choose an image/)
  })
})

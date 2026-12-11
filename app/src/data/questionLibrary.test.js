import { describe, expect, it } from 'vitest'
import {
  ADDITIONAL_QUESTIONS,
  QUESTION_LIBRARY,
  QUESTION_LIBRARY_CATEGORIES,
} from './questionLibrary'
import { QUESTIONS as ORIGINAL_QUESTIONS } from './questions'

describe('shared question library', () => {
  it('preserves the original 12 questions as the first 12 library entries', () => {
    expect(QUESTION_LIBRARY.slice(0, 12)).toEqual(ORIGINAL_QUESTIONS)
    expect(ORIGINAL_QUESTIONS).toHaveLength(12)
  })

  it('contains exactly 30 shared questions with unique stable IDs', () => {
    expect(QUESTION_LIBRARY).toHaveLength(30)
    expect(new Set(QUESTION_LIBRARY.map((question) => question.id)).size).toBe(30)
  })

  it('provides 4 non-empty answer options for every shared question', () => {
    for (const question of QUESTION_LIBRARY) {
      expect(question.prompt.trim().length).toBeGreaterThan(0)
      expect(question.options).toHaveLength(4)
      expect(new Set(question.options.map((option) => option.id)).size).toBe(4)
      expect(question.options.every((option) => option.text.trim().length > 0)).toBe(true)
    }
  })

  it('keeps every question within a documented category', () => {
    const categoryIds = new Set(QUESTION_LIBRARY_CATEGORIES.map((category) => category.id))
    expect(QUESTION_LIBRARY.every((question) => categoryIds.has(question.category))).toBe(true)
  })

  it('adds 18 new questions without mutating the original experience catalogue', () => {
    expect(ADDITIONAL_QUESTIONS).toHaveLength(18)
    expect(ORIGINAL_QUESTIONS).toHaveLength(12)
  })
})

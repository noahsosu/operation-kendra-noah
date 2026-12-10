import { describe, expect, it } from 'vitest'
import { CATEGORIES, QUESTIONS } from '../data/questions'
import { compareAnswers } from './scoring'

// A full, all-identical answer set used as a baseline in several tests.
const IDENTICAL_ANSWERS_A = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q.options[0].id]),
)
const IDENTICAL_ANSWERS_B = { ...IDENTICAL_ANSWERS_A }

describe('compareAnswers — matching and differing answers', () => {
  it('scores a fully identical answer set at 100', () => {
    const result = compareAnswers(IDENTICAL_ANSWERS_A, IDENTICAL_ANSWERS_B)
    expect(result.rawScore).toBe(100)
    expect(result.comparisons.every((c) => c.compatibility === 100)).toBe(true)
    expect(result.differences).toHaveLength(0)
    expect(result.sharedAnswers).toHaveLength(12)
  })

  it('gives a lower compatibility score to a known-divergent pair than an identical pair', () => {
    const q1 = QUESTIONS.find((q) => q.id === 'q1')
    const identical = compareAnswers({ q1: q1.options[0].id }, { q1: q1.options[0].id })
    const divergent = compareAnswers({ q1: q1.options[0].id }, { q1: q1.options[3].id })
    expect(identical.comparisons[0].compatibility).toBeGreaterThan(
      divergent.comparisons[0].compatibility,
    )
  })

  it('does not treat differing letters as automatically incompatible', () => {
    // q1 a vs b are different letters but documented as fairly compatible (0.8)
    const result = compareAnswers({ q1: 'q1-a' }, { q1: 'q1-b' })
    expect(result.comparisons[0].compatibility).toBeGreaterThanOrEqual(70)
  })

  it('does not treat matching letters as the only way to reach full compatibility logic consistently', () => {
    // Same question, same two different-letter pairs compared twice must be identical (deterministic)
    const first = compareAnswers({ q2: 'q2-b' }, { q2: 'q2-d' })
    const second = compareAnswers({ q2: 'q2-b' }, { q2: 'q2-d' })
    expect(first.comparisons[0].compatibility).toBe(second.comparisons[0].compatibility)
  })
})

describe('compareAnswers — category weighting', () => {
  it('category weights defined in questions.js sum to 1', () => {
    const sum = Object.values(CATEGORIES).reduce((s, c) => s + c.weight, 0)
    expect(sum).toBeCloseTo(1)
  })

  it('produces a score per category with the correct weight attached', () => {
    const result = compareAnswers(IDENTICAL_ANSWERS_A, IDENTICAL_ANSWERS_B)
    for (const key of Object.keys(CATEGORIES)) {
      expect(result.categoryScores[key].weight).toBe(CATEGORIES[key].weight)
      expect(result.categoryScores[key].score).toBe(100)
    }
  })

  it('weights categories relative to each other in the overall score', () => {
    // Make every category perfect except the lowest-weighted one (interests, 15%),
    // which is made maximally divergent. The overall score should stay high,
    // since the heavily-weighted categories are untouched.
    const interestsQuestions = QUESTIONS.filter((q) => q.category === 'interests')
    const answersA = { ...IDENTICAL_ANSWERS_A }
    const answersB = { ...IDENTICAL_ANSWERS_B }
    for (const q of interestsQuestions) {
      answersA[q.id] = q.options[0].id
      answersB[q.id] = q.options[3].id // most divergent pair available
    }
    const result = compareAnswers(answersA, answersB)
    expect(result.rawScore).toBeGreaterThan(85)
    expect(result.categoryScores.interests.score).toBeLessThan(100)
  })
})

describe('compareAnswers — overall score calculation', () => {
  it('rounds the overall score to a whole number between 0 and 100', () => {
    const result = compareAnswers(IDENTICAL_ANSWERS_A, {
      ...IDENTICAL_ANSWERS_B,
      q7: 'q7-d', // force a partial mismatch
    })
    expect(Number.isInteger(result.rawScore)).toBe(true)
    expect(result.rawScore).toBeGreaterThanOrEqual(0)
    expect(result.rawScore).toBeLessThanOrEqual(100)
  })

  it('does not hardcode a fixed score regardless of input', () => {
    const high = compareAnswers(IDENTICAL_ANSWERS_A, IDENTICAL_ANSWERS_B)
    const oppositeAnswers = Object.fromEntries(
      QUESTIONS.map((q) => [q.id, q.options[3].id]),
    )
    // q7 has a genuine 0.0 compatibility entry between option a and d,
    // so an all-opposite answer set must score meaningfully lower.
    const low = compareAnswers(IDENTICAL_ANSWERS_A, oppositeAnswers)
    expect(low.rawScore).toBeLessThan(high.rawScore)
  })
})

describe('compareAnswers — missing and invalid answers', () => {
  it('excludes an unanswered question from scoring instead of treating it as 0', () => {
    const { q1: _omitted, ...withoutQ1 } = IDENTICAL_ANSWERS_A
    const result = compareAnswers(withoutQ1, IDENTICAL_ANSWERS_B)
    const q1Result = result.comparisons.find((c) => c.questionId === 'q1')
    expect(q1Result.answered).toBe(false)
    expect(q1Result.compatibility).toBeNull()
    expect(result.unanswered).toContain('q1')
    // Everything else still matches, so the score should still be 100,
    // not dragged down by the missing question.
    expect(result.rawScore).toBe(100)
  })

  it('treats an invalid option id the same as missing, without throwing', () => {
    const result = compareAnswers(
      { ...IDENTICAL_ANSWERS_A, q2: 'not-a-real-option' },
      IDENTICAL_ANSWERS_B,
    )
    const q2Result = result.comparisons.find((c) => c.questionId === 'q2')
    expect(q2Result.answered).toBe(false)
    expect(result.unanswered).toContain('q2')
  })

  it('handles a completely empty answer set without throwing', () => {
    expect(() => compareAnswers({}, {})).not.toThrow()
    const result = compareAnswers({}, {})
    expect(result.rawScore).toBeNull()
    expect(result.unanswered).toHaveLength(12)
  })

  it('handles null/undefined answer objects without throwing', () => {
    expect(() => compareAnswers(null, undefined)).not.toThrow()
    expect(compareAnswers(null, undefined).rawScore).toBeNull()
  })

  it('re-normalizes weights so a partially-skipped questionnaire can still reach 100', () => {
    const { q1: _o1, q2: _o2, ...partialA } = IDENTICAL_ANSWERS_A
    const result = compareAnswers(partialA, IDENTICAL_ANSWERS_B)
    expect(result.categoryScores.communication.answeredCount).toBe(1)
    expect(result.rawScore).toBe(100)
  })
})

describe('compareAnswers — output shape for the results screen', () => {
  it('returns one comparison row per question, in question order', () => {
    const result = compareAnswers(IDENTICAL_ANSWERS_A, IDENTICAL_ANSWERS_B)
    expect(result.comparisons).toHaveLength(12)
    expect(result.comparisons.map((c) => c.questionId)).toEqual(
      QUESTIONS.map((q) => q.id),
    )
  })

  it('separates shared answers from differences', () => {
    const mixed = { ...IDENTICAL_ANSWERS_B, q1: 'q1-c' }
    const result = compareAnswers(IDENTICAL_ANSWERS_A, mixed)
    expect(result.sharedAnswers).toHaveLength(11)
    expect(result.differences).toHaveLength(1)
    expect(result.differences[0].questionId).toBe('q1')
  })

  it('sorts differences from least to most compatible', () => {
    const mixed = {
      ...IDENTICAL_ANSWERS_B,
      q7: 'q7-d', // 0.0 compatibility vs option a
      q4: 'q4-b', // 0.7 compatibility vs option a
    }
    const result = compareAnswers(IDENTICAL_ANSWERS_A, mixed)
    const ids = result.differences.map((d) => d.questionId)
    expect(ids.indexOf('q7')).toBeLessThan(ids.indexOf('q4'))
  })
})

describe('compareAnswers — this module produces a single, undisguised score', () => {
  it('only exposes one score field — no separate "raw" vs "displayed" value', () => {
    const result = compareAnswers(IDENTICAL_ANSWERS_A, { q1: 'q1-d' })
    expect(result).toHaveProperty('rawScore')
    expect(result).not.toHaveProperty('displayedScore')
    expect(result).not.toHaveProperty('adjustedScore')
    expect(result).not.toHaveProperty('visibleScore')
  })

  it('a maximally mismatched answer set can score below 65, with no enforced floor', () => {
    // q7 a-vs-d is a documented 0.0; verify nothing clamps the result upward.
    const result = compareAnswers({ q7: 'q7-a' }, { q7: 'q7-d' })
    expect(result.rawScore).toBe(0)
  })
})

describe('compareAnswers — scoring invariants', () => {
  it('returns the same compatibility values when the two answer sets are swapped', () => {
    const first = Object.fromEntries(QUESTIONS.map((q, index) => [q.id, q.options[index % 4].id]))
    const second = Object.fromEntries(QUESTIONS.map((q, index) => [q.id, q.options[(index + 2) % 4].id]))
    const forward = compareAnswers(first, second)
    const reverse = compareAnswers(second, first)

    expect(forward.rawScore).toBe(reverse.rawScore)
    expect(forward.comparisons.map((item) => item.compatibility)).toEqual(
      reverse.comparisons.map((item) => item.compatibility),
    )
  })
})

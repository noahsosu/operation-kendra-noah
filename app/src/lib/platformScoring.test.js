import { describe, expect, it } from 'vitest'
import { QUESTION_LIBRARY } from '../data/questionLibrary'
import { compareExperienceAnswers, EXPERIENCE_SCORING_NOTES } from './platformScoring'

const questions = QUESTION_LIBRARY.slice(0, 12)
const identical = Object.fromEntries(questions.map((question) => [question.id, question.options[0].id]))

describe('platform experience scoring', () => {
  it('preserves the reviewed original scoring matrices', () => {
    const result = compareExperienceAnswers({ questions, answersA: identical, answersB: identical })
    expect(result.rawScore).toBe(100)
    expect(result.sharedAnswers).toHaveLength(12)
  })

  it('supports any selected subset of the 30-question library', () => {
    const selected = QUESTION_LIBRARY.filter((question) => ['q2', 'q15', 'q24'].includes(question.id))
    const answers = Object.fromEntries(selected.map((question) => [question.id, question.options[0].id]))
    const result = compareExperienceAnswers({ questions: selected, answersA: answers, answersB: answers })
    expect(result.totalQuestionCount).toBe(3)
    expect(result.comparisons.map((row) => row.questionId)).toEqual(['q2', 'q15', 'q24'])
    expect(result.rawScore).toBe(100)
  })

  it('uses a documented fallback for new shared questions', () => {
    const question = QUESTION_LIBRARY.find((item) => item.id === 'q15')
    const result = compareExperienceAnswers({
      questions: [question],
      answersA: { q15: 'q15-a' },
      answersB: { q15: 'q15-b' },
    })
    expect(result.rawScore).toBe(EXPERIENCE_SCORING_NOTES.libraryFallbackMismatch)
  })

  it('supports creator-defined custom questions with their own answer options', () => {
    const custom = {
      id: 'custom-one',
      category: 'custom',
      isCustom: true,
      prompt: 'What makes a good weekend?',
      options: [{ id: 'a', text: 'Rest' }, { id: 'b', text: 'Adventure' }],
    }
    const result = compareExperienceAnswers({
      questions: [custom],
      answersA: { 'custom-one': 'a' },
      answersB: { 'custom-one': 'b' },
    })
    expect(result.rawScore).toBe(EXPERIENCE_SCORING_NOTES.customFallbackMismatch)
    expect(result.categoryScores.custom.label).toBe('Your questions')
  })

  it('excludes skipped and invalid answers rather than counting them as zero', () => {
    const result = compareExperienceAnswers({
      questions: [questions[0]],
      answersA: {},
      answersB: { q1: 'not-an-option' },
    })
    expect(result.rawScore).toBeNull()
    expect(result.unanswered).toEqual(['q1'])
  })

  it('keeps score symmetric when answer sets are swapped', () => {
    const a = { q1: 'q1-a', q2: 'q2-c' }
    const b = { q1: 'q1-b', q2: 'q2-a' }
    const forward = compareExperienceAnswers({ questions: questions.slice(0, 2), answersA: a, answersB: b })
    const reverse = compareExperienceAnswers({ questions: questions.slice(0, 2), answersA: b, answersB: a })
    expect(forward.rawScore).toBe(reverse.rawScore)
  })
})

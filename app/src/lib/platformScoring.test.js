import { describe, expect, it } from 'vitest'
import { QUESTION_LIBRARY } from '../data/questionLibrary'
import {
  calculateGroupCompatibility,
  compareExperienceAnswers,
  EXPERIENCE_SCORING_NOTES,
  LIBRARY_COMPATIBILITY_MATRICES,
  snapshotQuestionScoring,
} from './platformScoring'

const questions = QUESTION_LIBRARY.slice(0, 12)
const identical = Object.fromEntries(questions.map((question) => [question.id, question.options[0].id]))

describe('platform experience scoring', () => {
  it('preserves the reviewed original scoring matrices', () => {
    const result = compareExperienceAnswers({ questions, answersA: identical, answersB: identical })
    expect(result.rawScore).toBe(100)
    expect(result.sharedAnswers).toHaveLength(12)
  })

  it('has explicit, symmetric matrices for all 18 additional library questions', () => {
    expect(Object.keys(LIBRARY_COMPATIBILITY_MATRICES)).toHaveLength(18)
    for (const matrix of Object.values(LIBRARY_COMPATIBILITY_MATRICES)) {
      expect(matrix).toHaveLength(4)
      matrix.forEach((row, rowIndex) => {
        expect(row).toHaveLength(4)
        row.forEach((score, columnIndex) => {
          expect(score).toBeGreaterThanOrEqual(0)
          expect(score).toBeLessThanOrEqual(1)
          expect(score).toBe(matrix[columnIndex][rowIndex])
        })
      })
    }
  })

  it('scores all 30 shared questions with question-specific matrices', () => {
    const result = compareExperienceAnswers({
      questions: QUESTION_LIBRARY,
      answersA: Object.fromEntries(QUESTION_LIBRARY.map((question) => [question.id, question.options[0].id])),
      answersB: Object.fromEntries(QUESTION_LIBRARY.map((question) => [question.id, question.options[1].id])),
    })
    expect(result.answeredCount).toBe(30)
    expect(result.rawScore).not.toBeNull()
  })

  it('supports a selected subset of the library', () => {
    const selected = QUESTION_LIBRARY.filter((question) => ['q2', 'q15', 'q24'].includes(question.id))
    const answers = Object.fromEntries(selected.map((question) => [question.id, question.options[0].id]))
    const result = compareExperienceAnswers({ questions: selected, answersA: answers, answersB: answers })
    expect(result.totalQuestionCount).toBe(3)
    expect(result.comparisons.map((row) => row.questionId)).toEqual(['q2', 'q15', 'q24'])
    expect(result.rawScore).toBe(100)
  })

  it('stores a symmetric scoring matrix in every published question snapshot', () => {
    const snapshots = QUESTION_LIBRARY.map(snapshotQuestionScoring)
    expect(snapshots).toHaveLength(30)
    for (const question of snapshots) {
      expect(question.compatibilityMatrix).toHaveLength(4)
      question.compatibilityMatrix.forEach((row, rowIndex) => {
        expect(row).toHaveLength(4)
        row.forEach((score, columnIndex) => {
          expect(score).toBe(question.compatibilityMatrix[columnIndex][rowIndex])
        })
      })
    }
  })

  it('snapshots custom comparison styles and provides a safe default for new library questions', () => {
    const custom = {
      id: 'custom-snapshot', category: 'custom', isCustom: true, comparisonStyle: 'exact',
      prompt: 'A custom question',
      options: ['A', 'B', 'C', 'D'].map((text, index) => ({ id: String(index), text })),
    }
    const snapshot = snapshotQuestionScoring(custom)
    expect(snapshot.compatibilityMatrix[0][1]).toBe(0)
    const newShared = { ...custom, id: 'new-shared', category: 'communication', isCustom: false, comparisonStyle: undefined }
    expect(snapshotQuestionScoring(newShared).compatibilityMatrix[0][1]).toBe(0.55)
  })

  it('supports custom questions with four options and a comparison style', () => {
    const custom = {
      id: 'custom-one',
      category: 'custom',
      isCustom: true,
      comparisonStyle: 'complementary',
      prompt: 'What makes a good weekend?',
      options: ['Rest', 'Adventure', 'Food', 'Friends'].map((text, index) => ({ id: 'a' + index, text })),
    }
    const result = compareExperienceAnswers({
      questions: [custom],
      answersA: { 'custom-one': 'a0' },
      answersB: { 'custom-one': 'a1' },
    })
    expect(result.rawScore).toBe(75)
    expect(result.categoryScores.custom.label).toBe('Your questions')
    expect(EXPERIENCE_SCORING_NOTES.customStyles).toEqual(['similar', 'complementary', 'exact'])
  })

  it('excludes skipped and invalid answers rather than counting them as zero', () => {
    const result = compareExperienceAnswers({ questions: [questions[0]], answersA: {}, answersB: { q1: 'invalid' } })
    expect(result.rawScore).toBeNull()
    expect(result.unanswered).toEqual(['q1'])
  })

  it('keeps scores symmetric when answer sets are swapped', () => {
    const a = { q1: 'q1-a', q2: 'q2-c' }
    const b = { q1: 'q1-b', q2: 'q2-a' }
    const forward = compareExperienceAnswers({ questions: questions.slice(0, 2), answersA: a, answersB: b })
    const reverse = compareExperienceAnswers({ questions: questions.slice(0, 2), answersA: b, answersB: a })
    expect(forward.rawScore).toBe(reverse.rawScore)
  })

  it('calculates a transparent mean from completed group comparisons', () => {
    expect(calculateGroupCompatibility([92, 78, 85, 71, 89])).toEqual({
      rawScore: 83, participantCount: 5, totalResponses: 5,
    })
    expect(calculateGroupCompatibility([]).rawScore).toBeNull()
  })
  it('keeps the shared library at 30 uniquely identified four-option questions', () => {
    expect(QUESTION_LIBRARY).toHaveLength(30)
    expect(new Set(QUESTION_LIBRARY.map((question) => question.id)).size).toBe(30)
    for (const question of QUESTION_LIBRARY) {
      expect(question.prompt.trim().length).toBeGreaterThan(0)
      expect(question.options).toHaveLength(4)
      expect(new Set(question.options.map((option) => option.id)).size).toBe(4)
      expect(question.options.every((option) => option.text.trim().length > 0)).toBe(true)
    }
  })

  it('keeps the original 12 questions as the default creator selection', () => {
    expect(QUESTION_LIBRARY.slice(0, 12).map((question) => question.id)).toEqual(
      Array.from({ length: 12 }, (_, index) => 'q' + (index + 1)),
    )
  })

})

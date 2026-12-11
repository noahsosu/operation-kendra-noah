import { CATEGORIES } from '../data/questions'
import { QUESTION_LIBRARY_CATEGORIES } from '../data/questionLibrary'
import { COMPATIBILITY_MATRICES } from './scoring'

const DEFAULT_LIBRARY_MISMATCH_SCORE = 35
const DEFAULT_CUSTOM_MISMATCH_SCORE = 25

function optionIndex(question, optionId) {
  return question.options.findIndex((option) => option.id === optionId)
}

function questionCompatibility(question, answerA, answerB) {
  const indexA = optionIndex(question, answerA)
  const indexB = optionIndex(question, answerB)
  if (indexA < 0 || indexB < 0) return null

  const matrix = question.compatibilityMatrix || COMPATIBILITY_MATRICES[question.id]
  if (matrix?.[indexA]?.[indexB] !== undefined) {
    return Math.round(matrix[indexA][indexB] * 100)
  }

  if (indexA === indexB) return 100
  return (question.isCustom || question.category === 'custom')
    ? DEFAULT_CUSTOM_MISMATCH_SCORE
    : (question.differentAnswerScore ?? DEFAULT_LIBRARY_MISMATCH_SCORE)
}

/**
 * Compares two answer sets against the exact question list used by an
 * experience. Existing original questions retain their reviewed matrices.
 * New library/custom questions use a documented neutral fallback unless
 * they supply their own 0..1 compatibility matrix.
 */
export function compareExperienceAnswers({
  questions = [],
  answersA = {},
  answersB = {},
  categoryWeights = {},
} = {}) {
  const safeA = answersA && typeof answersA === 'object' ? answersA : {}
  const safeB = answersB && typeof answersB === 'object' ? answersB : {}

  const comparisons = questions.map((question) => {
    const answerA = safeA[question.id]
    const answerB = safeB[question.id]
    const compatibility = questionCompatibility(question, answerA, answerB)
    return {
      questionId: question.id,
      category: question.category || 'custom',
      answered: compatibility !== null,
      optionA: compatibility === null ? null : answerA,
      optionB: compatibility === null ? null : answerB,
      textA: compatibility === null ? null : question.options[optionIndex(question, answerA)].text,
      textB: compatibility === null ? null : question.options[optionIndex(question, answerB)].text,
      compatibility,
    }
  })

  const categoryIds = [...new Set(questions.map((question) => question.category || 'custom'))]
  const categoryScores = {}
  for (const categoryId of categoryIds) {
    const categoryRows = comparisons.filter((row) => row.category === categoryId)
    const answeredRows = categoryRows.filter((row) => row.answered)
    const knownCategory = CATEGORIES[categoryId]
    const libraryCategory = QUESTION_LIBRARY_CATEGORIES.find((item) => item.id === categoryId)
    const score = answeredRows.length
      ? Math.round(answeredRows.reduce((sum, row) => sum + row.compatibility, 0) / answeredRows.length)
      : null

    categoryScores[categoryId] = {
      label: knownCategory?.label || libraryCategory?.label || (categoryId === 'custom' ? 'Your questions' : categoryId),
      weight: categoryWeights[categoryId] ?? knownCategory?.weight ?? 0.1,
      score,
      answeredCount: answeredRows.length,
      totalCount: categoryRows.length,
    }
  }

  const scoredCategories = Object.values(categoryScores).filter((category) => category.score !== null)
  const totalWeight = scoredCategories.reduce((sum, category) => sum + category.weight, 0)
  const rawScore = totalWeight
    ? Math.round(scoredCategories.reduce((sum, category) => sum + category.score * category.weight, 0) / totalWeight)
    : null
  const answeredComparisons = comparisons.filter((row) => row.answered)

  return {
    rawScore,
    totalQuestionCount: questions.length,
    answeredCount: answeredComparisons.length,
    categoryScores,
    comparisons,
    sharedAnswers: answeredComparisons.filter((row) => row.optionA === row.optionB),
    differences: answeredComparisons
      .filter((row) => row.optionA !== row.optionB)
      .sort((a, b) => a.compatibility - b.compatibility),
    unanswered: comparisons.filter((row) => !row.answered).map((row) => row.questionId),
  }
}

export const EXPERIENCE_SCORING_NOTES = {
  exactMatch: 100,
  libraryFallbackMismatch: DEFAULT_LIBRARY_MISMATCH_SCORE,
  customFallbackMismatch: DEFAULT_CUSTOM_MISMATCH_SCORE,
  disclaimer: 'A playful comparison based on selected answers, not a scientific measure or relationship prediction.',
}

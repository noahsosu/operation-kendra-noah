import { CATEGORIES } from '../data/questions'
import { QUESTION_LIBRARY_CATEGORIES } from '../data/questionLibrary'
import { COMPATIBILITY_MATRICES } from './scoring'

export const LIBRARY_COMPATIBILITY_MATRICES = {
  q13: [[1,.8,.65,.9],[.8,1,.7,.85],[.65,.7,1,.75],[.9,.85,.75,1]],
  q14: [[1,.75,.65,.55],[.75,1,.85,.8],[.65,.85,1,.8],[.55,.8,.8,1]],
  q15: [[1,.85,.8,.75],[.85,1,.75,.8],[.8,.75,1,.75],[.75,.8,.75,1]],
  q16: [[1,.85,.75,.8],[.85,1,.7,.85],[.75,.7,1,.8],[.8,.85,.8,1]],
  q17: [[1,.8,.65,.25],[.8,1,.85,.45],[.65,.85,1,.6],[.25,.45,.6,1]],
  q18: [[1,.65,.8,.85],[.65,1,.7,.8],[.8,.7,1,.85],[.85,.8,.85,1]],
  q19: [[1,.7,.55,.45],[.7,1,.65,.65],[.55,.65,1,.7],[.45,.65,.7,1]],
  q20: [[1,.65,.45,.4],[.65,1,.65,.75],[.45,.65,1,.8],[.4,.75,.8,1]],
  q21: [[1,.8,.65,.35],[.8,1,.85,.55],[.65,.85,1,.7],[.35,.55,.7,1]],
  q22: [[1,.65,.35,.3],[.65,1,.65,.55],[.35,.65,1,.75],[.3,.55,.75,1]],
  q23: [[1,.65,.25,.7],[.65,1,.45,.8],[.25,.45,1,.55],[.7,.8,.55,1]],
  q24: [[1,.8,.35,.9],[.8,1,.65,.9],[.35,.65,1,.6],[.9,.9,.6,1]],
  q25: [[1,.55,.4,.75],[.55,1,.75,.7],[.4,.75,1,.45],[.75,.7,.45,1]],
  q26: [[1,.35,.8,.65],[.35,1,.65,.55],[.8,.65,1,.8],[.65,.55,.8,1]],
  q27: [[1,.55,.55,.65],[.55,1,.55,.5],[.55,.55,1,.6],[.65,.5,.6,1]],
  q28: [[1,.65,.7,.45],[.65,1,.65,.7],[.7,.65,1,.45],[.45,.7,.45,1]],
  q29: [[1,.7,.45,.2],[.7,1,.65,.35],[.45,.65,1,.2],[.2,.35,.2,1]],
  q30: [[1,.75,.65,.85],[.75,1,.7,.8],[.65,.7,1,.75],[.85,.8,.75,1]],
}

const CUSTOM_STYLE_MATRICES = {
  similar: [[1,.55,.55,.55],[.55,1,.55,.55],[.55,.55,1,.55],[.55,.55,.55,1]],
  complementary: [[1,.75,.75,.75],[.75,1,.75,.75],[.75,.75,1,.75],[.75,.75,.75,1]],
  exact: [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]],
}

function validMatrix(matrix, optionCount) {
  if (!Array.isArray(matrix) || matrix.length !== optionCount) return false
  return matrix.every((row, rowIndex) =>
    Array.isArray(row) &&
    row.length === optionCount &&
    row.every((value, columnIndex) =>
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 1 &&
      Math.abs(value - matrix[columnIndex]?.[rowIndex]) < 0.000001,
    ),
  )
}

function getQuestionMatrix(question) {
  if (validMatrix(question.compatibilityMatrix, question.options.length)) return question.compatibilityMatrix
  if (COMPATIBILITY_MATRICES[question.id]) return COMPATIBILITY_MATRICES[question.id]
  if (LIBRARY_COMPATIBILITY_MATRICES[question.id]) return LIBRARY_COMPATIBILITY_MATRICES[question.id]
  if (question.isCustom || question.category === 'custom') {
    return CUSTOM_STYLE_MATRICES[question.comparisonStyle] || CUSTOM_STYLE_MATRICES.similar
  }
  return CUSTOM_STYLE_MATRICES.similar
}

export function snapshotQuestionScoring(question) {
  if (!question || !Array.isArray(question.options) || question.options.length !== 4) {
    throw new Error('Every saved question must contain exactly four answer options.')
  }
  const matrix = getQuestionMatrix(question)
  if (!validMatrix(matrix, 4)) throw new Error(`Question ${question.id || 'unknown'} has no valid compatibility scoring rules.`)
  return {
    ...question,
    compatibilityMatrix: matrix.map((row) => [...row]),
  }
}

function optionIndex(question, optionId) {
  return question.options.findIndex((option) => option.id === optionId)
}

function questionCompatibility(question, answerA, answerB) {
  if (!Array.isArray(question.options) || question.options.length !== 4) return null
  const indexA = optionIndex(question, answerA)
  const indexB = optionIndex(question, answerB)
  if (indexA < 0 || indexB < 0) return null
  const matrix = getQuestionMatrix(question)
  const score = matrix?.[indexA]?.[indexB]
  return Number.isFinite(score) ? Math.round(score * 100) : null
}

function getCategoryWeight(categoryId, categoryWeights) {
  const knownCategory = CATEGORIES[categoryId]
  return categoryWeights[categoryId] ?? knownCategory?.weight ?? 0.1
}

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
    const indexA = compatibility === null ? -1 : optionIndex(question, answerA)
    const indexB = compatibility === null ? -1 : optionIndex(question, answerB)
    return {
      questionId: question.id,
      category: question.category || 'custom',
      answered: compatibility !== null,
      optionA: compatibility === null ? null : answerA,
      optionB: compatibility === null ? null : answerB,
      textA: indexA < 0 ? null : question.options[indexA].text,
      textB: indexB < 0 ? null : question.options[indexB].text,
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
      weight: getCategoryWeight(categoryId, categoryWeights),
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
    differences: answeredComparisons.filter((row) => row.optionA !== row.optionB).sort((a, b) => a.compatibility - b.compatibility),
    unanswered: comparisons.filter((row) => !row.answered).map((row) => row.questionId),
  }
}

export function calculateGroupCompatibility(scores = []) {
  const validScores = scores.filter((score) => Number.isFinite(score) && score >= 0 && score <= 100)
  if (!validScores.length) return { rawScore: null, participantCount: 0, totalResponses: scores.length }
  return {
    rawScore: Math.round(validScores.reduce((sum, score) => sum + score, 0) / validScores.length),
    participantCount: validScores.length,
    totalResponses: scores.length,
  }
}

export const EXPERIENCE_SCORING_NOTES = {
  exactMatch: 100,
  customStyles: Object.keys(CUSTOM_STYLE_MATRICES),
  disclaimer: 'A playful comparison based on selected answers, not a scientific measure or relationship prediction.',
}

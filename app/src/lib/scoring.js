// Compatibility scoring engine for Operation: Kendra & Noah.
//
// Deliberate design choice: this module produces exactly ONE score. There is
// no hidden "real" value and a separately shown "adjusted" value — whatever
// this returns is the number that gets shown, full stop. See the M5 handoff
// notes for why a rawScore/displayedScore split and a fixed minimum were not
// implemented here.
//
// Pure, deterministic, side-effect free: same two answer sets always produce
// the same result. Nothing here reads the DOM, state, or randomness.

import { CATEGORIES, QUESTIONS } from '../data/questions'

// ---------------------------------------------------------------------------
// Per-question compatibility matrices.
//
// Matching option letters does NOT automatically mean "compatible" and
// differing letters does NOT automatically mean "incompatible" — each
// question has its own 4x4 matrix of how compatible each pair of answers is
// (0 = opposite, 1 = fully aligned). The diagonal (same answer) is always 1.
// Off-diagonal values are a deliberate, documented judgment call about how
// close two answers are in spirit — not a precise science, but explicit,
// consistent, and the same every time the same pair is compared.
//
// Index order within each matrix always follows the option order in
// questions.js (a=0, b=1, c=2, d=3).
export const COMPATIBILITY_MATRICES = {
  // a: direct immediately · b: thinks then direct · c: subtle hints · d: vents to a friend first
  q1: [
    [1.0, 0.8, 0.3, 0.5],
    [0.8, 1.0, 0.4, 0.7],
    [0.3, 0.4, 1.0, 0.6],
    [0.5, 0.7, 0.6, 1.0],
  ],
  // a: asks directly · b: lets it slide · c: jokes/half-complains · d: says nothing, bothered
  q2: [
    [1.0, 0.4, 0.6, 0.3],
    [0.4, 1.0, 0.6, 0.7],
    [0.6, 0.6, 1.0, 0.5],
    [0.3, 0.7, 0.5, 1.0],
  ],
  // a: fast & snappy · b: thoughtful when free · c: essay or nothing · d: voice notes
  q3: [
    [1.0, 0.6, 0.3, 0.5],
    [0.6, 1.0, 0.6, 0.5],
    [0.3, 0.6, 1.0, 0.6],
    [0.5, 0.5, 0.6, 1.0],
  ],
  // a: honesty · b: loyalty · c: humour · d: personal growth
  q4: [
    [1.0, 0.7, 0.4, 0.6],
    [0.7, 1.0, 0.4, 0.5],
    [0.4, 0.4, 1.0, 0.4],
    [0.6, 0.5, 0.4, 1.0],
  ],
  // a: stability · b: adventure · c: deep connections · d: achievement
  q5: [
    [1.0, 0.3, 0.6, 0.5],
    [0.3, 1.0, 0.5, 0.6],
    [0.6, 0.5, 1.0, 0.4],
    [0.5, 0.6, 0.4, 1.0],
  ],
  // a: words · b: acts of service · c: quality time · d: gestures
  q6: [
    [1.0, 0.5, 0.6, 0.5],
    [0.5, 1.0, 0.5, 0.6],
    [0.6, 0.5, 1.0, 0.5],
    [0.5, 0.6, 0.5, 1.0],
  ],
  // a: works the room · b: one person all night · c: edges, watching · d: exits early
  // (roughly ordered high-to-low social energy, so this one follows a distance pattern)
  q7: [
    [1.0, 0.67, 0.33, 0.0],
    [0.67, 1.0, 0.67, 0.33],
    [0.33, 0.67, 1.0, 0.67],
    [0.0, 0.33, 0.67, 1.0],
  ],
  // a: rolls with it · b: mild panic then adapts · c: salvages original plan · d: steps back & rethinks
  q8: [
    [1.0, 0.7, 0.3, 0.5],
    [0.7, 1.0, 0.4, 0.6],
    [0.3, 0.4, 1.0, 0.4],
    [0.5, 0.6, 0.4, 1.0],
  ],
  // a: slow morning · b: errands · c: out with friends · d: big adventure
  q9: [
    [1.0, 0.4, 0.3, 0.3],
    [0.4, 1.0, 0.4, 0.3],
    [0.3, 0.4, 1.0, 0.6],
    [0.3, 0.3, 0.6, 1.0],
  ],
  // a: early riser · b: night owl · c: flexible · d: early in theory, night in practice
  q10: [
    [1.0, 0.1, 0.5, 0.5],
    [0.1, 1.0, 0.5, 0.6],
    [0.5, 0.5, 1.0, 0.5],
    [0.5, 0.6, 0.5, 1.0],
  ],
  // a: dry/sarcastic · b: big/silly · c: wordplay/puns · d: absurd/unconventional
  q11: [
    [1.0, 0.3, 0.6, 0.5],
    [0.3, 1.0, 0.4, 0.6],
    [0.6, 0.4, 1.0, 0.5],
    [0.5, 0.6, 0.5, 1.0],
  ],
  // a: media (show/book/game) · b: exploring · c: making/creating · d: social time
  q12: [
    [1.0, 0.3, 0.5, 0.3],
    [0.3, 1.0, 0.4, 0.5],
    [0.5, 0.4, 1.0, 0.4],
    [0.3, 0.5, 0.4, 1.0],
  ],
}

function optionIndex(question, optionId) {
  return question.options.findIndex((o) => o.id === optionId)
}

/**
 * Compares one question's two answers and returns a compatibility score
 * from 0-100, or null if either answer is missing/invalid (so it can be
 * safely excluded from averages rather than silently treated as 0).
 */
function compareAnswer(question, answerIdA, answerIdB) {
  const indexA = typeof answerIdA === 'string' ? optionIndex(question, answerIdA) : -1
  const indexB = typeof answerIdB === 'string' ? optionIndex(question, answerIdB) : -1

  if (indexA === -1 || indexB === -1) {
    return null
  }

  const matrix = COMPATIBILITY_MATRICES[question.id]
  if (!matrix) {
    // Defensive fallback only — every shipped question has a matrix above.
    // Falls back to simple equality rather than throwing, so a future
    // question added without a matrix degrades gracefully instead of
    // crashing the whole comparison.
    return indexA === indexB ? 100 : 0
  }

  return Math.round(matrix[indexA][indexB] * 100)
}

/**
 * Compares two full answer sets (plain objects of questionId -> optionId,
 * same shape as demoParticipantAnswers.js) and returns the full breakdown.
 *
 * Missing/invalid answers (undefined, null, wrong type, or an id that
 * doesn't belong to that question) are excluded from every average rather
 * than crashing or silently counting as 0 — each result row records
 * `answered: false` so the UI can show "skipped" instead of a false score.
 */
export function compareAnswers(answersA, answersB) {
  const safeA = answersA && typeof answersA === 'object' ? answersA : {}
  const safeB = answersB && typeof answersB === 'object' ? answersB : {}

  const comparisons = QUESTIONS.map((question) => {
    const optionA = safeA[question.id]
    const optionB = safeB[question.id]
    const compatibility = compareAnswer(question, optionA, optionB)

    return {
      questionId: question.id,
      category: question.category,
      answered: compatibility !== null,
      optionA: compatibility !== null ? optionA : null,
      optionB: compatibility !== null ? optionB : null,
      textA:
        compatibility !== null
          ? question.options[optionIndex(question, optionA)].text
          : null,
      textB:
        compatibility !== null
          ? question.options[optionIndex(question, optionB)].text
          : null,
      compatibility, // 0-100, or null if unanswered/invalid
    }
  })

  // Category-level averages, skipping unanswered questions. A category with
  // zero answered questions gets a null score rather than a misleading 0,
  // and is excluded from the weighted overall so missing data can't drag
  // the score down by default.
  const categoryScores = {}
  for (const [key, meta] of Object.entries(CATEGORIES)) {
    const inCategory = comparisons.filter((c) => c.category === key)
    const answered = inCategory.filter((c) => c.answered)
    const score =
      answered.length > 0
        ? Math.round(
            answered.reduce((sum, c) => sum + c.compatibility, 0) / answered.length,
          )
        : null

    categoryScores[key] = {
      label: meta.label,
      weight: meta.weight,
      score,
      answeredCount: answered.length,
      totalCount: inCategory.length,
    }
  }

  // Overall score: weighted average of answered categories only, with
  // weights re-normalized across whatever categories actually have data —
  // so a fully-answered questionnaire always reaches the full 0-100 range,
  // and a partially-skipped one isn't penalized just for being incomplete.
  const scored = Object.values(categoryScores).filter((c) => c.score !== null)
  const weightSum = scored.reduce((sum, c) => sum + c.weight, 0)
  const rawScore =
    weightSum > 0
      ? Math.round(
          scored.reduce((sum, c) => sum + c.score * c.weight, 0) / weightSum,
        )
      : null

  const answeredComparisons = comparisons.filter((c) => c.answered)
  const sharedAnswers = answeredComparisons.filter((c) => c.optionA === c.optionB)
  const differences = answeredComparisons
    .filter((c) => c.optionA !== c.optionB)
    .sort((a, b) => a.compatibility - b.compatibility)

  return {
    rawScore, // 0-100, or null if nothing could be compared at all
    categoryScores,
    comparisons,
    sharedAnswers,
    differences,
    unanswered: comparisons.filter((c) => !c.answered).map((c) => c.questionId),
  }
}

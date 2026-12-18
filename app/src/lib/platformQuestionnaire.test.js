import { describe, expect, it } from 'vitest'
import { QUESTION_LIBRARY } from '../data/questionLibrary'
import {
  buildQuestionSet,
  getKevinHostWelcome,
  getKevinQuestionIntro,
  getKevinResultCommentary,
  getKevinSubmissionMessage,
  getQuestionnaireProgress,
  isValidQuestion,
  sanitiseExperienceAnswers,
} from './platformQuestionnaire'

describe('platform questionnaire utilities', () => {
  it('builds the exact selected question set in selection order', () => {
    const questions = buildQuestionSet({ questionLibrary: QUESTION_LIBRARY, selectedIds: ['q15', 'q2', 'missing', 'q15'] })
    expect(questions.map((question) => question.id)).toEqual(['q15', 'q2'])
  })

  it('includes creator-private questions without promoting them to the shared library', () => {
    const custom = { id: 'custom-1', category: 'custom', prompt: 'Question?', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] }
    const questions = buildQuestionSet({ questionLibrary: QUESTION_LIBRARY, customQuestions: [custom], selectedIds: ['custom-1'] })
    expect(questions).toEqual([custom])
    expect(QUESTION_LIBRARY.some((question) => question.id === custom.id)).toBe(false)
  })

  it('rejects malformed questions with duplicate option IDs', () => {
    expect(isValidQuestion({ id: 'bad', prompt: 'Prompt', options: [{ id: 'a', text: 'A' }, { id: 'a', text: 'B' }] })).toBe(false)
  })

  it('keeps only valid answer option IDs', () => {
    const question = QUESTION_LIBRARY[0]
    const result = sanitiseExperienceAnswers([question], { [question.id]: question.options[0].id, extra: 'ignored' })
    expect(result.answers).toEqual({ [question.id]: question.options[0].id })
    expect(result.invalidQuestionIds).toEqual([])
  })

  it('identifies invalid answer values', () => {
    const question = QUESTION_LIBRARY[0]
    const result = sanitiseExperienceAnswers([question], { [question.id]: 'invalid' })
    expect(result.answers).toEqual({})
    expect(result.invalidQuestionIds).toEqual([question.id])
  })

  it('tracks completion percentage and skipped questions', () => {
    const questions = QUESTION_LIBRARY.slice(0, 4)
    const progress = getQuestionnaireProgress(questions, { q1: questions[0].options[0].id, q2: questions[1].options[0].id })
    expect(progress).toEqual({ total: 4, answered: 2, remaining: 2, percentage: 50 })
  })

  it('uses question-specific lines and keeps clue numbering for custom prompts', () => {
    const line = getKevinQuestionIntro(QUESTION_LIBRARY[0], 0)
    expect(line).toContain(QUESTION_LIBRARY[0].kevinIntro)
    expect(line).toContain('Kevin')
    expect(getKevinQuestionIntro({ category: 'custom', prompt: 'A custom prompt?' }, 12)).toContain('Clue 13')
  })

  it('personalises Kevin’s host introduction and submission announcement in either direction', () => {
    const forSarah = { creatorName: 'Daniel', recipientName: 'Sarah' }
    const forDaniel = { creatorName: 'Sarah', recipientName: 'Daniel' }
    expect(getKevinHostWelcome(forSarah)).toContain('Sarah')
    expect(getKevinHostWelcome(forSarah)).toContain('Daniel')
    expect(getKevinSubmissionMessage(forSarah)).toContain('Sarah')
    expect(getKevinSubmissionMessage(forSarah)).toContain('Daniel')
    expect(getKevinSubmissionMessage(forDaniel)).toContain('Daniel')
    expect(getKevinSubmissionMessage(forDaniel)).toContain('Sarah')
  })

  it('keeps Kevin entertaining without disrespecting an unfavourable result', () => {
    const positive = getKevinResultCommentary(90)
    const negative = getKevinResultCommentary(20)
    expect(positive.line).toContain('host')
    expect(negative.line).toContain('respect')
  })
})

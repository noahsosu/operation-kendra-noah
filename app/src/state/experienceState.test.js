import { describe, expect, it } from 'vitest'
import { experienceReducer, initialState, SCENES } from './experienceState'

describe('experienceReducer questionnaire navigation', () => {
  it('records an answer and advances to the next question', () => {
    const next = experienceReducer(initialState, {
      type: 'ANSWER',
      payload: { questionId: 'q1', optionId: 'q1-a' },
    })

    expect(next.currentQuestionIndex).toBe(1)
    expect(next.answers.q1).toBe('q1-a')
  })

  it('removes an existing answer when that question is skipped after going back', () => {
    const answered = experienceReducer(initialState, {
      type: 'ANSWER',
      payload: { questionId: 'q1', optionId: 'q1-a' },
    })
    const revisited = experienceReducer(answered, { type: 'BACK' })
    const skipped = experienceReducer(revisited, {
      type: 'SKIP',
      payload: { questionId: 'q1' },
    })

    expect(skipped.currentQuestionIndex).toBe(1)
    expect(skipped.answers).not.toHaveProperty('q1')
  })

  it('does not mutate the previous answer object when skipping', () => {
    const answered = experienceReducer(initialState, {
      type: 'ANSWER',
      payload: { questionId: 'q1', optionId: 'q1-a' },
    })
    const previousAnswers = answered.answers

    const skipped = experienceReducer(answered, {
      type: 'SKIP',
      payload: { questionId: 'q1' },
    })

    expect(previousAnswers.q1).toBe('q1-a')
    expect(skipped.answers).not.toHaveProperty('q1')
  })

  it('preserves the current scene when the user leaves during the questionnaire', () => {
    const questionnaire = {
      ...initialState,
      scene: SCENES.QUESTIONNAIRE,
      currentQuestionIndex: 4,
    }
    const exited = experienceReducer(questionnaire, { type: 'EXIT' })

    expect(exited.scene).toBe(SCENES.EXITED)
    expect(exited.currentQuestionIndex).toBe(4)
  })
})

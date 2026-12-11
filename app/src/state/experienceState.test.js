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


describe('experienceReducer submission tracking', () => {
  it('stores the completed answers, result, and submission ID', () => {
    const result = { rawScore: 82 }
    const answers = { q1: 'q1-a', q2: 'q2-b' }
    const completed = experienceReducer(initialState, {
      type: 'COMPLETE',
      payload: { result, answers, submissionId: 'submission-123', saveStatus: 'saving' },
    })

    expect(completed.scene).toBe(SCENES.RESULTS)
    expect(completed.result).toEqual(result)
    expect(completed.answers).toEqual(answers)
    expect(completed.submissionId).toBe('submission-123')
    expect(completed.saveStatus).toBe('saving')
  })

  it('tracks a saved final response independently from the questionnaire', () => {
    const completed = experienceReducer(initialState, {
      type: 'COMPLETE',
      payload: {
        result: { rawScore: 82 },
        answers: { q1: 'q1-a' },
        submissionId: 'submission-123',
        saveStatus: 'saved',
      },
    })
    const responded = experienceReducer(completed, {
      type: 'FINAL_RESPONSE',
      payload: 'talk',
    })
    const saved = experienceReducer(responded, {
      type: 'FINAL_SAVE_STATUS',
      payload: { status: 'saved' },
    })

    expect(saved.finalResponse).toBe('talk')
    expect(saved.finalSaveStatus).toBe('saved')
  })
})

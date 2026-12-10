import { useReducer } from 'react'

// The scene flow order for the simple, payload-free "Continue" transitions.
// The Questionnaire -> Results transition is deliberately NOT part of this
// list — it only ever happens via the COMPLETE action below, carrying the
// already-computed scoring result with it.
const SCENE_ORDER = ['welcome', 'intro', 'characters', 'questionnaire']

export const SCENES = {
  WELCOME: 'welcome',
  INTRO: 'intro',
  CHARACTERS: 'characters',
  QUESTIONNAIRE: 'questionnaire',
  RESULTS: 'results',
  EXITED: 'exited',
}

const initialState = {
  scene: SCENES.WELCOME,
  currentQuestionIndex: 0,
  answers: {},
  result: null,
}

/**
 * Pure state-transition function. Deliberately knows nothing about
 * questions.js, noahAnswers.js, or lib/scoring.js — it never imports or
 * calls compareAnswers(). The COMPLETE action only ever receives an
 * already-computed result as a plain payload (see App.jsx's
 * handleComplete), so the actual scoring call has exactly one, clearly
 * defined home, outside the reducer.
 */
function experienceReducer(state, action) {
  switch (action.type) {
    case 'ADVANCE_SCENE': {
      const index = SCENE_ORDER.indexOf(state.scene)
      const next = SCENE_ORDER[index + 1] ?? state.scene
      return { ...state, scene: next }
    }

    case 'ANSWER': {
      const { questionId, optionId } = action.payload
      return {
        ...state,
        answers: { ...state.answers, [questionId]: optionId },
        currentQuestionIndex: state.currentQuestionIndex + 1,
      }
    }

    case 'SKIP': {
      // Deliberately does NOT write anything into `answers` — a skipped
      // question simply has no entry, which is exactly what
      // compareAnswers() already treats as "unanswered". There is no
      // placeholder, default option, or sentinel value here.
      return { ...state, currentQuestionIndex: state.currentQuestionIndex + 1 }
    }

    case 'BACK': {
      if (state.currentQuestionIndex <= 0) {
        return state // no-op; the UI already disables Back on question 1
      }
      return { ...state, currentQuestionIndex: state.currentQuestionIndex - 1 }
    }

    case 'COMPLETE': {
      return { ...state, scene: SCENES.RESULTS, result: action.payload }
    }

    case 'EXIT': {
      return { ...state, scene: SCENES.EXITED }
    }

    default:
      return state
  }
}

export function useExperienceState() {
  const [state, dispatch] = useReducer(experienceReducer, initialState)
  return { state, dispatch }
}

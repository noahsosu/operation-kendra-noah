import { useReducer } from 'react'

const SCENE_ORDER = ['welcome', 'intro', 'characters', 'photoReaction', 'questionnaire']

export const SCENES = {
  WELCOME: 'welcome',
  INTRO: 'intro',
  CHARACTERS: 'characters',
  PHOTO_REACTION: 'photoReaction',
  QUESTIONNAIRE: 'questionnaire',
  RESULTS: 'results',
  FINAL: 'final',
  EXITED: 'exited',
}

export const initialState = {
  scene: SCENES.WELCOME,
  currentQuestionIndex: 0,
  answers: {},
  result: null,
  finalResponse: null,
}

export function experienceReducer(state, action) {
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
      const answers = { ...state.answers }
      if (action.payload?.questionId) delete answers[action.payload.questionId]
      return {
        ...state,
        answers,
        currentQuestionIndex: state.currentQuestionIndex + 1,
      }
    }
    case 'BACK':
      if (state.currentQuestionIndex <= 0) return state
      return { ...state, currentQuestionIndex: state.currentQuestionIndex - 1 }
    case 'COMPLETE':
      return { ...state, scene: SCENES.RESULTS, result: action.payload }
    case 'CONTINUE_TO_FINAL':
      return { ...state, scene: SCENES.FINAL }
    case 'FINAL_RESPONSE':
      return { ...state, finalResponse: action.payload }
    case 'EXIT':
      return { ...state, scene: SCENES.EXITED }
    default:
      return state
  }
}

export function useExperienceState() {
  const [state, dispatch] = useReducer(experienceReducer, initialState)
  return { state, dispatch }
}

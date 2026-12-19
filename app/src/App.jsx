import { useEffect } from 'react'
import { useExperienceState, SCENES } from './state/experienceState'
import { readSession, refreshSession } from './lib/platformAuth'
import { compareAnswers } from './lib/scoring'
import { DEMO_PARTICIPANT_ANSWERS } from './data/demoParticipantAnswers'
import { saveFinalResponse, saveSubmission } from './lib/submissions'
import WelcomeScene from './scenes/WelcomeScene'
import IntroScene from './scenes/IntroScene'
import CharacterIntroScene from './scenes/CharacterIntroScene'
import PhotoReactionScene from './scenes/PhotoReactionScene'
import QuestionnaireScene from './scenes/QuestionnaireScene'
import ResultsPlaceholderScene from './scenes/ResultsPlaceholderScene'
import FinalMessageScene from './scenes/FinalMessageScene'
import ExitScene from './scenes/ExitScene'
import AdminDashboard from './scenes/AdminDashboard'
import PlatformApp from './platform/PlatformApp'
import RecipientExperience from './platform/RecipientExperience'
import ExperienceResults from './platform/ExperienceResults'
import PlatformAdmin from './platform/PlatformAdmin'

function createSubmissionId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  return `submission-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function App() {
  const { state, dispatch } = useExperienceState()

  // Keep authenticated platform actions working during long-lived browser tabs.
  // Supabase access tokens expire; refresh proactively and when the user returns.
  useEffect(() => {
    let refreshing = false
    const refreshIfNeeded = async (force = false) => {
      const session = readSession()
      if (!session?.refresh_token || refreshing) return
      if (!force && session.expires_at && session.expires_at - Date.now() > 5 * 60 * 1000) return
      refreshing = true
      try {
        await refreshSession(session)
      } finally {
        refreshing = false
      }
    }
    const interval = window.setInterval(() => refreshIfNeeded(true), 45 * 60 * 1000)
    const handleFocus = () => refreshIfNeeded()
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refreshIfNeeded()
    }
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])
  const path = window.location.pathname.replace(/\/+$/, '') || '/'

  // The public platform and the standalone demonstration use separate hostnames.
  const hostname = window.location.hostname.toLowerCase()
  const isPublicPlatformHost = ['connection3.vercel.app', 'connectiontheory.vercel.app', 'connection-theory.vercel.app'].includes(hostname)
    || hostname.startsWith('connection-theory-')
  if (isPublicPlatformHost && path === '/') return <PlatformApp route="/platform" />

  // Preserve the original story and its existing admin route.
  if (path === '/admin') return <AdminDashboard />
  if (path === '/platform-admin') return <PlatformAdmin />
  const recipientMatch = path.match(/^\/(?:experience|e)\/([^/]+)$/)
  if (recipientMatch) return <RecipientExperience token={decodeURIComponent(recipientMatch[1])} />
  const resultsMatch = path.match(/^\/results\/([^/]+)$/)
  if (resultsMatch) return <ExperienceResults experienceId={decodeURIComponent(resultsMatch[1])} />
  if (['/platform', '/dashboard', '/create', '/login', '/register', '/settings', '/forgot-password', '/reset-password'].includes(path)) {
    return <PlatformApp route={path} />
  }

  const handleAdvance = () => dispatch({ type: 'ADVANCE_SCENE' })
  const handleExit = () => dispatch({ type: 'EXIT' })
  const handleAnswer = (questionId, optionId) =>
    dispatch({ type: 'ANSWER', payload: { questionId, optionId } })
  const handleSkip = (questionId) =>
    dispatch({ type: 'SKIP', payload: { questionId } })
  const handleBack = () => dispatch({ type: 'BACK' })

  const handleComplete = async (finalAnswers) => {
    const result = compareAnswers(finalAnswers, DEMO_PARTICIPANT_ANSWERS)
    const submissionId = createSubmissionId()
    dispatch({
      type: 'COMPLETE',
      payload: { result, answers: finalAnswers, submissionId, saveStatus: 'saving' },
    })
    try {
      await saveSubmission({ id: submissionId, answers: finalAnswers, result })
      dispatch({ type: 'SAVE_STATUS', payload: { status: 'saved' } })
    } catch (error) {
      dispatch({ type: 'SAVE_STATUS', payload: { status: 'error', error: error.message } })
    }
  }

  const handleFinalResponse = async (choice) => {
    dispatch({ type: 'FINAL_RESPONSE', payload: choice })
    if (state.saveStatus !== 'saved' || !state.submissionId) {
      dispatch({ type: 'FINAL_SAVE_STATUS', payload: { status: 'blocked' } })
      return
    }
    try {
      await saveFinalResponse(state.submissionId, choice)
      dispatch({ type: 'FINAL_SAVE_STATUS', payload: { status: 'saved' } })
    } catch {
      dispatch({ type: 'FINAL_SAVE_STATUS', payload: { status: 'error' } })
    }
  }

  switch (state.scene) {
    case SCENES.WELCOME: return <WelcomeScene onAdvance={handleAdvance} onExit={handleExit} />
    case SCENES.INTRO: return <IntroScene onAdvance={handleAdvance} onExit={handleExit} />
    case SCENES.CHARACTERS: return <CharacterIntroScene onAdvance={handleAdvance} onExit={handleExit} />
    case SCENES.PHOTO_REACTION: return <PhotoReactionScene onAdvance={handleAdvance} onExit={handleExit} />
    case SCENES.QUESTIONNAIRE:
      return <QuestionnaireScene answers={state.answers} currentQuestionIndex={state.currentQuestionIndex} onAnswer={handleAnswer} onSkip={handleSkip} onBack={handleBack} onComplete={handleComplete} onExit={handleExit} />
    case SCENES.RESULTS:
      return <ResultsPlaceholderScene result={state.result} saveStatus={state.saveStatus} onContinue={() => dispatch({ type: 'CONTINUE_TO_FINAL' })} onExit={handleExit} />
    case SCENES.FINAL:
      return <FinalMessageScene response={state.finalResponse} saveStatus={state.finalSaveStatus} onRespond={handleFinalResponse} onExit={handleExit} />
    case SCENES.EXITED: return <ExitScene />
    default: return null
  }
}

export default App

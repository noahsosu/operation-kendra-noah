import { useExperienceState, SCENES } from './state/experienceState'
import { compareAnswers } from './lib/scoring'
import { NOAH_ANSWERS } from './data/noahAnswers'
import WelcomeScene from './scenes/WelcomeScene'
import IntroScene from './scenes/IntroScene'
import CharacterIntroScene from './scenes/CharacterIntroScene'
import QuestionnaireScene from './scenes/QuestionnaireScene'
import ResultsPlaceholderScene from './scenes/ResultsPlaceholderScene'
import ExitScene from './scenes/ExitScene'

function App() {
  const { state, dispatch } = useExperienceState()

  const handleAdvance = () => dispatch({ type: 'ADVANCE_SCENE' })
  const handleExit = () => dispatch({ type: 'EXIT' })
  const handleAnswer = (questionId, optionId) =>
    dispatch({ type: 'ANSWER', payload: { questionId, optionId } })
  const handleSkip = () => dispatch({ type: 'SKIP' })
  const handleBack = () => dispatch({ type: 'BACK' })

  // The one, clearly defined place the scoring result is computed. The
  // reducer itself never imports or calls compareAnswers() — it only ever
  // receives this already-computed, plain result object as a payload.
  const handleComplete = (finalAnswers) => {
    const result = compareAnswers(finalAnswers, NOAH_ANSWERS)
    dispatch({ type: 'COMPLETE', payload: result })
  }

  switch (state.scene) {
    case SCENES.WELCOME:
      return <WelcomeScene onAdvance={handleAdvance} onExit={handleExit} />

    case SCENES.INTRO:
      return <IntroScene onAdvance={handleAdvance} onExit={handleExit} />

    case SCENES.CHARACTERS:
      return <CharacterIntroScene onAdvance={handleAdvance} onExit={handleExit} />

    case SCENES.QUESTIONNAIRE:
      return (
        <QuestionnaireScene
          answers={state.answers}
          currentQuestionIndex={state.currentQuestionIndex}
          onAnswer={handleAnswer}
          onSkip={handleSkip}
          onBack={handleBack}
          onComplete={handleComplete}
          onExit={handleExit}
        />
      )

    case SCENES.RESULTS:
      return <ResultsPlaceholderScene result={state.result} onExit={handleExit} />

    case SCENES.EXITED:
      return <ExitScene />

    default:
      return null
  }
}

export default App

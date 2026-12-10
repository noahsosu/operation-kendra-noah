import { useExperienceState, SCENES } from './state/experienceState'
import { compareAnswers } from './lib/scoring'
import { NOAH_ANSWERS } from './data/noahAnswers'
import WelcomeScene from './scenes/WelcomeScene'
import IntroScene from './scenes/IntroScene'
import CharacterIntroScene from './scenes/CharacterIntroScene'
import PhotoReactionScene from './scenes/PhotoReactionScene'
import QuestionnaireScene from './scenes/QuestionnaireScene'
import ResultsPlaceholderScene from './scenes/ResultsPlaceholderScene'
import FinalMessageScene from './scenes/FinalMessageScene'
import ExitScene from './scenes/ExitScene'

function App() {
  const { state, dispatch } = useExperienceState()

  const handleAdvance = () => dispatch({ type: 'ADVANCE_SCENE' })
  const handleExit = () => dispatch({ type: 'EXIT' })
  const handleAnswer = (questionId, optionId) =>
    dispatch({ type: 'ANSWER', payload: { questionId, optionId } })
  const handleSkip = (questionId) =>
    dispatch({ type: 'SKIP', payload: { questionId } })
  const handleBack = () => dispatch({ type: 'BACK' })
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
    case SCENES.PHOTO_REACTION:
      return <PhotoReactionScene onAdvance={handleAdvance} onExit={handleExit} />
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
      return (
        <ResultsPlaceholderScene
          result={state.result}
          onContinue={() => dispatch({ type: 'CONTINUE_TO_FINAL' })}
          onExit={handleExit}
        />
      )
    case SCENES.FINAL:
      return (
        <FinalMessageScene
          response={state.finalResponse}
          onRespond={(choice) => dispatch({ type: 'FINAL_RESPONSE', payload: choice })}
          onExit={handleExit}
        />
      )
    case SCENES.EXITED:
      return <ExitScene />
    default:
      return null
  }
}

export default App

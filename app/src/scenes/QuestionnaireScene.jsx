import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import ProgressBar from '../components/ui/ProgressBar'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { QUESTIONS } from '../data/questions'
import './scenes.css'

const SELECTION_PAUSE_MS = 220

export default function QuestionnaireScene({
  answers,
  currentQuestionIndex,
  onAnswer,
  onSkip,
  onBack,
  onComplete,
  onExit,
}) {
  const prefersReducedMotion = useReducedMotion()
  const [pendingOptionId, setPendingOptionId] = useState(null)

  const question = QUESTIONS[currentQuestionIndex]
  const isFirstQuestion = currentQuestionIndex === 0
  const isLastQuestion = currentQuestionIndex === QUESTIONS.length - 1
  const selectedOptionId = pendingOptionId ?? answers[question.id] ?? null

  function advanceWith(optionId) {
    if (isLastQuestion) {
      // The final question: hand the complete answer set to the one,
      // clearly defined completion handler (App.jsx's handleComplete) —
      // this component never calls compareAnswers() itself.
      onComplete(optionId ? { ...answers, [question.id]: optionId } : answers)
    } else if (optionId) {
      onAnswer(question.id, optionId)
    } else {
      onSkip()
    }
    setPendingOptionId(null)
  }

  function handleSelect(optionId) {
    if (pendingOptionId) return // ignore a second tap while one is settling
    setPendingOptionId(optionId)
    if (prefersReducedMotion) {
      advanceWith(optionId)
    } else {
      setTimeout(() => advanceWith(optionId), SELECTION_PAUSE_MS)
    }
  }

  function handleSkip() {
    if (pendingOptionId) return
    advanceWith(null)
  }

  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <ProgressBar current={currentQuestionIndex + 1} total={QUESTIONS.length} />
      <div className="scene__kevin">
        <Kevin expression="standard" size="md" />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={question.id}
          className="scene__body"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
        >
          <p className="question-kevin-intro">{question.kevinIntro}</p>
          <h2 className="question-prompt">{question.prompt}</h2>
          <div className="question-options" role="group" aria-label={question.prompt}>
            {question.options.map((option) => (
              <button
                key={option.id}
                type="button"
                className={
                  option.id === selectedOptionId
                    ? 'question-option question-option--selected'
                    : 'question-option'
                }
                onClick={() => handleSelect(option.id)}
              >
                {option.text}
              </button>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="scene__actions questionnaire__nav">
        <button
          type="button"
          className="nav-button"
          onClick={onBack}
          disabled={isFirstQuestion}
        >
          Back
        </button>
        <button type="button" className="nav-button" onClick={handleSkip}>
          Skip
        </button>
      </div>
    </div>
  )
}

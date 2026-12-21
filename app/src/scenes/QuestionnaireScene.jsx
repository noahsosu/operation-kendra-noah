import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import ProgressBar from '../components/ui/ProgressBar'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { QUESTIONS } from '../data/questions'
import { DEMO_CONFIG } from '../data/demoConfig'
import { getKevinHostWelcome, getKevinQuestionIntro } from '../lib/platformQuestionnaire'
import './scenes.css'

const SELECTION_PAUSE_MS = 220

export default function QuestionnaireScene({ answers, currentQuestionIndex, onAnswer, onSkip, onBack, onComplete, onExit, questions = QUESTIONS, config = DEMO_CONFIG }) {
  const prefersReducedMotion = useReducedMotion()
  const [pendingOptionId, setPendingOptionId] = useState(null)
  const selectionLockRef = useRef(false)
  const timerRef = useRef(null)
  const question = questions[currentQuestionIndex]

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
  }, [])

  if (!question) {
    return (
      <div className="scene">
        <ExitControl onExit={onExit} />
        <div className="scene__kevin"><Kevin expression="suspicious" size="md" /></div>
        <div className="scene__body">
          <h1 className="scene__title">The case needs a reset</h1>
          <p className="scene__text">The production team has misplaced this question. I have dismissed the team. Please leave the investigation and start again.</p>
        </div>
      </div>
    )
  }

  const isFirstQuestion = currentQuestionIndex === 0
  const isLastQuestion = currentQuestionIndex === questions.length - 1
  const isPending = pendingOptionId !== null
  const selectedOptionId = pendingOptionId ?? answers[question.id] ?? null
  const hostWelcome = getKevinHostWelcome({
    creatorName: config.participants.personA.name,
    recipientName: config.participants.personB.name,
  })

  function advanceWith(optionId) {
    if (isLastQuestion) {
      const finalAnswers = { ...answers }
      if (optionId) finalAnswers[question.id] = optionId
      else delete finalAnswers[question.id]
      onComplete(finalAnswers)
    } else if (optionId) onAnswer(question.id, optionId)
    else onSkip(question.id)

    selectionLockRef.current = false
    setPendingOptionId(null)
    timerRef.current = null
  }

  function handleSelect(optionId) {
    if (selectionLockRef.current) return
    selectionLockRef.current = true
    setPendingOptionId(optionId)
    if (prefersReducedMotion) advanceWith(optionId)
    else timerRef.current = window.setTimeout(() => advanceWith(optionId), SELECTION_PAUSE_MS)
  }

  function handleSkip() {
    if (selectionLockRef.current) return
    selectionLockRef.current = true
    advanceWith(null)
  }

  function handleBack() {
    if (!selectionLockRef.current) onBack()
  }

  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <ProgressBar current={currentQuestionIndex + 1} total={QUESTIONS.length} />
      <div className="scene__kevin"><Kevin expression="smirking" size="md" /></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={question.id}
          className="scene__body"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
        >
          <p className="results-eyebrow">KEVIN’S CASE ROOM · CLUE {currentQuestionIndex + 1}</p>
          <p className="question-kevin-intro">{currentQuestionIndex === 0 ? hostWelcome : getKevinQuestionIntro(question, currentQuestionIndex)}</p>
          <h2 className="question-prompt">{question.prompt}</h2>
          <div className="question-options" role="group" aria-label={question.prompt}>
            {question.options.map((option) => (
              <button key={option.id} type="button" className={option.id === selectedOptionId ? 'question-option question-option--selected' : 'question-option'} aria-pressed={option.id === selectedOptionId} disabled={isPending} onClick={() => handleSelect(option.id)}>
                {option.text}
              </button>
            ))}
          </div>
          <p className="scene__text">Your host is watching the evidence develop. No pressure. I only have a clipboard, a magnifying glass and an unreasonable amount of confidence.</p>
        </motion.div>
      </AnimatePresence>
      <div className="scene__actions questionnaire__nav">
        <button type="button" className="nav-button" onClick={handleBack} disabled={isFirstQuestion || isPending}>Back</button>
        <button type="button" className="nav-button" onClick={handleSkip} disabled={isPending}>Skip</button>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { loadPublishedExperience, submitPublicExperienceResponse } from './recipientExperienceApi'
import {
  getKevinHostWelcome,
  getKevinQuestionIntro,
  getKevinSubmissionMessage,
  getQuestionnaireProgress,
  isValidQuestion,
  sanitiseExperienceAnswers,
} from '../lib/platformQuestionnaire'
import './recipientExperience.css'

const EMPTY_QUESTIONS = []

export default function RecipientExperience({ token }) {
  const [experience, setExperience] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [answers, setAnswers] = useState({})
  const [questionIndex, setQuestionIndex] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [finalResponse, setFinalResponse] = useState(null)

  useEffect(() => {
    let active = true
    loadPublishedExperience(token)
      .then((data) => {
        if (!active) return
        const validQuestions = data.questions.filter(isValidQuestion)
        if (!validQuestions.length) throw new Error('This experience does not contain any available questions.')
        setExperience({ ...data, questions: validQuestions })
        setLoadError('')
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'This experience could not be opened.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [token])

  const questions = experience?.questions ?? EMPTY_QUESTIONS
  const question = questions[questionIndex]
  const progress = useMemo(() => getQuestionnaireProgress(questions, answers), [questions, answers])

  function moveNext() {
    setSubmitError('')
    if (questionIndex < questions.length - 1) setQuestionIndex((index) => index + 1)
  }

  function moveBack() {
    setSubmitError('')
    setQuestionIndex((index) => Math.max(0, index - 1))
  }

  async function submitAnswers() {
    const cleaned = sanitiseExperienceAnswers(questions, answers)
    if (!Object.keys(cleaned.answers).length) {
      setSubmitError('Answer at least one question before submitting.')
      return
    }
    if (cleaned.invalidQuestionIds.length) {
      setSubmitError('One of your answers is no longer valid. Please review your responses.')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    try {
      await submitPublicExperienceResponse(token, cleaned.answers, finalResponse)
      setSubmitted(true)
    } catch (error) {
      setSubmitError(error.message || 'Your answers could not be submitted. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const theme = ['rose', 'sage', 'midnight'].includes(experience?.theme) ? experience.theme : 'rose'

  if (loading) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><p>Opening your experience…</p></section></main>
  }

  if (loadError || !experience) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><h1>This link is not available.</h1><p>{loadError || 'The experience could not be found.'}</p></section></main>
  }

  if (submitted) {
    return (
      <main className="recipient-shell">
        <section className={`recipient-card recipient-theme--${theme} recipient-thank-you`}>
          {experience.coverImageUrl && <img className="recipient-cover" src={experience.coverImageUrl} alt="" />}
          <span className="recipient-eyebrow">CASE FILE UPDATED · SUBMISSION RECEIVED</span>
          <h1>Thank you{experience.recipientName ? `, ${experience.recipientName}` : ''}.</h1>
          <p>{experience.closingMessage || 'Your answers have been submitted. Thank you for taking part.'}</p>
          <span className="recipient-kevin-note">{getKevinSubmissionMessage(experience)}</span>
        </section>
      </main>
    )
  }

  return (
    <main className="recipient-shell">
      <section className={`recipient-card recipient-theme--${theme}`}>
        {experience.coverImageUrl && <img className="recipient-cover" src={experience.coverImageUrl} alt="" />}
        <div className="recipient-people">
          {experience.creatorImageUrl && <img src={experience.creatorImageUrl} alt="" />}
          {experience.recipientImageUrl && <img src={experience.recipientImageUrl} alt="" />}
        </div>
        <span className="recipient-eyebrow">KEVIN’S CASE ROOM · HOSTED INVESTIGATION</span>
        <h1>{experience.title}</h1>
        {experience.welcomeMessage && <p className="recipient-welcome">{experience.welcomeMessage}</p>}
        <p className="recipient-kevin">{getKevinHostWelcome(experience)}</p>
        {experience.creatorName && <p className="recipient-byline">Created by {experience.creatorName}</p>}

        <div className="recipient-progress-heading">
          <span>QUESTION {questionIndex + 1} OF {questions.length}</span>
          <span>{progress.answered} answered</span>
        </div>
        <div className="recipient-progress"><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>

        <div className="recipient-question" aria-live="polite">
          <p className="recipient-kevin">{getKevinQuestionIntro(question, questionIndex)}</p>
          <h2>{question.prompt}</h2>
          <div className="recipient-options" role="group" aria-label={question.prompt}>
            {question.options.map((option) => (
              <button
                type="button"
                key={option.id}
                className={answers[question.id] === option.id ? 'recipient-option is-selected' : 'recipient-option'}
                aria-pressed={answers[question.id] === option.id}
                onClick={() => {
                  setAnswers((current) => ({ ...current, [question.id]: option.id }))
                  setSubmitError('')
                }}
              >
                {option.text}
              </button>
            ))}
          </div>
        </div>

        {questionIndex === questions.length - 1 && (
          <section className="recipient-final-choice">
            <span>OPTIONAL · NO PRESSURE</span>
            <h3>Would you like to leave a final response?</h3>
            <p>You can skip this. Your answers will still be submitted.</p>
            <div>
              {[
                ['talk', 'I would be open to talking more'],
                ['not_ready', 'I would like more time'],
                ['no', 'I would rather leave it here'],
              ].map(([value, label]) => (
                <button type="button" key={value} className={finalResponse === value ? 'is-selected' : ''} aria-pressed={finalResponse === value} onClick={() => setFinalResponse((current) => current === value ? null : value)}>{label}</button>
              ))}
            </div>
          </section>
        )}

        {submitError && <p className="recipient-error" role="alert">{submitError}</p>}
        <div className="recipient-actions">
          <button type="button" className="recipient-secondary" onClick={moveBack} disabled={questionIndex === 0 || submitting}>Back</button>
          {questionIndex < questions.length - 1
            ? <button type="button" className="recipient-primary" onClick={moveNext} disabled={submitting}>Continue <span>→</span></button>
            : <button type="button" className="recipient-primary" onClick={submitAnswers} disabled={submitting}>{submitting ? 'Submitting…' : 'Submit answers'} <span>→</span></button>}
          {questionIndex < questions.length - 1 && <button type="button" className="recipient-skip" onClick={moveNext} disabled={submitting}>Skip</button>}
        </div>
        <p className="recipient-privacy">No account is needed. Your answers are shared with the person who created this experience.</p>
      </section>
    </main>
  )
}

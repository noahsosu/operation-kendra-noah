import { useEffect, useMemo, useState } from 'react'
import { loadPublishedExperience, submitPublicExperienceResponse } from './recipientExperienceApi'
import { compareExperienceAnswers } from '../lib/platformScoring'
import {
  getKevinHostWelcome,
  getKevinQuestionIntro,
  getKevinResultCommentary,
  getQuestionnaireProgress,
  isValidQuestion,
  sanitiseExperienceAnswers,
} from '../lib/platformQuestionnaire'
import './recipientExperience.css'

const EMPTY_QUESTIONS = []

function KevinHost({ children, expression = 'Kevin_Standard.webp' }) {
  return (
    <div className="recipient-kevin-host">
      <img src={'/assets/kevin/Kevin/Expression/' + expression} alt="Kevin, your Connection Theory host" />
      <p>{children}</p>
    </div>
  )
}

function ImmediateResults({ result }) {
  const comparison = useMemo(() => compareExperienceAnswers({
    questions: result.questions,
    answersA: result.answers,
    answersB: result.creatorAnswers,
  }), [result])
  const commentary = getKevinResultCommentary(comparison.rawScore)
  return (
    <section className="recipient-card recipient-results-card">
      <span className="recipient-eyebrow">CASE FILE COMPLETE · RESULTS READY</span>
      <h1>The results are in.</h1>
      <KevinHost expression="Kevin_Celebrating.webp">{commentary.line}</KevinHost>
      <div className="recipient-result-score">
        <strong>{comparison.rawScore === null ? '—' : comparison.rawScore + '%'}</strong>
        <span>compatibility with {result.creatorName || 'the creator'}</span>
      </div>
      <p className="recipient-result-summary">
        {result.respondentName}, your answers have been compared with {result.creatorName || 'the creator'}'s answers.
      </p>
      <div className="recipient-result-breakdown">
        {Object.entries(comparison.categoryScores).map(([id, category]) => (
          <div className="recipient-result-category" key={id}>
            <div><span>{category.label}</span><strong>{category.score === null ? '—' : category.score + '%'}</strong></div>
            <div className="recipient-result-track"><span style={{ width: (category.score ?? 0) + '%' }} /></div>
          </div>
        ))}
      </div>
      <h2>Answer comparison</h2>
      <div className="recipient-result-answers">
        {comparison.comparisons.map((row, index) => {
          const question = result.questions.find((item) => item.id === row.questionId)
          return (
            <article className="recipient-result-answer" key={row.questionId}>
              <span>QUESTION {String(index + 1).padStart(2, '0')}</span>
              <h3>{question?.prompt || row.questionId}</h3>
              <div><small>{result.respondentName}</small><p>{row.textA || 'Not answered'}</p></div>
              <div><small>{result.creatorName || 'Creator'}</small><p>{row.textB || 'Not answered'}</p></div>
              <strong>{row.answered ? row.compatibility + '% alignment' : 'Not compared'}</strong>
            </article>
          )
        })}
      </div>
      {result.closingMessage && <p className="recipient-closing-message">{result.closingMessage}</p>}
      <p className="recipient-result-disclaimer">This is a playful comparison of selected answers, not a scientific measure or prediction of compatibility.</p>
      <a className="recipient-primary recipient-join-link" href="/register">Try Connection Theory for yourself <span>→</span></a>
      <p className="recipient-result-footer">Some connections are worth investigating.</p>
    </section>
  )
}

export default function RecipientExperience({ token }) {
  const [experience, setExperience] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [respondentName, setRespondentName] = useState('')
  const [started, setStarted] = useState(false)
  const [briefed, setBriefed] = useState(false)
  const [answers, setAnswers] = useState({})
  const [questionIndex, setQuestionIndex] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedResult, setSubmittedResult] = useState(null)

  useEffect(() => {
    let active = true
    loadPublishedExperience(token)
      .then((data) => {
        if (!active) return
        const validQuestions = data.questions.filter((question) => isValidQuestion(question) && question.options?.length === 4)
        if (!validQuestions.length) throw new Error('This experience does not contain any available four-option questions.')
        setExperience({ ...data, questions: validQuestions })
        setLoadError('')
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'This experience could not be opened.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  const questions = experience?.questions ?? EMPTY_QUESTIONS
  const question = questions[questionIndex]
  const progress = useMemo(() => getQuestionnaireProgress(questions, answers), [questions, answers])
  const theme = ['rose', 'sage', 'midnight'].includes(experience?.theme) ? experience.theme : 'rose'

  function moveNext() {
    setSubmitError('')
    if (!answers[question?.id]) {
      setSubmitError('Choose an answer before continuing.')
      return
    }
    if (questionIndex < questions.length - 1) setQuestionIndex((index) => index + 1)
  }

  function moveBack() {
    setSubmitError('')
    if (questionIndex > 0) setQuestionIndex((index) => Math.max(0, index - 1))
    else setBriefed(false)
  }

  async function submitAnswers() {
    const cleaned = sanitiseExperienceAnswers(questions, answers)
    if (cleaned.invalidQuestionIds.length || Object.keys(cleaned.answers).length !== questions.length) {
      setSubmitError('Please answer every question before submitting.')
      return
    }
    if (respondentName.trim().length < 1 || respondentName.trim().length > 80) {
      setSubmitError('Enter your name before submitting.')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    try {
      const result = await submitPublicExperienceResponse(token, respondentName.trim(), cleaned.answers)
      setSubmittedResult(result)
    } catch (error) {
      setSubmitError(error.message || 'Your answers could not be submitted. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><p>Opening your experience…</p></section></main>
  if (loadError || !experience) return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><h1>This link is not available.</h1><p>{loadError || 'The experience could not be found.'}</p></section></main>
  if (submittedResult) return <main className="recipient-shell"><ImmediateResults result={submittedResult} /></main>

  if (!experience.participationOpen || experience.alreadyCompleted) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><h1>{experience.alreadyCompleted ? 'This experience is complete.' : 'This experience is closed.'}</h1><p>{experience.alreadyCompleted ? 'This individual experience has already received its response.' : 'The creator has paused new responses. Any completed results remain saved.'}</p><a className="recipient-primary recipient-join-link" href="/register">Try Connection Theory for yourself <span>→</span></a></section></main>
  }

  return (
    <main className="recipient-shell">
      <section className={'recipient-card recipient-theme--' + theme}>
        {experience.coverImageUrl && <img className="recipient-cover" src={experience.coverImageUrl} alt="" />}
        <div className="recipient-people">
          <div className="recipient-person">{experience.creatorImageUrl ? <img src={experience.creatorImageUrl} alt={experience.creatorName || 'Creator'} /> : <span className="recipient-avatar-fallback" aria-label={`${experience.creatorName || 'Creator'} default avatar`}><b>{(experience.creatorName || 'C').slice(0, 1).toUpperCase()}</b><i aria-hidden="true">✦</i></span>}</div>
          <div className="recipient-person">{experience.recipientImageUrl ? <img src={experience.recipientImageUrl} alt={experience.recipientName || 'Group'} /> : <span className="recipient-avatar-fallback" aria-label={`${experience.recipientName || 'Group'} default avatar`}><b>{(experience.recipientName || 'G').slice(0, 1).toUpperCase()}</b><i aria-hidden="true">✦</i></span>}</div>
        </div>
        <span className="recipient-eyebrow">KEVIN’S CASE ROOM · HOSTED INVESTIGATION</span>
        <h1>{experience.title}</h1>
        {experience.welcomeMessage && <p className="recipient-welcome">{experience.welcomeMessage}</p>}
        <KevinHost>{getKevinHostWelcome({ ...experience, recipientName: respondentName || experience.recipientName })}</KevinHost>
        {experience.creatorName && <p className="recipient-byline">Created by {experience.creatorName}</p>}

        {!started ? (
          <form className="recipient-name-form" onSubmit={(event) => { event.preventDefault(); if (respondentName.trim()) setStarted(true) }}>
            <label htmlFor="respondent-name">What should we call you?</label>
            <input id="respondent-name" value={respondentName} onChange={(event) => setRespondentName(event.target.value)} maxLength={80} minLength={1} placeholder="Enter your name" required />
            <button type="submit" className="recipient-primary">Meet your investigator <span>→</span></button>
            <p className="recipient-privacy">No account is needed. Your name and answers will be shared with the creator.</p>
          </form>
        ) : !briefed ? (
          <section className="recipient-briefing recipient-scene">
            <span className="recipient-eyebrow">THE CASE BRIEFING</span>
            <h2>Before we begin, a word from your investigator.</h2>
            <div className="recipient-kevin-feature">
              <img src="/assets/kevin/Kevin/Expression/Kevin_Thinking.webp" alt="Kevin, your investigator" />
              <div><span>KEVIN · CHIEF INVESTIGATOR</span><p>{experience.creatorName || 'The creator'} has already submitted their answers. Your task is to answer honestly. Mine is to examine the evidence, keep the record straight and deliver the findings with exceptional professionalism. I make no promises about the eyebrow.</p></div>
            </div>
            <p className="recipient-briefing-note">There are {questions.length} questions. Take your time. Your answers will be compared with {experience.creatorName || 'the creator'}'s answers when you finish.</p>
            <div className="recipient-briefing-actions">
              <button type="button" className="recipient-secondary" onClick={() => setStarted(false)}>Change my name</button>
              <button type="button" className="recipient-primary" onClick={() => setBriefed(true)}>Begin the investigation <span>→</span></button>
            </div>
          </section>
        ) : (
          <>
            <div className="recipient-progress-heading">
              <span>QUESTION {questionIndex + 1} OF {questions.length}</span>
              <span>{progress.answered} answered</span>
            </div>
            <div className="recipient-progress"><span style={{ width: ((questionIndex + 1) / questions.length * 100) + '%' }} /></div>
            <div className="recipient-question recipient-scene" aria-live="polite">
              <KevinHost>{getKevinQuestionIntro(question, questionIndex)}</KevinHost>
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
            {submitError && <p className="recipient-error" role="alert">{submitError}</p>}
            <div className="recipient-actions">
              <button type="button" className="recipient-secondary" onClick={moveBack} disabled={submitting}>Back</button>
              {questionIndex < questions.length - 1
                ? <button type="button" className="recipient-primary" onClick={moveNext} disabled={submitting}>Continue <span>→</span></button>
                : <button type="button" className="recipient-primary" onClick={submitAnswers} disabled={submitting || !answers[question?.id]}>{submitting ? 'Submitting…' : 'See my results'} <span>→</span></button>}
            </div>
          </>
        )}
      </section>
    </main>
  )
}

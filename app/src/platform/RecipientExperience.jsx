import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Kevin from '../components/kevin/Kevin'
import { getKevinHostWelcome, getKevinQuestionIntro, getKevinSubmissionMessage, getQuestionnaireProgress, isValidQuestion, sanitiseExperienceAnswers } from '../lib/platformQuestionnaire'
import { loadPublishedExperience, submitPublicExperienceResponse } from './recipientExperienceApi'
import './recipientExperience.css'

const EMPTY_QUESTIONS = []
const THEMES = ['rose', 'sage', 'midnight', 'ocean', 'amber']

function PhotoCard({ src, name, label }) {
  return (
    <figure className="recipient-person">
      <div className="recipient-person-photo">
        {src ? <img src={src} alt={name || label} /> : <span aria-hidden="true">{(name || label || '?').slice(0, 1).toUpperCase()}</span>}
      </div>
      <figcaption><small>{label}</small><strong>{name || 'A participant'}</strong></figcaption>
    </figure>
  )
}

function StoryButton({ children, onClick, secondary = false, disabled = false }) {
  return <button type="button" className={secondary ? 'recipient-story-button recipient-story-button--secondary' : 'recipient-story-button'} onClick={onClick} disabled={disabled}>{children}</button>
}

export default function RecipientExperience({ token }) {
  const [experience, setExperience] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [stage, setStage] = useState('welcome')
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
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  const questions = experience?.questions ?? EMPTY_QUESTIONS
  const question = questions[questionIndex]
  const progress = useMemo(() => getQuestionnaireProgress(questions, answers), [questions, answers])
  const theme = THEMES.includes(experience?.theme) ? experience.theme : 'rose'
  const creatorName = experience?.creatorName?.trim() || 'the creator'
  const recipientName = experience?.recipientName?.trim() || 'our guest'

  function nextQuestion() {
    setSubmitError('')
    if (questionIndex < questions.length - 1) setQuestionIndex((index) => index + 1)
    else setStage('closing')
  }

  function previousQuestion() {
    setSubmitError('')
    if (questionIndex > 0) setQuestionIndex((index) => index - 1)
    else setStage('photo')
  }

  function skipQuestion() {
    setAnswers((current) => {
      const next = { ...current }
      delete next[question.id]
      return next
    })
    nextQuestion()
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
      setStage('submitted')
    } catch (error) {
      setSubmitError(error.message || 'Your answers could not be submitted. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><p>Kevin is preparing the case file…</p></section></main>
  }

  if (loadError || !experience) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><h1>This link is not available.</h1><p>{loadError || 'The experience could not be found.'}</p></section></main>
  }

  if (submitted) {
    return (
      <main className="recipient-shell">
        <section className={`recipient-card recipient-theme--${theme} recipient-story-card recipient-thank-you`}>
          <div className="recipient-kevin-stage"><Kevin expression="celebrating" size="lg" /></div>
          <span className="recipient-eyebrow">CASE FILE UPDATED · SUBMISSION RECEIVED</span>
          <h1>Case file complete.</h1>
          <p className="recipient-story-copy">Thank you{experience.recipientName ? `, ${experience.recipientName}` : ''}. Your answers have been delivered to {creatorName}.</p>
          <p className="recipient-kevin-note">{getKevinSubmissionMessage(experience)}</p>
          <p className="recipient-story-copy">{experience.closingMessage || 'Thank you for taking part in this little investigation.'}</p>
          <span className="recipient-signoff">Connection Theory · Some connections are worth investigating.</span>
        </section>
      </main>
    )
  }

  return (
    <main className="recipient-shell">
      <section className={`recipient-card recipient-theme--${theme} recipient-story-card`}>
        <div className="recipient-story-topline"><span>CONNECTION THEORY</span><span>KEVIN’S CASE ROOM</span></div>
        {experience.coverImageUrl ? <img className="recipient-cover" src={experience.coverImageUrl} alt="" /> : <div className="recipient-cover-placeholder">A case file made for this connection</div>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stage === 'questions' ? `question-${question?.id || questionIndex}` : stage}
            className="recipient-story-scene"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            {stage === 'welcome' && <>
              <div className="recipient-kevin-stage"><Kevin expression="smirking" size="lg" /></div>
              <span className="recipient-eyebrow">YOUR HOST · CHIEF INVESTIGATOR</span>
              <h1>{experience.title}</h1>
              <p className="recipient-story-copy">{experience.welcomeMessage || 'A new connection. A few questions. One very interested detective.'}</p>
              <p className="recipient-kevin-note">Welcome to the investigation. I’m Kevin: your host, chief investigator and the only bear in this room qualified to say “objection” with a straight face. I’ll guide you through the clues. No promises about my opinions.</p>
              <div className="recipient-story-actions"><StoryButton onClick={() => setStage('intro')}>Kevin, take the stage <span>→</span></StoryButton></div>
            </>}

            {stage === 'intro' && <>
              <div className="recipient-kevin-stage"><Kevin expression="laughing" size="lg" /></div>
              <span className="recipient-eyebrow">LIVE FROM THE CASE ROOM</span>
              <h1>Here’s how this investigation works.</h1>
              <p className="recipient-story-copy">Two people. One case file. A collection of questions that may reveal where your answers line up and where they take completely different routes.</p>
              <p className="recipient-kevin-note">I’ll introduce the case, guide you through the questions and provide commentary with the confidence of a bear who has never once been asked to leave a press conference. Answer honestly. Skip anything you prefer not to answer.</p>
              <div className="recipient-story-actions"><StoryButton secondary onClick={() => setStage('welcome')}>Back</StoryButton><StoryButton onClick={() => setStage('people')}>Introduce the participants <span>→</span></StoryButton></div>
            </>}

            {stage === 'people' && <>
              <div className="recipient-kevin-stage"><Kevin expression="standard" size="lg" /></div>
              <span className="recipient-eyebrow">MEET THE PEOPLE BEHIND THE CASE</span>
              <h1>{creatorName} and {recipientName}</h1>
              <p className="recipient-story-copy">Allow me to introduce the people at the centre of today’s investigation. One set of answers is already on file. The other side is about to be completed.</p>
              <div className="recipient-people-grid">
                <PhotoCard src={experience.creatorImageUrl} name={experience.creatorName} label="THE CASE CREATOR" />
                <PhotoCard src={experience.recipientImageUrl} name={experience.recipientName} label="OUR GUEST" />
              </div>
              <p className="recipient-kevin-note">And I’m Kevin. Host, investigator and the person keeping this production from descending into chaos. You’re welcome.</p>
              <div className="recipient-story-actions"><StoryButton secondary onClick={() => setStage('intro')}>Back</StoryButton><StoryButton onClick={() => setStage('photo')}>Let’s inspect the evidence <span>→</span></StoryButton></div>
            </>}

            {stage === 'photo' && <>
              <div className="recipient-kevin-stage"><Kevin expression="shocked" size="lg" /></div>
              <span className="recipient-eyebrow">THE HOST HAS REVIEWED THE VISUAL EVIDENCE</span>
              <h1>A strong opening for our case.</h1>
              <p className="recipient-story-copy">“Well, well. {creatorName} and {recipientName}. An interesting cast. I approve of the casting. Nobody asked, but that has never stopped a host.”</p>
              <p className="recipient-kevin-note">“A photograph is an introduction, not a full biography. Let’s investigate what’s underneath the first impression. I’ll keep the show moving. You provide the honest answers.”</p>
              <div className="recipient-story-actions"><StoryButton secondary onClick={() => setStage('people')}>Back</StoryButton><StoryButton onClick={() => setStage('questions')}>Start the investigation <span>→</span></StoryButton></div>
            </>}

            {stage === 'questions' && question && <>
              <div className="recipient-question-host"><Kevin expression="smirking" size="md" /><div><span className="recipient-eyebrow">KEVIN’S CASE ROOM</span><strong>Clue {questionIndex + 1} of {questions.length}</strong></div></div>
              <div className="recipient-progress-heading"><span>INVESTIGATION PROGRESS</span><span>{progress.answered} answered</span></div>
              <div className="recipient-progress"><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
              <p className="recipient-kevin-note">{getKevinQuestionIntro(question, questionIndex)}</p>
              <h1 className="recipient-question-title">{question.prompt}</h1>
              <div className="recipient-options" role="group" aria-label={question.prompt}>
                {question.options.map((option) => <button type="button" key={option.id} className={answers[question.id] === option.id ? 'recipient-option is-selected' : 'recipient-option'} aria-pressed={answers[question.id] === option.id} onClick={() => { setAnswers((current) => ({ ...current, [question.id]: option.id })); setSubmitError('') }}>{option.text}</button>)}
              </div>
              <p className="recipient-question-aside">Your host is watching the evidence develop. No pressure. I only have a clipboard, a magnifying glass and an unreasonable amount of confidence.</p>
              {submitError && <p className="recipient-error" role="alert">{submitError}</p>}
              <div className="recipient-story-actions recipient-question-actions">
                <StoryButton secondary onClick={previousQuestion}>Back</StoryButton>
                <StoryButton onClick={nextQuestion}>{questionIndex === questions.length - 1 ? 'Review the case' : 'Next question'} <span>→</span></StoryButton>
                <button type="button" className="recipient-skip" onClick={skipQuestion}>Skip this question</button>
              </div>
            </>}

            {stage === 'closing' && <>
              <div className="recipient-kevin-stage"><Kevin expression="celebrating" size="lg" /></div>
              <span className="recipient-eyebrow">KEVIN’S CLOSING REMARKS</span>
              <h1>Before the evidence is filed…</h1>
              <p className="recipient-story-copy">You’ve reached the end of the investigation. Your answers will be sent to {creatorName} so the two sides can be compared.</p>
              <p className="recipient-kevin-note">My official report: you made it to the end, nobody had to interrogate a witness, and my clipboard remains in excellent condition. I call that a successful production.</p>
              <div className="recipient-final-choice">
                <span>OPTIONAL · NO PRESSURE</span>
                <h3>Would you like to leave a final response?</h3>
                <p>You can skip this. Your answers will still be submitted.</p>
                {[[ 'talk', 'I would be open to talking more' ], [ 'not_ready', 'I would like more time' ], [ 'no', 'I would rather leave it here' ]].map(([value, label]) => <button type="button" key={value} className={finalResponse === value ? 'is-selected' : ''} aria-pressed={finalResponse === value} onClick={() => setFinalResponse((current) => current === value ? null : value)}>{label}</button>)}
              </div>
              {submitError && <p className="recipient-error" role="alert">{submitError}</p>}
              <div className="recipient-story-actions"><StoryButton secondary onClick={() => { setQuestionIndex(questions.length - 1); setStage('questions') }}>Back to answers</StoryButton><StoryButton onClick={submitAnswers} disabled={submitting}>{submitting ? 'Filing the evidence…' : 'Submit my answers'} <span>→</span></StoryButton></div>
            </>}
          </motion.div>
        </AnimatePresence>
        <p className="recipient-privacy">No account is needed. Your answers are shared with the person who created this experience.</p>
      </section>
    </main>
  )
}

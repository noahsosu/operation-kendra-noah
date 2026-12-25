import { useMemo, useState } from 'react'
import WelcomeScene from '../scenes/WelcomeScene'
import IntroScene from '../scenes/IntroScene'
import CharacterIntroScene from '../scenes/CharacterIntroScene'
import PhotoReactionScene from '../scenes/PhotoReactionScene'
import QuestionnaireScene from '../scenes/QuestionnaireScene'
import ResultsPlaceholderScene from '../scenes/ResultsPlaceholderScene'
import FinalMessageScene from '../scenes/FinalMessageScene'
import ExitScene from '../scenes/ExitScene'
import { submitPublicExperienceResponse, updatePublicExperienceFinalResponse } from './recipientExperienceApi'
import './customerDemoExperience.css'

const THEME_NAMES = ['rose', 'sage', 'midnight', 'ocean', 'amber']

export default function CustomerDemoExperience({ experience, token }) {
  const [respondentName, setRespondentName] = useState('')\n  const [nameError, setNameError] = useState('')\n  const [scene, setScene] = useState(experience.experienceMode === 'group' ? 'name' : 'welcome')
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle')
  const [finalResponse, setFinalResponse] = useState(null)
  const [responseId, setResponseId] = useState(null)
  const [finalSaveStatus, setFinalSaveStatus] = useState('idle')
  const [submitError, setSubmitError] = useState('')

  const questions = experience.questions || []
  const creatorName = experience.creatorName?.trim() || 'The creator'
  const recipientName = (respondentName || experience.recipientName)?.trim() || 'Our guest'
  const theme = THEME_NAMES.includes(experience.theme) ? experience.theme : 'rose'
  const config = useMemo(() => ({
    productName: experience.title || 'Connection Theory',
    tagline: 'Some connections are worth investigating.',
    participants: {
      personA: { name: creatorName, role: 'the creator whose answers are already on file', photo: experience.creatorImageUrl || '' },
      personB: { name: recipientName, role: 'the guest completing the other side of the comparison', photo: experience.recipientImageUrl || '' },
    },
    detective: { name: 'Kevin', role: 'host, chief investigator and self-appointed executive producer' },
    copy: {
      welcome: 'Welcome to the investigation. I’m Kevin: your host, chief investigator and the only bear in this room qualified to say “objection” with a straight face. I’ll guide you through the clues, keep the proceedings lively and try not to let my personal opinions contaminate the evidence. No promises.',
      intro: 'Two people. One case file. A collection of questions that may reveal where your answers line up and where they take completely different routes. This is a playful comparison, not a scientific verdict. I host the show; the answers do the talking.',
      invitation: 'Allow me to introduce the people at the centre of today’s investigation. One set of answers is already on file. The other side is about to be completed. I have reviewed the evidence so far, and naturally, I have several opinions.',
      finalMessage: experience.closingMessage || 'You have reached the end of the investigation. Compare your answers, talk about the surprises and decide what the connection means yourselves. I provide the commentary; I do not make the decisions.',
    },
  }), [experience, creatorName, recipientName])

  function advance() {
    const order = ['welcome', 'intro', 'characters', 'photoReaction', 'questionnaire']
    const index = order.indexOf(scene)
    setScene(order[index + 1] || scene)
  }

  function saveAnswer(questionId, optionId) {
    setAnswers((current) => ({ ...current, [questionId]: optionId }))
    setQuestionIndex((index) => index + 1)
  }

  function skipAnswer(questionId) {
    setAnswers((current) => {
      const next = { ...current }
      delete next[questionId]
      return next
    })
    setQuestionIndex((index) => index + 1)
  }

  async function completeQuestionnaire(finalAnswers) {
    setAnswers(finalAnswers)
    setSaveStatus('saving')
    setScene('results')
    try {
      const saved = await submitPublicExperienceResponse(token, finalAnswers, null, experience.experienceMode === 'group' ? respondentName : '')
      setResponseId(saved?.responseId || null)
      if (!saved?.result) throw new Error('The compatibility result was not returned. Please contact the experience creator.')
      setResult(saved.result)
      setSaveStatus('saved')
    } catch (error) {
      setSaveStatus('error')
      setSubmitError(error.message || 'The response could not be saved.')
    }
  }

  async function saveFinalResponse(choice) {
    setFinalResponse(choice)
    setFinalSaveStatus('saving')
    try {
      await updatePublicExperienceFinalResponse(token, responseId, choice === 'later' ? 'not_ready' : 'talk')
      setFinalSaveStatus('saved')
    } catch (error) {
      setFinalSaveStatus('error')
    }
  }

  const themed = `customer-demo-experience customer-demo-theme--${theme}`

  if (scene === 'name') return <div className={themed}><main className="recipient-name-shell"><section className="recipient-name-card"><span className="recipient-brand">Connection Theory</span><span className="recipient-kicker">BEFORE WE BEGIN</span><h1>What should we call you?</h1><p>This is a group experience. Add your name so the creator can recognise your response in their dashboard.</p><form onSubmit={(event) => { event.preventDefault(); const name = respondentName.trim(); if (name.length < 2 || name.length > 80) { setNameError('Enter a name between 2 and 80 characters.'); return } setNameError(''); setScene('welcome') }}><label htmlFor="respondent-name">Your name</label><input id="respondent-name" value={respondentName} onChange={(event) => { setRespondentName(event.target.value); setNameError('') }} maxLength={80} autoComplete="name" placeholder="Enter your name" required /><button type="submit">Continue <span>→</span></button>{nameError && <p role="alert">{nameError}</p>}</form></section></main></div>
  if (scene === 'welcome') return <div className={themed}><WelcomeScene config={config} onAdvance={advance} onExit={() => setScene('exited')} /></div>
  if (scene === 'intro') return <div className={themed}><IntroScene config={config} onAdvance={advance} onExit={() => setScene('exited')} /></div>
  if (scene === 'characters') return <div className={themed}><CharacterIntroScene config={config} onAdvance={advance} onExit={() => setScene('exited')} /></div>
  if (scene === 'photoReaction') return <div className={themed}><PhotoReactionScene config={config} onAdvance={advance} onExit={() => setScene('exited')} /></div>
  if (scene === 'questionnaire') return <div className={themed}><QuestionnaireScene questions={questions} config={config} answers={answers} currentQuestionIndex={questionIndex} onAnswer={saveAnswer} onSkip={skipAnswer} onBack={() => setQuestionIndex((index) => Math.max(0, index - 1))} onComplete={completeQuestionnaire} onExit={() => setScene('exited')} /></div>
  if (scene === 'results') return <div className={themed}><ResultsPlaceholderScene result={result} questions={questions} config={config} saveStatus={saveStatus} onContinue={() => setScene('final')} onExit={() => setScene('exited')} />{submitError && <p className="customer-demo-save-error">{submitError}</p>}</div>
  if (scene === 'final') return <div className={themed}><FinalMessageScene config={config} response={finalResponse} saveStatus={finalSaveStatus} onRespond={saveFinalResponse} onExit={() => setScene('exited')} /></div>
  return <div className={themed}><ExitScene /></div>
}

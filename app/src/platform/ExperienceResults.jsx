import { useEffect, useState } from 'react'
import { loadCustomerExperienceResults } from './experienceResultsApi'
import { calculateGroupCompatibility, compareExperienceAnswers } from '../lib/platformScoring'
import { setExperienceParticipation } from './platformCloud'
import { readSession } from '../lib/platformAuth'
import { getKevinResultCommentary } from '../lib/platformQuestionnaire'
import './experienceResults.css'

function ResponseComparison({ experience, response }) {
  const [showDetails, setShowDetails] = useState(false)
  const comparison = compareExperienceAnswers({
    questions: experience.questions || [],
    answersA: response.answers || {},
    answersB: experience.creatorAnswers || {},
  })
  const commentary = getKevinResultCommentary(comparison.rawScore)

  return (
    <article className="result-response-card">
      <div className="result-response-heading">
        <div>
          <span className="platform-kicker">COMPLETED BY</span>
          <h2>{response.recipientName || 'Anonymous recipient'}</h2>
          <p>{response.submittedAt ? new Date(response.submittedAt).toLocaleString() : 'Submission date unavailable'}</p>
        </div>
        <div className="result-score"><strong>{comparison.rawScore === null ? '—' : `${comparison.rawScore}%`}</strong><span>comparison</span></div>
      </div>
      <p className="result-kevin-commentary">{commentary.line}</p>
      <div className="result-response-meta"><span>{comparison.answeredCount} of {comparison.totalQuestionCount} questions compared</span><span>{comparison.sharedAnswers.length} same answers · {comparison.differences.length} different</span><span>Completed</span></div>
      <div className="result-category-list">
        {Object.entries(comparison.categoryScores).map(([key, category]) => (
          <div className="result-category-row" key={key}>
            <div><span>{category.label}</span><strong>{category.score === null ? '—' : `${category.score}%`}</strong></div>
            <div className="result-category-track"><span style={{ width: `${category.score ?? 0}%` }} /></div>
          </div>
        ))}
      </div>
      <button className="text-action result-details-toggle" type="button" onClick={() => setShowDetails((value) => !value)}>{showDetails ? 'Hide answer details −' : 'View answer details +'}</button>
      {showDetails && (
        <div className="result-detail-list">
          {comparison.comparisons.map((row, index) => {
            const question = experience.questions.find((item) => item.id === row.questionId)
            return (
              <div className="result-detail-row" key={row.questionId}>
                <span className="result-detail-number">{String(index + 1).padStart(2, '0')}</span>
                <div><strong>{question?.prompt || row.questionId}</strong><p><b>Their answer:</b> {row.textA || 'Skipped'}</p><p><b>Your answer:</b> {row.textB || 'Not answered'}</p></div>
                <span className={row.answered && row.optionA === row.optionB ? 'result-match' : 'result-difference'}>{!row.answered ? 'Not compared' : row.optionA === row.optionB ? 'Same' : `${row.compatibility}%`}</span>
              </div>
            )
          })}
        </div>
      )}
    </article>
  )
}

export default function ExperienceResults({ experienceId }) {
  const [data, setData] = useState(null)
  const [participationBusy, setParticipationBusy] = useState(false)
  const [participationError, setParticipationError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let hasLoaded = false
    const refreshResults = () => {
      if (document.visibilityState === 'hidden') return
      loadCustomerExperienceResults(experienceId)
        .then((result) => { if (active) { setData(result); setError(''); hasLoaded = true } })
        .catch((reason) => { if (active && !hasLoaded) setError(reason.message || 'Could not load results.') })
        .finally(() => { if (active) setLoading(false) })
    }
    refreshResults()
    const interval = window.setInterval(refreshResults, 30000)
    window.addEventListener('focus', refreshResults)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshResults)
    }
  }, [experienceId])

  if (loading) return <main className="results-page-shell"><section className="results-page-panel"><p>Loading your results…</p></section></main>
  if (error) return <main className="results-page-shell"><section className="results-page-panel"><a href="/dashboard">← Workspace</a><h1>Results are not available yet.</h1><p>{error}</p><p className="prototype-note">Check that the experience has been published and that your account is connected. If the problem continues, try signing in again.</p></section></main>

  const experience = data.experience
  const responses = Array.isArray(data.responses) ? data.responses : []
  const groupScores = responses.map((response) => compareExperienceAnswers({ questions: experience.questions || [], answersA: response.answers || {}, answersB: experience.creatorAnswers || {} }).rawScore)
  const groupSummary = calculateGroupCompatibility(groupScores)
  async function toggleParticipation() {
    setParticipationBusy(true)
    setParticipationError('')
    try {
      const result = await setExperienceParticipation(experienceId, !experience.participationOpen, readSession())
      setData((current) => ({ ...current, experience: { ...current.experience, participationOpen: result.participationOpen } }))
    } catch (reason) {
      setParticipationError(reason.message || 'Could not update this experience.')
    } finally {
      setParticipationBusy(false)
    }
  }

  return (
    <main className="results-page-shell">
      <header className="results-page-topbar"><a href="/dashboard">← Workspace</a><span>EXPERIENCE RESULTS</span></header>
      <section className="results-page-content">
        <span className="platform-kicker">YOUR EXPERIENCE</span>
        <h1>{experience.title}</h1>
        <p className="dashboard-intro">Review completed responses and compare each person with your answers.</p><p className="result-score-disclaimer">The comparison is a playful reflection of selected answers, not a scientific compatibility test or a prediction about a relationship.</p>
        <div className="results-overview-stats"><div><strong>{responses.length}</strong><span>completed responses</span></div><div><strong>{(experience.questions || []).length}</strong><span>questions in this experience</span></div></div>
        {experience.experienceMode === 'group' && <section className="group-results-summary"><span className="platform-kicker">OVERALL GROUP COMPATIBILITY</span><strong>{groupSummary.rawScore === null ? '—' : groupSummary.rawScore + '%'}</strong><p>Average of {groupSummary.participantCount} completed comparisons with you. The score updates when a new person completes the experience.</p></section>}
        <section className="experience-participation-control"><div><strong>{experience.participationOpen ? 'Accepting responses' : 'Responses paused'}</strong><p>{experience.participationOpen ? 'People with your link can still complete this experience.' : 'The link stays available, but new responses are paused.'}</p></div><button className="platform-button platform-button--small" type="button" onClick={toggleParticipation} disabled={participationBusy}>{participationBusy ? 'Saving…' : experience.participationOpen ? 'Close experience' : 'Reopen experience'}</button></section>
        {participationError && <p className="account-notice account-error" role="alert">{participationError}</p>}
        {!Object.keys(experience.creatorAnswers || {}).length && <p className="account-notice">You have not completed your own answers yet. Your side of the comparison will remain blank until you do.</p>}
        {responses.length
          ? <div className="results-response-list">{responses.map((response) => <ResponseComparison key={response.id} experience={experience} response={response} />)}</div>
          : <div className="empty-experiences"><span className="empty-icon">♡</span><h3>No responses yet.</h3><p>Share your published experience link. Responses will appear here after someone submits their answers.</p></div>}
      </section>
    </main>
  )
}

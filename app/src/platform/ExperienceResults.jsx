import { useEffect, useState } from 'react'
import { loadCustomerExperienceResults } from './experienceResultsApi'
import { compareExperienceAnswers } from '../lib/platformScoring'
import { getKevinResultCommentary } from '../lib/platformQuestionnaire'
import './experienceResults.css'

function finalResponseLabel(value) {
  const labels = {
    talk: 'Open to talking more',
    not_ready: 'Not ready yet',
    no: 'Not interested',
  }
  return labels[value] || 'No final response recorded'
}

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
          <span className="platform-kicker">RECIPIENT RESPONSE</span>
          <h2>{response.recipientName || 'Anonymous recipient'}</h2>
          <p>{response.submittedAt ? new Date(response.submittedAt).toLocaleString() : 'Submission date unavailable'}</p>
        </div>
        <div className="result-score"><strong>{comparison.rawScore === null ? '—' : `${comparison.rawScore}%`}</strong><span>comparison</span></div>
      </div>
      <p className="result-kevin-commentary">{commentary.line}</p>
      <div className="result-response-meta"><span>{comparison.answeredCount} of {comparison.totalQuestionCount} questions compared</span><span>{comparison.sharedAnswers.length} same answers · {comparison.differences.length} different</span><span>{finalResponseLabel(response.finalResponse)}</span></div>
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    loadCustomerExperienceResults(experienceId)
      .then((result) => { if (active) setData(result) })
      .catch((reason) => { if (active) setError(reason.message || 'Could not load results.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [experienceId])

  if (loading) return <main className="results-page-shell"><section className="results-page-panel"><p>Loading your results…</p></section></main>
  if (error) return <main className="results-page-shell"><section className="results-page-panel"><a href="/dashboard">← Workspace</a><h1>Results are not available yet.</h1><p>{error}</p><p className="prototype-note">Check that the experience has been published and that your account is connected. If the problem continues, try signing in again.</p></section></main>

  const experience = data.experience
  const responses = Array.isArray(data.responses) ? data.responses : []

  return (
    <main className="results-page-shell">
      <header className="results-page-topbar"><a href="/dashboard">← Workspace</a><span>EXPERIENCE RESULTS</span></header>
      <section className="results-page-content">
        <span className="platform-kicker">YOUR EXPERIENCE</span>
        <h1>{experience.title}</h1>
        <p className="dashboard-intro">Review responses, compare answers and read the final response.</p><p className="result-score-disclaimer">The comparison is a playful reflection of selected answers, not a scientific compatibility test or a prediction about a relationship.</p>
        <div className="results-overview-stats"><div><strong>{responses.length}</strong><span>responses received</span></div><div><strong>{(experience.questions || []).length}</strong><span>questions in this experience</span></div></div>
        {!Object.keys(experience.creatorAnswers || {}).length && <p className="account-notice">You have not completed your own answers yet. Your side of the comparison will remain blank until you do.</p>}
        {responses.length
          ? <div className="results-response-list">{responses.map((response) => <ResponseComparison key={response.id} experience={experience} response={response} />)}</div>
          : <div className="empty-experiences"><span className="empty-icon">♡</span><h3>No responses yet.</h3><p>Share your published experience link. Responses will appear here after someone submits their answers.</p></div>}
      </section>
    </main>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { QUESTIONS } from '../data/questions'
import {
  deleteAdminSubmission,
  loadAdminSubmissions,
  readAdminSession,
  signInAdmin,
  signOutAdmin,
} from '../lib/submissions'
import './admin.css'
import { DEMO_CONFIG } from '../data/demoConfig'

const FINAL_LABELS = {
  talk: 'I’d like to compare notes',
  kevin: 'Kevin, you’re hilarious',
  later: 'I’m not ready, but thank you',
}

function formatDate(value) {
  if (!value) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onLogin(email.trim(), password)
    } catch (err) {
      setError(err.message || 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-shell admin-login">
      <div className="admin-brand">{DEMO_CONFIG.productName}</div>
      <section className="admin-panel admin-login__panel">
        <p className="admin-eyebrow">PRIVATE ACCESS</p>
        <h1>Case files</h1>
        <p className="admin-muted">Sign in to review completed questionnaire submissions.</p>
        <form onSubmit={handleSubmit} className="admin-form">
          <label>
            Email
            <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Open dashboard'}
          </button>
        </form>
      </section>
    </main>
  )
}

function SubmissionDetail({ submission, onDelete }) {
  const [deleting, setDeleting] = useState(false)
  const answers = submission.answers || {}
  const result = submission.result || {}

  async function handleDelete() {
    if (!window.confirm('Delete this submission and its final response permanently?')) return
    setDeleting(true)
    try {
      await onDelete(submission.id)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <article className="admin-detail">
      <header className="admin-detail__header">
        <div>
          <p className="admin-eyebrow">SUBMISSION</p>
          <h2>{DEMO_CONFIG.participants.personB.name}’s response</h2>
          <p className="admin-muted">{formatDate(submission.created_at)}</p>
        </div>
        <button type="button" className="admin-delete" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </header>

      <section className="admin-stat-grid">
        <div className="admin-stat">
          <strong>{submission.answered_count}/12</strong>
          <span>Questions answered</span>
        </div>
        <div className="admin-stat">
          <strong>{result.rawScore == null ? '—' : `${result.rawScore}%`}</strong>
          <span>Compatibility score</span>
        </div>
        <div className="admin-stat">
          <strong>{result.sharedAnswers?.length ?? 0}</strong>
          <span>Shared answers</span>
        </div>
      </section>

      <section className="admin-section">
        <h3>Every answer</h3>
        <div className="admin-answer-list">
          {QUESTIONS.map((question, index) => {
            const selected = question.options.find((option) => option.id === answers[question.id])
            const comparison = result.comparisons?.find((item) => item.questionId === question.id)
            return (
              <div className="admin-answer" key={question.id}>
                <div className="admin-answer__number">Q{index + 1}</div>
                <div className="admin-answer__content">
                  <h4>{question.prompt}</h4>
                  <p className={selected ? '' : 'admin-skipped'}>{selected?.text || 'Skipped / unanswered'}</p>
                  {comparison?.textB && <small>{DEMO_CONFIG.participants.personA.name} answered: {comparison.textB}</small>}
                  {comparison?.compatibility != null && <small>Question alignment: {comparison.compatibility}%</small>}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="admin-section">
        <h3>Category breakdown</h3>
        <div className="admin-category-list">
          {Object.entries(result.categoryScores || {}).map(([key, category]) => (
            <div className="admin-category" key={key}>
              <div><span>{category.label}</span><strong>{category.score == null ? '—' : `${category.score}%`}</strong></div>
              <div className="admin-meter"><span style={{ width: `${category.score ?? 0}%` }} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="admin-section admin-final-response">
        <p className="admin-eyebrow">FINAL RESPONSE</p>
        <h3>{submission.finalResponse ? FINAL_LABELS[submission.finalResponse.choice] : 'No final choice recorded'}</h3>
        <p className="admin-muted">
          {submission.finalResponse
            ? `Submitted ${formatDate(submission.finalResponse.created_at)}`
            : 'The questionnaire was completed, but no final response has been submitted.'}
        </p>
      </section>
    </article>
  )
}

export default function AdminDashboard() {
  const [session, setSession] = useState(() => readAdminSession())
  const [submissions, setSubmissions] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async (currentSession = session) => {
    if (!currentSession) return
    setLoading(true)
    setError('')
    try {
      const rows = await loadAdminSubmissions(currentSession)
      setSubmissions(rows)
      setSelectedId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? null)
    } catch (err) {
      setError(err.message || 'Could not load submissions.')
      if (/session expired|dashboard access/i.test(err.message || '')) {
        signOutAdmin()
        setSession(null)
      }
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => {
    if (session) refresh(session)
  }, [session, refresh])

  const selected = useMemo(
    () => submissions.find((submission) => submission.id === selectedId) || null,
    [submissions, selectedId],
  )

  async function handleLogin(email, password) {
    const nextSession = await signInAdmin(email, password)
    setSession(nextSession)
  }

  async function handleDelete(id) {
    try {
      await deleteAdminSubmission(id, session)
      const remaining = submissions.filter((item) => item.id !== id)
      setSubmissions(remaining)
      setSelectedId(remaining[0]?.id ?? null)
    } catch (err) {
      setError(err.message || 'Could not delete this submission.')
    }
  }

  function handleSignOut() {
    signOutAdmin()
    setSession(null)
    setSubmissions([])
  }

  if (!session) return <Login onLogin={handleLogin} />

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <div>
          <div className="admin-brand">OPERATION: KENDRA &amp; NOAH</div>
          <p className="admin-muted">Private response dashboard · {session.email}</p>
        </div>
        <button className="admin-secondary" type="button" onClick={handleSignOut}>Sign out</button>
      </header>

      <section className="admin-heading">
        <div>
          <p className="admin-eyebrow">THE CASE ARCHIVE</p>
          <h1>Submissions</h1>
          <p className="admin-muted">Completed questionnaires and final responses.</p>
        </div>
        <button className="admin-secondary" type="button" onClick={() => refresh()} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </section>

      {error && <p className="admin-error" role="alert">{error}</p>}

      <div className="admin-layout">
        <aside className="admin-list" aria-label="Submissions">
          <div className="admin-list__heading">
            <strong>{submissions.length} {submissions.length === 1 ? 'submission' : 'submissions'}</strong>
          </div>
          {submissions.length === 0 && !loading ? (
            <p className="admin-empty">No completed submissions yet.</p>
          ) : submissions.map((submission) => (
            <button
              type="button"
              key={submission.id}
              className={submission.id === selectedId ? 'admin-list-item admin-list-item--active' : 'admin-list-item'}
              onClick={() => setSelectedId(submission.id)}
            >
              <strong>{formatDate(submission.created_at)}</strong>
              <span>{submission.answered_count}/12 answered · {submission.finalResponse ? 'Final response saved' : 'Awaiting final response'}</span>
            </button>
          ))}
        </aside>

        <div className="admin-content">
          {selected ? <SubmissionDetail submission={selected} onDelete={handleDelete} /> : (
            <div className="admin-panel admin-empty-state">
              <h2>No case file selected</h2>
              <p className="admin-muted">A completed submission will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { getCurrentUser, loginAccount, logoutAccount, readSession } from '../lib/platformAuth'
import { QUESTION_LIBRARY } from '../data/questionLibrary'
import { compareExperienceAnswers } from '../lib/platformScoring'
import {
  isPlatformAdmin,
  loadPlatformAdminOverview,
  loadPlatformAdminExperienceDetail,
  archivePlatformExperience,
  savePlatformQuestion,
  deletePlatformQuestion,
  savePlatformSettings,
  seedPlatformQuestionLibrary,
  reviewPlatformReport,
  reviewQuestionSuggestion,
  setCustomerAccountStatus,
  loadPlatformBillingSettings,
  savePlatformBillingSettings,
} from './platformAdminApi'
import './platformAdmin.css'

const ADMIN_TABS = [
  ['overview', 'Overview'],
  ['users', 'Customers'],
  ['experiences', 'Experiences'],
  ['questions', 'Question review'],
  ['library', 'Question library'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
  ['billing', 'Billing'],
]

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString()
}

function AdminLogin({ onLogin, error, busy }) {
  return (
    <main className="platform-admin-shell">
      <section className="platform-admin-login">
        <span className="platform-kicker">PLATFORM OWNER ACCESS</span>
        <h1>Control<br /><em>room.</em></h1>
        <p>Sign in with the designated platform-owner account. Customer accounts cannot access this area.</p>
        <form onSubmit={onLogin}>
          <label>Email<input type="email" name="email" autoComplete="username" required /></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
          {error && <p className="account-notice account-error" role="alert">{error}</p>}
          <button className="platform-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Open administrator dashboard'}</button>
        </form>
      </section>
    </main>
  )
}

function EmptyTable({ children = 'Nothing to review yet.' }) {
  return <div className="platform-admin-empty">{children}</div>
}

export default function PlatformAdmin() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [busyAction, setBusyAction] = useState('')
  const [selectedExperienceDetail, setSelectedExperienceDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [questionForm, setQuestionForm] = useState({ id: '', prompt: '', category: 'communication', options: ['', '', '', ''], optionIds: [] })
  const [showQuestionForm, setShowQuestionForm] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState({ allowRegistrations: true, maintenanceMode: false, platformNotice: '' })
  const [billingDraft, setBillingDraft] = useState({ paymentsEnabled: false, slotPriceNaira: '0' })

  useEffect(() => {
    let active = true
    getCurrentUser(readSession()).then((current) => {
      if (active) setUser(current)
    }).finally(() => {
      if (active) setAuthLoading(false)
    })
    return () => { active = false }
  }, [])

  const refresh = useCallback(async () => {
    const session = readSession()
    if (!session?.access_token) return
    setLoading(true)
    setError('')
    try {
      let data = await loadPlatformAdminOverview(session.access_token)
      if (!data.questionLibraryInitialized) {
        await seedPlatformQuestionLibrary(QUESTION_LIBRARY, session.access_token)
        data = await loadPlatformAdminOverview(session.access_token)
      }
      setOverview(data)
      setSettingsDraft({ allowRegistrations: true, maintenanceMode: false, platformNotice: '', ...(data.settings || {}) })
      const billing = await loadPlatformBillingSettings(session.access_token)
      setBillingDraft({ paymentsEnabled: Boolean(billing.paymentsEnabled), slotPriceNaira: String(Number(billing.slotPriceKobo || 0) / 100) })
    } catch (reason) {
      setError(reason.message || 'Could not load platform data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user && isPlatformAdmin(user)) refresh()
  }, [user, refresh])

  async function handleLogin(event) {
    event.preventDefault()
    setLoginBusy(true)
    setLoginError('')
    const form = new FormData(event.currentTarget)
    try {
      await loginAccount({ email: form.get('email'), password: form.get('password') })
      const current = await getCurrentUser(readSession())
      if (!isPlatformAdmin(current)) {
        await logoutAccount()
        throw new Error('This account does not have platform-owner permissions.')
      }
      setUser(current)
    } catch (reason) {
      setLoginError(reason.message || 'Unable to sign in.')
    } finally {
      setLoginBusy(false)
    }
  }

  async function inspectExperience(experienceId) {
    const session = readSession()
    if (!session?.access_token) {
      setDetailError('Your administrator session has expired. Please sign in again.')
      return
    }
    setDetailLoading(true)
    setDetailError('')
    try {
      const detail = await loadPlatformAdminExperienceDetail(experienceId, session.access_token)
      setSelectedExperienceDetail(detail)
    } catch (reason) {
      setDetailError(reason.message || 'Could not inspect this experience.')
    } finally {
      setDetailLoading(false)
    }
  }

  async function runAdminAction(actionKey, action) {
    const session = readSession()
    if (!session?.access_token) {
      setError('Your administrator session has expired. Please sign in again.')
      return false
    }
    setBusyAction(actionKey)
    setError('')
    setNotice('')
    try {
      await action(session.access_token)
      setNotice('The administrator change was saved.')
      await refresh()
      return true
    } catch (reason) {
      setError(reason.message || 'The change could not be saved.')
      return false
    } finally {
      setBusyAction('')
    }
  }

  async function saveQuestion(event) {
    event.preventDefault()
    const prompt = questionForm.prompt.trim()
    const options = questionForm.options.map((option) => option.trim())
    if (!prompt || options.some((option) => !option)) {
      setError('Add a question and all four answer options.')
      return
    }
    const id = questionForm.id || `admin-q-${window.crypto?.randomUUID?.() || Date.now()}`
    const saved = await runAdminAction(id, (token) => savePlatformQuestion({ ...questionForm, id, prompt, options: options.map((text, index) => ({ id: questionForm.optionIds[index] || `${id}-${index + 1}`, text })) }, token))
    if (!saved) return
    setQuestionForm({ id: '', prompt: '', category: 'communication', options: ['', '', '', ''], optionIds: [] })
    setShowQuestionForm(false)
  }

  async function saveSettings(event) {
    event.preventDefault()
    await runAdminAction('platform-settings', (token) => savePlatformSettings(settingsDraft, token))
  }

  async function saveBilling(event) {
    event.preventDefault()
    const slotPriceKobo = Math.round(Number(billingDraft.slotPriceNaira) * 100)
    if (!Number.isFinite(slotPriceKobo) || slotPriceKobo < 0 || (billingDraft.paymentsEnabled && slotPriceKobo <= 0)) {
      setError('Enter a valid slot price greater than zero before enabling payments.')
      return
    }
    if (billingDraft.paymentsEnabled && !window.confirm('Enable Paystack purchases? Confirm that the Paystack Edge Functions and webhook are deployed and tested first.')) return
    await runAdminAction('platform-billing', (token) => savePlatformBillingSettings({
      paymentsEnabled: billingDraft.paymentsEnabled,
      slotPriceKobo,
    }, token))
  }

  async function handleSignOut() {
    await logoutAccount()
    setUser(null)
    setOverview(null)
  }

  if (authLoading) return <main className="platform-admin-shell"><p>Checking administrator access…</p></main>
  if (!user) return <AdminLogin onLogin={handleLogin} error={loginError} busy={loginBusy} />
  if (!isPlatformAdmin(user)) {
    return (
      <main className="platform-admin-shell">
        <section className="platform-admin-login">
          <span className="platform-kicker">ACCESS RESTRICTED</span>
          <h1>This area is<br /><em>private.</em></h1>
          <p>Your account is not authorised to manage the platform.</p>
          <button className="platform-button" onClick={handleSignOut}>Sign out</button>
        </section>
      </main>
    )
  }

  const stats = overview?.stats || {}
  const customers = overview?.users || []
  const experiences = overview?.experiences || []
  const suggestions = overview?.questionSuggestions || []
  const reports = overview?.reports || []

  return (
    <main className="platform-admin-shell">
      <aside className="platform-admin-sidebar">
        <a href="/platform" className="platform-brand"><span className="brand-mark">c</span> Connection Theory</a>
        <span className="platform-admin-sidebar-label">PLATFORM CONTROL</span>
        <nav>{ADMIN_TABS.map(([id, label]) => <button key={id} className={activeTab === id ? 'is-active' : ''} onClick={() => setActiveTab(id)}>{label}</button>)}</nav>
        <div className="platform-admin-sidebar-bottom"><strong>{user.user_metadata?.full_name || 'Platform owner'}</strong><small>{user.email}</small><button onClick={handleSignOut}>Sign out</button></div>
      </aside>
      <section className="platform-admin-main">
        <header className="platform-admin-topbar"><span>Platform / {ADMIN_TABS.find(([id]) => id === activeTab)?.[1]}</span><button className="platform-admin-refresh" onClick={refresh} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh data'}</button></header>
        <div className="platform-admin-content">
          <span className="platform-kicker">PLATFORM ADMINISTRATION</span>
          <h1>{activeTab === 'overview' ? 'Platform overview' : ADMIN_TABS.find(([id]) => id === activeTab)?.[1]}</h1>
          {error && <p className="account-notice account-error" role="alert">{error}</p>}
          {notice && <p className="account-notice" role="status">{notice}</p>}
          {!overview && !loading && !error && <p className="prototype-note">Platform administration data will appear when the Supabase database setup is complete.</p>}

          {activeTab === 'overview' && overview && (
            <div className="platform-admin-stat-grid">
              {[
                ['Customers', stats.users],
                ['Experiences', stats.experiences],
                ['Responses', stats.responses],
                ['Question suggestions', stats.pendingQuestions],
                ['Open reports', stats.openReports],
              ].map(([label, value]) => <article key={label}><strong>{value ?? 0}</strong><span>{label}</span></article>)}
            </div>
          )}

          {activeTab === 'users' && overview && (
            <div className="platform-admin-table-wrap"><table><thead><tr><th>Customer</th><th>Joined</th><th>Experiences</th><th>Status</th><th>Action</th></tr></thead><tbody>
              {customers.map((customer) => <tr key={customer.id}><td><strong>{customer.fullName || 'Unnamed customer'}</strong><small>{customer.email}</small></td><td>{formatDate(customer.createdAt)}</td><td>{customer.experienceCount ?? 0}</td><td>{customer.suspended ? 'Suspended' : 'Active'}</td><td><button disabled={busyAction === customer.id} onClick={() => runAdminAction(customer.id, (token) => setCustomerAccountStatus(customer.id, !customer.suspended, token))}>{customer.suspended ? 'Restore' : 'Suspend'}</button></td></tr>)}
            </tbody></table>{customers.length === 0 && <EmptyTable>No customer accounts found.</EmptyTable>}</div>
          )}

          {activeTab === 'experiences' && overview && (
            <>
              {selectedExperienceDetail && <section className="platform-admin-experience-detail">
                <div className="platform-admin-detail-heading"><div><span className="platform-kicker">EXPERIENCE INSPECTION</span><h2>{selectedExperienceDetail.experience.title}</h2><p>{selectedExperienceDetail.experience.ownerEmail} · {selectedExperienceDetail.experience.experienceMode} · {selectedExperienceDetail.experience.status}</p></div><button onClick={() => setSelectedExperienceDetail(null)}>Close</button></div>
                <p><strong>Creator:</strong> {selectedExperienceDetail.experience.creatorName} · <strong>Target/group:</strong> {selectedExperienceDetail.experience.recipientName}</p>
                <p><strong>Participation:</strong> {selectedExperienceDetail.experience.participationOpen ? 'Open' : 'Closed'} · <strong>Responses:</strong> {selectedExperienceDetail.responses.length}</p>
                <h3>Creator's answers</h3>
                {(selectedExperienceDetail.experience.questions || []).map((question) => <div className="platform-admin-detail-question" key={question.id}><strong>{question.prompt}</strong><p>{question.options?.find((option) => option.id === selectedExperienceDetail.experience.creatorAnswers?.[question.id])?.text || 'Not answered'}</p></div>)}
                <h3>Completed responses</h3>
                {selectedExperienceDetail.responses.map((response) => {
                  const comparison = compareExperienceAnswers({ questions: selectedExperienceDetail.experience.questions || [], answersA: response.answers || {}, answersB: selectedExperienceDetail.experience.creatorAnswers || {} })
                  return <article className="platform-admin-detail-response" key={response.id}><div><strong>{response.respondentName}</strong><span>{comparison.rawScore === null ? '—' : comparison.rawScore + '%'} compatibility · {formatDate(response.submittedAt)}</span></div>{comparison.comparisons.map((row) => <p key={row.questionId}><b>{selectedExperienceDetail.experience.questions.find((question) => question.id === row.questionId)?.prompt}</b><br />{row.textA || 'No answer'} / {row.textB || 'No answer'}</p>)}</article>
                })}
                {selectedExperienceDetail.responses.length === 0 && <EmptyTable>No completed responses yet.</EmptyTable>}
              </section>}
              {detailError && <p className="account-notice account-error" role="alert">{detailError}</p>}
              <div className="platform-admin-table-wrap"><table><thead><tr><th>Experience</th><th>Owner</th><th>Created</th><th>Status</th><th>Responses</th><th>Actions</th></tr></thead><tbody>
                {experiences.map((item) => <tr key={item.id}><td><strong>{item.title}</strong></td><td>{item.ownerEmail}</td><td>{formatDate(item.createdAt)}</td><td>{item.status}</td><td>{item.responseCount ?? 0}</td><td><button disabled={detailLoading} onClick={() => inspectExperience(item.id)}>Inspect</button> {item.status !== 'archived' && <button disabled={busyAction === item.id} onClick={() => runAdminAction(item.id, (token) => archivePlatformExperience(item.id, token))}>Archive</button>}</td></tr>)}
              </tbody></table>{experiences.length === 0 && <EmptyTable>No experiences found.</EmptyTable>}</div>
            </>
          )}

          {activeTab === 'questions' && overview && (
            <div className="platform-admin-review-list">
              {suggestions.map((item) => <article key={item.id}><div><span className="platform-kicker">QUESTION SUGGESTION · {item.status}</span><h2>{item.prompt}</h2><p>Submitted by {item.ownerEmail || 'a customer'} · {formatDate(item.createdAt)}</p><ul>{(item.options || []).map((option) => <li key={option.id || option}>{option.text || option}</li>)}</ul></div>{item.status === 'pending' && <div><button disabled={busyAction === item.id} onClick={() => runAdminAction(item.id, (token) => reviewQuestionSuggestion(item.id, 'approved', token))}>Approve</button><button className="is-danger" disabled={busyAction === item.id} onClick={() => runAdminAction(item.id, (token) => reviewQuestionSuggestion(item.id, 'rejected', token))}>Reject</button></div>}</article>)}
              {suggestions.length === 0 && <EmptyTable>No question suggestions to review.</EmptyTable>}
            </div>
          )}

          {activeTab === 'library' && overview && (
            <section className="platform-admin-library">
              <div className="platform-admin-library-heading"><p>Questions available to customers when they build an experience.</p><button className="platform-button platform-button--small" onClick={() => { setQuestionForm({ id: '', prompt: '', category: 'communication', options: ['', '', '', ''], optionIds: [] }); setShowQuestionForm((value) => !value) }}>{showQuestionForm ? 'Close form' : 'Add shared question'}</button></div>
              {showQuestionForm && <form className="platform-admin-question-form" onSubmit={saveQuestion}>
                <label>Question prompt<textarea value={questionForm.prompt} onChange={(event) => setQuestionForm((current) => ({ ...current, prompt: event.target.value }))} required /></label>
                <label>Category<select value={questionForm.category} onChange={(event) => setQuestionForm((current) => ({ ...current, category: event.target.value }))}><option value="communication">Communication</option><option value="values">Values & expectations</option><option value="personality">Personality</option><option value="lifestyle">Lifestyle</option><option value="interests">Interests & humour</option></select></label>
                <div className="platform-admin-question-options">{questionForm.options.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setQuestionForm((current) => ({ ...current, options: current.options.map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} required /></label>)}</div>
                <button className="platform-button platform-button--small" type="submit" disabled={Boolean(busyAction)}>{busyAction ? 'Saving…' : 'Save shared question'}</button>
              </form>}
              <div className="platform-admin-question-list">
                {(overview.questionLibrary || []).map((question) => <article key={question.id}><div><span className="platform-kicker">{question.category}</span><h2>{question.prompt}</h2><ul>{(question.options || []).map((option) => <li key={option.id}>{option.text}</li>)}</ul></div><div><button onClick={() => { setQuestionForm({ id: question.id, prompt: question.prompt, category: question.category, options: (question.options || []).map((option) => option.text), optionIds: (question.options || []).map((option) => option.id) }); setShowQuestionForm(true) }}>Edit</button><button className="is-danger" disabled={busyAction === question.id} onClick={() => runAdminAction(question.id, (token) => deletePlatformQuestion(question.id, token))}>Remove</button></div></article>)}
                {(!overview.questionLibrary || overview.questionLibrary.length === 0) && <EmptyTable>No shared questions are configured yet.</EmptyTable>}
              </div>
            </section>
          )}

          {activeTab === 'settings' && overview && (
            <form className="platform-admin-settings" onSubmit={saveSettings}>
              <label><span><strong>Allow new registrations</strong><small>Customers can create new platform accounts.</small></span><input type="checkbox" checked={Boolean(settingsDraft.allowRegistrations)} onChange={(event) => setSettingsDraft((current) => ({ ...current, allowRegistrations: event.target.checked }))} /></label>
              <label><span><strong>Maintenance mode</strong><small>Display a maintenance notice and pause new experience publishing.</small></span><input type="checkbox" checked={Boolean(settingsDraft.maintenanceMode)} onChange={(event) => setSettingsDraft((current) => ({ ...current, maintenanceMode: event.target.checked }))} /></label>
              <label className="platform-admin-notice-field">Platform notice<textarea value={settingsDraft.platformNotice || ''} onChange={(event) => setSettingsDraft((current) => ({ ...current, platformNotice: event.target.value }))} maxLength={300} placeholder="Optional notice shown to customers." /></label>
              <button className="platform-button platform-button--small" type="submit" disabled={busyAction === 'platform-settings'}>Save platform settings</button>
            </form>
          )}

          {activeTab === 'billing' && overview && (
            <section className="platform-admin-billing">
              <div className="platform-admin-billing-intro">
                <span className="platform-kicker">OPTIONAL CREATOR UPGRADES</span>
                <h2>Additional launch slots</h2>
                <p>Creators receive three permanent free launch slots. This controls the optional Paystack purchase flow for additional slots.</p>
              </div>
              <form className="platform-admin-settings" onSubmit={saveBilling}>
                <label><span><strong>Enable Paystack purchases</strong><small>Keep this off until the checkout and webhook functions have been deployed and tested.</small></span><input type="checkbox" checked={billingDraft.paymentsEnabled} onChange={(event) => setBillingDraft((current) => ({ ...current, paymentsEnabled: event.target.checked }))} /></label>
                <label className="platform-admin-billing-price"><span><strong>Price per additional slot (NGN)</strong><small>One purchase adds one permanent launch slot to the creator's account.</small></span><input type="number" min="0" step="1" value={billingDraft.slotPriceNaira} onChange={(event) => setBillingDraft((current) => ({ ...current, slotPriceNaira: event.target.value }))} /></label>
                <p className="platform-admin-billing-status">{billingDraft.paymentsEnabled ? 'Paystack purchases are enabled.' : 'Payments are disabled. No checkout is available to creators.'}</p>
                <button className="platform-button platform-button--small" type="submit" disabled={busyAction === 'platform-billing'}>{busyAction === 'platform-billing' ? 'Saving…' : 'Save billing settings'}</button>
              </form>
              <p className="platform-admin-billing-note">Security note: the secret key is stored only in Supabase Edge Function secrets. It must never be entered here or placed in Vercel frontend variables.</p>
            </section>
          )}

          {activeTab === 'reports' && overview && (
            <div className="platform-admin-review-list">
              {reports.map((report) => <article key={report.id}><div><span className="platform-kicker">REPORT · {report.status}</span><h2>{report.reason}</h2><p>{report.details || 'No additional details supplied.'}</p><small>Submitted by {report.reporterEmail || 'a customer'} · {formatDate(report.createdAt)}</small></div>{report.status === 'open' && <button disabled={busyAction === report.id} onClick={() => runAdminAction(report.id, (token) => reviewPlatformReport(report.id, 'resolved', token))}>Mark resolved</button>}</article>)}
              {reports.length === 0 && <EmptyTable>No reports to review.</EmptyTable>}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}

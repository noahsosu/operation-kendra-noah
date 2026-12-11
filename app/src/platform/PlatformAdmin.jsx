import { useEffect, useState } from 'react'
import { getCurrentUser, loginAccount, logoutAccount, readSession } from '../lib/platformAuth'
import {
  isPlatformAdmin,
  loadPlatformAdminOverview,
  reviewPlatformReport,
  reviewQuestionSuggestion,
  setCustomerAccountStatus,
} from './platformAdminApi'
import './platformAdmin.css'

const ADMIN_TABS = [
  ['overview', 'Overview'],
  ['users', 'Customers'],
  ['experiences', 'Experiences'],
  ['questions', 'Question review'],
  ['reports', 'Reports'],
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

  useEffect(() => {
    let active = true
    getCurrentUser(readSession()).then((current) => {
      if (active) setUser(current)
    }).finally(() => {
      if (active) setAuthLoading(false)
    })
    return () => { active = false }
  }, [])

  async function refresh() {
    const session = readSession()
    if (!session?.access_token) return
    setLoading(true)
    setError('')
    try {
      const data = await loadPlatformAdminOverview(session.access_token)
      setOverview(data)
    } catch (reason) {
      setError(reason.message || 'Could not load platform data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user && isPlatformAdmin(user)) refresh()
  }, [user])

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

  async function runAdminAction(actionKey, action) {
    const session = readSession()
    if (!session?.access_token) {
      setError('Your administrator session has expired. Please sign in again.')
      return
    }
    setBusyAction(actionKey)
    setError('')
    setNotice('')
    try {
      await action(session.access_token)
      setNotice('The administrator change was saved.')
      await refresh()
    } catch (reason) {
      setError(reason.message || 'The change could not be saved.')
    } finally {
      setBusyAction('')
    }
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
        <a href="/platform" className="platform-brand"><span className="brand-mark">c</span> connection</a>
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
          {!overview && !loading && !error && <p className="prototype-note">Platform administration data will appear when the secure database functions are installed in M10.</p>}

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
            <div className="platform-admin-table-wrap"><table><thead><tr><th>Experience</th><th>Owner</th><th>Created</th><th>Status</th><th>Responses</th></tr></thead><tbody>
              {experiences.map((item) => <tr key={item.id}><td><strong>{item.title}</strong></td><td>{item.ownerEmail}</td><td>{formatDate(item.createdAt)}</td><td>{item.status}</td><td>{item.responseCount ?? 0}</td></tr>)}
            </tbody></table>{experiences.length === 0 && <EmptyTable>No experiences found.</EmptyTable>}</div>
          )}

          {activeTab === 'questions' && overview && (
            <div className="platform-admin-review-list">
              {suggestions.map((item) => <article key={item.id}><div><span className="platform-kicker">QUESTION SUGGESTION · {item.status}</span><h2>{item.prompt}</h2><p>Submitted by {item.ownerEmail || 'a customer'} · {formatDate(item.createdAt)}</p><ul>{(item.options || []).map((option) => <li key={option.id || option}>{option.text || option}</li>)}</ul></div>{item.status === 'pending' && <div><button disabled={busyAction === item.id} onClick={() => runAdminAction(item.id, (token) => reviewQuestionSuggestion(item.id, 'approved', token))}>Approve</button><button className="is-danger" disabled={busyAction === item.id} onClick={() => runAdminAction(item.id, (token) => reviewQuestionSuggestion(item.id, 'rejected', token))}>Reject</button></div>}</article>)}
              {suggestions.length === 0 && <EmptyTable>No question suggestions to review.</EmptyTable>}
            </div>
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

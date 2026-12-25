import { useEffect, useMemo, useRef, useState } from 'react'
import { QUESTION_LIBRARY, QUESTION_LIBRARY_CATEGORIES } from '../data/questionLibrary'
import { getCurrentUser, isAuthConfigured, loginAccount, logoutAccount, readSession, registerAccount, updateAccountName } from '../lib/platformAuth'
import ExperienceImageFields from './ExperienceImageFields'
import CreatorAnswerFields from './CreatorAnswerFields'
import { deleteCustomerExperience, isCloudDataConfigured, loadCustomerExperiences, loadSharedQuestionLibrary, publishCustomerExperience, saveCustomerExperience, submitQuestionSuggestion, createPlatformReport, getPublicPlatformSettings } from './platformCloud'
import './platform.css'

const STORAGE_KEY = 'connection-platform-prototype'
const EMPTY_DRAFT = {
  title: 'Our little story',
  creatorName: '',
  otherName: '',
  direction: 'I am asking someone',
  experienceMode: 'individual',
  welcomeMessage: 'A few questions, a little curiosity, and no pressure.',
  closingMessage: 'Thank you for taking a moment to answer.',
  theme: 'rose',
  images: {},
  creatorAnswers: {},
  selectedIds: QUESTION_LIBRARY.slice(0, 12).map((question) => question.id),
  customQuestions: [],
}

function ConnectionMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none">
        <circle cx="15" cy="15" r="9.5" />
        <path d="m22 22 8 8" />
        <path d="M15 18.8s-4.2-2.5-4.2-5.3a2.4 2.4 0 0 1 4.2-1.5 2.4 2.4 0 0 1 4.2 1.5c0 2.8-4.2 5.3-4.2 5.3Z" />
      </svg>
    </span>
  )
}

function PlatformApp({ route }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [draftOwnerId, setDraftOwnerId] = useState(null)
  const [draftId, setDraftId] = useState(() => new URLSearchParams(window.location.search).get('id'))
  const requestedDraftIdRef = useRef(draftId)
  const [savedDrafts, setSavedDrafts] = useState([])
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [expandedCategory, setExpandedCategory] = useState('communication')
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [customPrompt, setCustomPrompt] = useState('')
  const [customOptions, setCustomOptions] = useState(['', '', '', ''])
  const [savedNotice, setSavedNotice] = useState(false)
  const [accountNotice, setAccountNotice] = useState('')
  const [accountError, setAccountError] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [settingsName, setSettingsName] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [draftError, setDraftError] = useState('')
  const [storageError, setStorageError] = useState('')
  const [sharedQuestions, setSharedQuestions] = useState(QUESTION_LIBRARY)
  const [cloudReady, setCloudReady] = useState(false)
  const [publishedLink, setPublishedLink] = useState('')
  const [publishBusy, setPublishBusy] = useState(false)
  const [publicSettings, setPublicSettings] = useState(null)
  const [publicSettingsLoading, setPublicSettingsLoading] = useState(route === '/register' || route === '/platform')
  const [suggestionPrompt, setSuggestionPrompt] = useState('')
  const [suggestionCategory, setSuggestionCategory] = useState('communication')
  const [suggestionOptions, setSuggestionOptions] = useState(['', '', '', ''])
  const [suggestionNotice, setSuggestionNotice] = useState('')
  const [suggestionBusy, setSuggestionBusy] = useState(false)
  const [reportReason, setReportReason] = useState('Technical issue')
  const [reportDetails, setReportDetails] = useState('')
  const [reportNotice, setReportNotice] = useState('')
  const [reportBusy, setReportBusy] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    const key = `${STORAGE_KEY}:experiences:${user.id}`
    let localRecords = []
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]')
      if (Array.isArray(parsed)) localRecords = parsed
    } catch { localRecords = [] }
    setSavedDrafts(localRecords)
    const requestedDraftId = requestedDraftIdRef.current
    const localRequested = localRecords.find((item) => item.id === requestedDraftId)
    if (localRequested?.status === 'published') {
      window.location.replace('/dashboard')
      return
    }
    setDraft(localRequested ? localRequested.data : EMPTY_DRAFT)
    setDraftId(localRequested?.id || null)
    setDraftOwnerId(user.id)

    let active = true
    if (isCloudDataConfigured) {
      loadCustomerExperiences(user.id, readSession())
        .then((records) => {
          if (!active) return
          const mergedRecords = [...records, ...localRecords.filter((local) => !records.some((cloud) => cloud.id === local.id))]
          setSavedDrafts(mergedRecords)
          const requested = mergedRecords.find((item) => item.id === requestedDraftId)
          if (requested?.status === 'published') {
            window.location.replace('/dashboard')
            return
          }
          if (requested) {
            setDraft(requested.data)
            setDraftId(requested.id)
          } else if (requestedDraftId && !localRequested) {
            setDraft(EMPTY_DRAFT)
            setDraftId(null)
          }
          setCloudReady(true)
        })
        .catch(() => {
          if (active) setAccountNotice('Cloud database setup is not complete yet. Your drafts are being kept in this browser for now.')
        })
    }
    loadSharedQuestionLibrary()
      .then((questions) => {
        if (active && questions.length) setSharedQuestions(questions)
      })
      .catch(() => {})
    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || draftOwnerId !== user.id) return
    try {
      localStorage.setItem(`${STORAGE_KEY}:experiences:${user.id}`, JSON.stringify(savedDrafts))
      setStorageError('')
    } catch {
      setStorageError('This browser is running low on draft storage. Remove unused images or drafts, then try saving again.')
    }
  }, [savedDrafts, draftOwnerId, user?.id])

  useEffect(() => {
    if (!['/register', '/platform'].includes(route)) return undefined
    let active = true
    getPublicPlatformSettings()
      .then((settings) => { if (active) setPublicSettings(settings) })
      .catch(() => {})
      .finally(() => { if (active) setPublicSettingsLoading(false) })
    return () => { active = false }
  }, [route])

  useEffect(() => {
    let active = true
    const syncUser = async () => {
      const current = await getCurrentUser(readSession())
      if (active) {
        setUser(current)
        setSettingsName(current?.user_metadata?.full_name || '')
        setAuthLoading(false)
      }
    }
    syncUser()
    window.addEventListener('connection-auth-change', syncUser)
    return () => {
      active = false
      window.removeEventListener('connection-auth-change', syncUser)
    }
  }, [])

  async function handleAccountSubmit(event) {
    event.preventDefault()
    setAccountError('')
    setAccountNotice('')
    setAccountBusy(true)
    const values = new FormData(event.currentTarget)
    try {
      if (route === '/register') {
        if (publicSettings && (!publicSettings.allowRegistrations || publicSettings.maintenanceMode)) throw new Error('New registrations are temporarily unavailable. Please try again later.')
        const result = await registerAccount({ name: values.get('name'), username: values.get('username'), password: values.get('password') })
        if (result.access_token) window.location.assign('/dashboard')
        else setAccountNotice('Your account is ready. Log in with your username and password.')
      } else {
        await loginAccount({ username: values.get('username'), password: values.get('password') })
        window.location.assign('/dashboard')
      }
    } catch (error) {
      setAccountError(error.message || 'Unable to complete this request.')
    } finally {
      setAccountBusy(false)
    }
  }

  async function handleLogout() {
    await logoutAccount()
    setUser(null)
    window.location.assign('/login')
  }

  async function submitQuestionSuggestionForm(event) {
    event.preventDefault()
    setSuggestionNotice('')
    const prompt = suggestionPrompt.trim()
    const options = suggestionOptions.map((text) => text.trim()).filter(Boolean)
    if (!prompt || options.length < 2) {
      setSuggestionNotice('Add a question and at least two answer options.')
      return
    }
    setSuggestionBusy(true)
    try {
      await submitQuestionSuggestion({
        prompt,
        category: suggestionCategory,
        options: options.map((text, index) => ({ id: `suggest-${Date.now()}-${index + 1}`, text })),
      }, readSession())
      setSuggestionPrompt('')
      setSuggestionOptions(['', '', '', ''])
      setSuggestionNotice('Your suggestion has been sent to the platform owner for review.')
    } catch (error) {
      setSuggestionNotice(error.message || 'Could not submit your suggestion. Complete the Supabase setup first.')
    } finally {
      setSuggestionBusy(false)
    }
  }

  async function submitPlatformReport(event) {
    event.preventDefault()
    setReportNotice('')
    setReportBusy(true)
    try {
      await createPlatformReport({ reason: reportReason, details: reportDetails }, readSession())
      setReportDetails('')
      setReportNotice('Your report has been sent to the platform owner.')
    } catch (error) {
      setReportNotice(error.message || 'Could not send your report.')
    } finally {
      setReportBusy(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSettingsNotice('')
    try {
      const updated = await updateAccountName(settingsName)
      setUser((current) => current ? { ...current, user_metadata: updated.user_metadata } : current)
      setSettingsNotice('Your profile name has been updated.')
    } catch (error) {
      setSettingsNotice(error.message || 'Could not update your profile.')
    }
  }


  const allQuestions = useMemo(
    () => [...new Map([...sharedQuestions, ...(draft.questionSnapshots || []), ...(draft.customQuestions || [])].map((question) => [question.id, question])).values()],
    [sharedQuestions, draft.questionSnapshots, draft.customQuestions],
  )
  const selectedQuestions = allQuestions.filter((question) => draft.selectedIds.includes(question.id))

  function toggleQuestion(id) {
    setDraft((current) => {
      const selected = current.selectedIds.includes(id)
      return {
        ...current,
        selectedIds: selected
          ? current.selectedIds.filter((item) => item !== id)
          : [...current.selectedIds, id],
      }
    })
  }

  function saveCustomQuestion(event) {
    event.preventDefault()
    const prompt = customPrompt.trim()
    const options = customOptions.map((text) => text.trim()).filter(Boolean)
    if (!prompt || options.length < 2) return
    const id = `custom-${Date.now()}`
    const question = {
      id,
      category: 'custom',
      isCustom: true,
      prompt,
      measures: 'Creator-written question.',
      options: options.map((text, index) => ({ id: `${id}-${index + 1}`, text })),
    }
    setDraft((current) => ({
      ...current,
      customQuestions: [...current.customQuestions, question],
      selectedIds: [...current.selectedIds, id],
    }))
    setCustomPrompt('')
    setCustomOptions(['', '', '', ''])
    setShowCustomForm(false)
  }

  async function saveDraft() {
    const previousId = draftId
    if (savedDrafts.some((item) => item.id === draftId && item.status === 'published')) {
      setDraftError('Published experiences are locked. Duplicate the experience to make changes.')
      return null
    }
    if (!draft.title.trim()) { setDraftError('Give your experience a title before saving.'); return null }
    if (!draft.selectedIds.length) { setDraftError('Select at least one question before saving.'); return null }
    let record = null
    let preservePrevious = false
    let id = draftId || `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    if (isCloudDataConfigured && user?.id) {
      try {
        record = await saveCustomerExperience({
          id: draftId,
          userId: user.id,
          draft: { ...draft, images: draft.images || {}, creatorAnswers: draft.creatorAnswers || {} },
          questions: selectedQuestions,
          session: readSession(),
        })
        id = record.id
        setDraft(record.data)
        setCloudReady(true)
        setAccountNotice('Draft saved to your account.')
      } catch (error) {
        // Keep failed edits to an existing cloud draft as a separate local
        // copy. Otherwise the cloud version would win during the next merge.
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(previousId || '')) {
          id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
          preservePrevious = true
        }
        setAccountNotice(`Cloud sync is not ready yet. This draft was saved in this browser instead. ${error.message || ''}`)
      }
    }
    if (!record) {
      const now = new Date().toISOString()
      const existing = savedDrafts.find((item) => item.id === id)
      record = { id, title: draft.title.trim(), data: draft, status: 'draft', updatedAt: now, createdAt: existing?.createdAt || now }
    }
    setSavedDrafts((items) => [record, ...items.filter((item) => item.id !== id && (preservePrevious || item.id !== previousId))])
    setDraftId(id)
    setPublishedLink('')
    setDraftError('')
    setSavedNotice(true)
    window.history.replaceState({}, '', `/create?id=${encodeURIComponent(id)}`)
    window.setTimeout(() => setSavedNotice(false), 2400)
    return id
  }

  function openNewExperience() {
    // Let the app entry point resolve /create on a fresh navigation.
    // pushState alone does not trigger a React render in this route-based app.
    window.location.assign('/create')
  }

  async function duplicateExperience(record) {
    const now = new Date().toISOString()
    const title = `${record.title} (copy)`
    const copy = { ...record, id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title, status: 'draft', publicToken: null, data: { ...record.data, title }, createdAt: now, updatedAt: now }
    if (cloudReady && user?.id) {
      try {
        const questionPool = [...new Map([...sharedQuestions, ...(record.data.questionSnapshots || []), ...(record.data.customQuestions || [])].map((question) => [question.id, question])).values()]
        const cloudCopy = await saveCustomerExperience({
          id: null,
          userId: user.id,
          draft: copy.data,
          questions: questionPool.filter((question) => copy.data.selectedIds.includes(question.id)),
          session: readSession(),
        })
        setSavedDrafts((items) => [cloudCopy, ...items])
        return
      } catch (error) {
        setAccountNotice(`The copy was saved locally because cloud duplication failed. ${error.message || ''}`)
      }
    }
    setSavedDrafts((items) => [copy, ...items])
  }
  async function deleteExperience(id) {
    try {
      if (isCloudDataConfigured && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        await deleteCustomerExperience(id, user.id, readSession(), savedDrafts.find((item) => item.id === id)?.data?.images || {})
      }
      setSavedDrafts((items) => items.filter((item) => item.id !== id))
      if (draftId === id) { setDraft(EMPTY_DRAFT); setDraftId(null); window.history.replaceState({}, '', '/create') }
      setDeleteTarget(null)
    } catch (error) {
      setDraftError(error.message || 'Could not delete this experience.')
      setDeleteTarget(null)
    }
  }

  async function publishExperience() {
    if (!isCloudDataConfigured) {
      setDraftError('Publishing requires the Supabase database setup from M10.')
      return
    }
    const unanswered = selectedQuestions.filter((question) => !draft.creatorAnswers?.[question.id])
    if (unanswered.length) {
      setDraftError(`Answer all ${unanswered.length} remaining questions before publishing.`)
      return
    }
    setPublishBusy(true)
    setDraftError('')
    try {
      const id = await saveDraft()
      if (!id) return
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Cloud database setup is not complete. Your draft is saved locally, but it cannot be published yet.')
      const published = await publishCustomerExperience(id, readSession())
      const link = `${window.location.origin}/experience/${published.publicToken}`
      setPublishedLink(link)
      setSavedDrafts((items) => items.map((item) => item.id === id ? { ...item, status: 'published', publicToken: published.publicToken } : item))
      setAccountNotice('Your experience is published. Share the recipient link.')
    } catch (error) {
      setDraftError(error.message || 'Could not publish this experience.')
    } finally {
      setPublishBusy(false)
    }
  }


  if (['/dashboard', '/create', '/settings'].includes(route)) {
    if (authLoading) return <main className="account-shell"><section className="account-panel"><p>Checking your account session…</p></section></main>
    if (!user) {
      window.location.replace('/login')
      return null
    }
  }

  if (route === '/platform') {
    return (
      <main className="platform-shell platform-marketing">
        <nav className="platform-nav"><a className="platform-brand" href="/platform"><ConnectionMark /> Connection Theory</a><div><a href="/login">Log in</a><a className="platform-button platform-button--small" href="/register">Create account</a></div></nav>
        {publicSettings?.platformNotice && <div className="platform-site-notice" role="status">{publicSettings.platformNotice}</div>}
        {publicSettings?.maintenanceMode && !publicSettings?.platformNotice && <div className="platform-site-notice" role="status">Some platform features are temporarily paused for maintenance.</div>}
        <section className="platform-hero">
          <span className="platform-kicker">A little more personal</span>
          <h1>Make a moment<br /><em>worth remembering.</em></h1>
          <p>Create a thoughtful, playful experience for someone you want to know better. Personalise the questions, make it yours, then share one simple link.</p>
          <div className="platform-hero-actions"><a className="platform-button" href="/register">Create your experience <span>→</span></a><a className="platform-text-link" href="/dashboard">Explore the dashboard</a></div>
          <div className="platform-preview"><div className="preview-top"><span>YOUR LITTLE EXPERIENCE</span><span>01 / 12</span></div><div className="preview-card"><span className="preview-heart">♡</span><h2>Let's get to know<br />each other.</h2><p>A few questions, a little curiosity, and no pressure.</p><div className="preview-options"><span>Talk it through</span><span>Take a little time</span><span>Keep it light</span></div></div></div>
        </section>
        <section className="platform-benefits"><div><span>01</span><h3>Make it yours</h3><p>Names, images, colours and a message that sounds like you.</p></div><div><span>02</span><h3>Choose the questions</h3><p>Start with 12, add from the library, or write your own.</p></div><div><span>03</span><h3>Share a private link</h3><p>The other person can take part without creating an account.</p></div></section>
        <footer className="platform-footer">Some connections are worth investigating.</footer>
      </main>
    )
  }


  if (route === '/login' || route === '/register') {
    const registering = route === '/register'
    return (
      <main className="account-shell">
        <nav className="platform-nav"><a className="platform-brand" href="/platform"><ConnectionMark /> Connection Theory</a><a href="/platform" className="platform-text-link">Back to website</a></nav>
        <section className="account-panel">
          <span className="platform-kicker">{registering ? 'CREATE YOUR WORKSPACE' : 'WELCOME BACK'}</span>
          <h1>{registering ? <>A space for<br /><em>your stories.</em></> : <>Good to see<br /><em>you again.</em></>}</h1>
          <p>{registering ? 'Create an account to keep your experiences and responses together.' : 'Sign in to return to your experiences and responses.'}</p>
          {!isAuthConfigured && <p className="account-notice" role="status">Authentication is not configured. Add the public Supabase URL and anon key to the app environment.</p>}
          {registering && publicSettings && (publicSettings.maintenanceMode || !publicSettings.allowRegistrations) && <p className="account-notice" role="status">New registrations are temporarily unavailable. Please try again later.</p>}
          <form className="account-form" onSubmit={handleAccountSubmit}>
            {registering && <label>Your name<input name="name" autoComplete="name" placeholder="Your name" minLength="2" maxLength="80" required /></label>}
            <label>Username<input name="username" autoComplete="username" placeholder="Choose any username" minLength="1" maxLength="64" required /><small>Use a name that is easy to remember. Spaces and symbols are allowed. Usernames are unique.</small></label>
            <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength="8" placeholder="At least 8 characters" maxLength="72" required /></label>
            <button className="platform-button" type="submit" disabled={!isAuthConfigured || accountBusy || (registering && (publicSettingsLoading || (publicSettings && (publicSettings.maintenanceMode || !publicSettings.allowRegistrations))))}>{accountBusy ? 'Please wait…' : registering ? 'Create account' : 'Log in'} <span>→</span></button>
            {accountError && <p className="account-notice account-error" role="alert">{accountError}</p>}
            {accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}
          </form>
          <div className="account-switch">{registering ? 'Already have an account?' : 'New to Connection Theory?'} <a href={registering ? '/login' : '/register'}>{registering ? 'Log in' : 'Create an account'}</a></div>
          <div className="account-preview-note">Use a username and password. No email address or email verification is required. Keep your password safe: account recovery is not available without an email address.</div>
        </section>
      </main>
    )
  }

  if (route === '/settings') {
    return (
      <main className="dashboard-shell">
        <aside className="dashboard-sidebar"><a href="/platform" className="platform-brand"><ConnectionMark /> Connection Theory</a><div className="sidebar-section">WORKSPACE</div><a className="sidebar-link" href="/dashboard">◫ <span>Overview</span></a><a className="sidebar-link" href="/create">＋ <span>New experience</span></a><a className="sidebar-link sidebar-link--active" href="/settings">⚙ <span>Settings</span></a><div className="sidebar-bottom"><div className="avatar-circle">{(user?.user_metadata?.full_name || user?.user_metadata?.username || "U").slice(0, 1).toUpperCase()}</div><div><strong>{user?.user_metadata?.full_name || "Your workspace"}</strong><small>@{user?.user_metadata?.username}</small></div><button className="sidebar-signout" onClick={handleLogout}>Log out</button></div></aside>
        <section className="dashboard-main"><header className="dashboard-topbar"><span>Workspace / Settings</span><a href="/platform">View website ↗</a></header><div className="dashboard-content settings-content"><span className="platform-kicker">WORKSPACE PREFERENCES</span><h1>Make this space<br /><em>feel like yours.</em></h1><p className="dashboard-intro">Manage your profile and contribute ideas to the shared question library.</p><form className="settings-card settings-profile-form" onSubmit={saveProfile}><div><strong>Profile name</strong><p>Update the name displayed in your workspace.</p><input value={settingsName} onChange={(event) => setSettingsName(event.target.value)} minLength="2" maxLength="80" required /></div><button className="platform-button platform-button--small" type="submit">Save profile</button></form><section className="settings-card"><div><strong>Username</strong><p>@{user?.user_metadata?.username}</p></div><span>Your sign-in ID</span></section><section className="settings-card"><div><strong>Privacy</strong><p>Your saved experience data and results are account-protected. Published experiences use unguessable recipient links. Uploaded images use public media URLs and can be viewed by anyone who has the direct image URL.</p></div><span>Platform controls</span></section><section className="settings-card settings-suggestion-card"><div><strong>Suggest a shared question</strong><p>Send a creator-written question to the platform owner. It remains private unless it is reviewed and approved for the shared library.</p></div><form onSubmit={submitQuestionSuggestionForm}><label>Question<textarea value={suggestionPrompt} onChange={(event) => setSuggestionPrompt(event.target.value)} maxLength={500} required /></label><label>Category<select value={suggestionCategory} onChange={(event) => setSuggestionCategory(event.target.value)}><option value="communication">Communication</option><option value="values">Values & expectations</option><option value="personality">Personality</option><option value="lifestyle">Lifestyle</option><option value="interests">Interests & humour</option></select></label><div className="settings-suggestion-options">{suggestionOptions.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setSuggestionOptions((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>)}</div><button className="platform-button platform-button--small" type="submit" disabled={suggestionBusy}>{suggestionBusy ? 'Sending…' : 'Send for review'}</button>{suggestionNotice && <p className="account-notice" role="status">{suggestionNotice}</p>}</form></section><section className="settings-card settings-suggestion-card"><div><strong>Report a platform issue</strong><p>Send a technical issue or content concern to the platform owner for review.</p></div><form onSubmit={submitPlatformReport}><label>Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option>Technical issue</option><option>Inappropriate content</option><option>Safety concern</option><option>Other</option></select></label><label>Details<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} rows={4} placeholder="Describe the issue." /></label><button className="platform-button platform-button--small" type="submit" disabled={reportBusy}>{reportBusy ? 'Sending…' : 'Send report'}</button>{reportNotice && <p className="account-notice" role="status">{reportNotice}</p>}</form></section>{settingsNotice && <p className="account-notice" role="status">{settingsNotice}</p>}<div className="prototype-note">{cloudReady ? 'Your experiences are synchronised with your account.' : 'Your account is authenticated. Drafts remain on this device until the Supabase migration is applied.'}</div></div></section>
      </main>
    )
  }

  if (route === '/create') {
    return (
      <main className="builder-shell">
        <header className="builder-header"><a href="/dashboard" className="platform-brand"><ConnectionMark /> Connection Theory</a><span className="builder-step">YOUR EXPERIENCE · DRAFT</span><div className="builder-header-actions"><button className="sidebar-signout" onClick={handleLogout}>Log out</button><button className="platform-button platform-button--small" onClick={saveDraft}>Save draft</button></div></header>
        <div className="builder-layout">
          <section className="builder-main">
            <a href="/dashboard" className="back-link">← Dashboard</a>
            <span className="platform-kicker">THE EXPERIENCE BUILDER</span>
            <h1>Start with the<br /><em>little details.</em></h1>
            <p className="builder-intro">You can change everything later. Let's get the basics in place first.</p>
            <div className="builder-card">
              <label>What should we call this experience?<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={120} placeholder="e.g. A little getting-to-know-you" /></label>
              <div className={draft.experienceMode === 'group' ? 'builder-fields builder-fields--group' : 'builder-fields'}><label>Your name<input value={draft.creatorName} onChange={(event) => setDraft({ ...draft, creatorName: event.target.value })} maxLength={80} placeholder="Your name" /></label>{draft.experienceMode !== 'group' && <label>Their name<input value={draft.otherName} onChange={(event) => setDraft({ ...draft, otherName: event.target.value })} maxLength={80} placeholder="Their name" /></label>}</div>
              <fieldset className="experience-mode-picker"><legend>Experience type</legend><label className={draft.experienceMode !== 'group' ? 'experience-mode-option is-active' : 'experience-mode-option'}><input type="radio" name="experienceMode" value="individual" checked={draft.experienceMode !== 'group'} onChange={() => setDraft({ ...draft, experienceMode: 'individual' })} /><span><strong>Individual experience</strong><small>One link for one person. Their name is set by you.</small></span></label><label className={draft.experienceMode === 'group' ? 'experience-mode-option is-active' : 'experience-mode-option'}><input type="radio" name="experienceMode" value="group" checked={draft.experienceMode === 'group'} onChange={() => setDraft({ ...draft, experienceMode: 'group', otherName: '' })} /><span><strong>Group experience</strong><small>One link for multiple people. Each visitor enters their name before starting.</small></span></label></fieldset>
              <label>Which best describes this experience?<select value={draft.direction} onChange={(event) => setDraft({ ...draft, direction: event.target.value })}><option>I am asking someone</option><option>Someone is asking me</option><option>We are creating this together</option></select></label>
              <label>Opening message<textarea value={draft.welcomeMessage} onChange={(event) => setDraft({ ...draft, welcomeMessage: event.target.value })} maxLength={280} rows={3} placeholder="A short note before the questions begin." /></label>
              <label>Closing message<textarea value={draft.closingMessage} onChange={(event) => setDraft({ ...draft, closingMessage: event.target.value })} maxLength={280} rows={2} placeholder="A thank-you message after the questions." /></label>
              <div className="theme-picker"><span className="theme-label">Choose a starting theme</span><div className="theme-options">
                <label className={draft.theme === 'rose' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="rose" checked={draft.theme === 'rose'} onChange={() => setDraft({ ...draft, theme: 'rose' })} /><span className="theme-swatch theme-swatch--rose" />Rose</label>
                <label className={draft.theme === 'sage' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="sage" checked={draft.theme === 'sage'} onChange={() => setDraft({ ...draft, theme: 'sage' })} /><span className="theme-swatch theme-swatch--sage" />Sage</label>
                <label className={draft.theme === 'midnight' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="midnight" checked={draft.theme === 'midnight'} onChange={() => setDraft({ ...draft, theme: 'midnight' })} /><span className="theme-swatch theme-swatch--midnight" />Midnight</label>
                <label className={draft.theme === 'ocean' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="ocean" checked={draft.theme === 'ocean'} onChange={() => setDraft({ ...draft, theme: 'ocean' })} /><span className="theme-swatch theme-swatch--ocean" />Ocean blue</label>
                <label className={draft.theme === 'amber' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="amber" checked={draft.theme === 'amber'} onChange={() => setDraft({ ...draft, theme: 'amber' })} /><span className="theme-swatch theme-swatch--amber" />Amber</label>
              </div></div>
            </div>
            <ExperienceImageFields
              images={draft.images || {}}
              onChange={(images) => setDraft((current) => ({ ...current, images }))}
            />
            {draftError && <p className="account-notice account-error" role="alert">{draftError}</p>}
            <div className="question-builder-heading"><div><span className="platform-kicker">THE QUESTION SET</span><h2>Choose what feels right.</h2><p>We've selected the original 12 to get you started. Add or remove any question.</p></div><div className="selected-counter"><strong>{draft.selectedIds.length}</strong><span>selected</span></div></div>
            <div className="question-progress"><span style={{ width: `${Math.min(100, draft.selectedIds.length / Math.max(1, allQuestions.length) * 100)}%` }} /></div>
            <div className="selected-summary"><strong>Your selection</strong><span>{draft.selectedIds.length === 0 ? 'No questions selected yet' : `${draft.selectedIds.length} questions in your experience`}</span><button onClick={() => setDraft({ ...draft, selectedIds: [] })}>Clear all</button></div>
            <div className="question-accordion">
              {QUESTION_LIBRARY_CATEGORIES.map((category) => {
                const questions = sharedQuestions.filter((question) => question.category === category.id)
                const selectedCount = questions.filter((question) => draft.selectedIds.includes(question.id)).length
                const expanded = expandedCategory === category.id
                return <section className="question-category" key={category.id}>
                  <button className="category-toggle" onClick={() => setExpandedCategory(expanded ? '' : category.id)} aria-expanded={expanded}><span className="category-icon">{category.label.slice(0,1)}</span><span className="category-copy"><strong>{category.label}</strong><small>{category.description}</small></span><span className="category-count">{selectedCount}/{questions.length}</span><span className="category-chevron">{expanded ? '−' : '+'}</span></button>
                  {expanded && <div className="category-questions">{questions.map((question) => {
                    const checked = draft.selectedIds.includes(question.id)
                    return <label className={checked ? 'library-question is-selected' : 'library-question'} key={question.id}><input type="checkbox" checked={checked} onChange={() => toggleQuestion(question.id)} /><span className="question-check">{checked ? '✓' : '+'}</span><span><strong>{question.prompt}</strong><small>{question.measures}</small></span></label>
                  })}</div>}
                </section>
              })}
            </div>
            {draft.customQuestions.length > 0 && <section className="custom-saved"><span className="platform-kicker">YOUR PRIVATE QUESTIONS</span>{draft.customQuestions.map((question) => <div className="private-question" key={question.id}><label><input type="checkbox" checked={draft.selectedIds.includes(question.id)} onChange={() => toggleQuestion(question.id)} /><strong>{question.prompt}</strong></label><button onClick={() => setDraft({ ...draft, customQuestions: draft.customQuestions.filter((item) => item.id !== question.id), selectedIds: draft.selectedIds.filter((id) => id !== question.id) })}>Remove</button></div>)}</section>}
            <button className="custom-question-cta" onClick={() => setShowCustomForm(!showCustomForm)}><span>＋</span><span><strong>Write your own question</strong><small>Only you can see and reuse your custom questions.</small></span><span>{showCustomForm ? '−' : '→'}</span></button>
            {showCustomForm && <form className="custom-question-form" onSubmit={saveCustomQuestion}><label>Your question<textarea value={customPrompt} onChange={(event) => setCustomPrompt(event.target.value)} maxLength={240} placeholder="What would you like to ask?" required /></label><div className="custom-options-grid">{customOptions.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setCustomOptions((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Answer option ${index + 1}`} /></label>)}</div><p className="form-hint">Add at least two answer options. You can leave the other fields empty.</p><button className="platform-button" type="submit">Add to my questions</button></form>}
            <CreatorAnswerFields
              questions={selectedQuestions}
              answers={draft.creatorAnswers || {}}
              onChange={(creatorAnswers) => setDraft((current) => ({ ...current, creatorAnswers }))}
            />
            {storageError && <p className="account-notice account-error" role="alert">{storageError}</p>}{accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}{publishedLink && <div className="published-link-panel"><span>Your recipient link</span><a href={publishedLink}>{publishedLink}</a><button type="button" onClick={() => navigator.clipboard?.writeText(publishedLink)}>Copy link</button></div>}<div className="builder-bottom"><span>{savedNotice ? (cloudReady ? 'Draft saved to your account.' : 'Draft saved on this device.') : (cloudReady ? 'Cloud-synced draft.' : 'Draft saved locally until cloud setup is complete.')}</span><div><button className="platform-button platform-button--secondary" onClick={saveDraft}>Save draft</button><button className="platform-button" onClick={publishExperience} disabled={publishBusy}>{publishBusy ? 'Publishing…' : 'Publish experience'} <span>→</span></button></div></div>
          </section>
          <aside className="builder-aside"><div className="aside-sticky"><span className="platform-kicker">LIVE PREVIEW</span><div className={"experience-mini-preview theme-" + draft.theme}>{draft.images?.cover && <img className="experience-preview-cover" src={draft.images.cover} alt="Experience cover preview" />}<div className="experience-preview-people">{draft.images?.creator && <img src={draft.images.creator} alt="Your photo" />}{draft.images?.recipient && <img src={draft.images.recipient} alt="Recipient photo" />}</div><span>{draft.creatorName || "YOUR NAME"} + {draft.experienceMode === "group" ? "YOUR GUESTS" : (draft.otherName || "THEIR NAME")}</span><h3>{draft.title || "Your experience title"}</h3><p>{draft.welcomeMessage}</p><small>{draft.selectedIds.length} questions selected</small></div><h3>Your question set</h3><strong className="aside-total">{draft.selectedIds.length}<small> / {allQuestions.length}</small></strong><p>questions selected</p><div className="aside-selected-list">{selectedQuestions.slice(0, 5).map((question, index) => <div key={question.id}><span>{String(index + 1).padStart(2, '0')}</span>{question.prompt}</div>)}{selectedQuestions.length > 5 && <small>+ {selectedQuestions.length - 5} more questions</small>}{selectedQuestions.length === 0 && <small>Your selected questions will appear here.</small>}</div><div className="aside-note">A good conversation matters more than a long questionnaire. Choose only what feels useful.</div></div></aside>
        </div>
      </main>
    )
  }

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar"><a href="/platform" className="platform-brand"><ConnectionMark /> Connection Theory</a><div className="sidebar-section">WORKSPACE</div><a className="sidebar-link sidebar-link--active" href="/dashboard">◫ <span>Overview</span></a><a className="sidebar-link" href="/create">＋ <span>New experience</span></a><a className="sidebar-link" href="/settings">⚙ <span>Settings</span></a><div className="sidebar-bottom"><div className="avatar-circle">{(user?.user_metadata?.full_name || user?.user_metadata?.username || "U").slice(0, 1).toUpperCase()}</div><div><strong>{user?.user_metadata?.full_name || "Your workspace"}</strong><small>@{user?.user_metadata?.username}</small></div><button className="sidebar-signout" onClick={handleLogout}>Log out</button></div></aside>
      <section className="dashboard-main"><header className="dashboard-topbar"><span>Workspace / Overview</span><a href="/platform">View website ↗</a></header><div className="dashboard-content"><span className="platform-kicker">YOUR WORKSPACE</span><h1>A little space for<br /><em>meaningful moments.</em></h1><p className="dashboard-intro">Create something personal, then share it with someone who matters.</p><div className="dashboard-actions"><div><span className="action-icon">✳</span><h2>Create an experience</h2><p>Choose your questions, personalise the details and make it yours.</p><a className="platform-button" href="/create" onClick={(event) => { event.preventDefault(); openNewExperience() }}>Start creating <span>→</span></a></div><div className="dashboard-stat"><span className="platform-kicker">YOUR QUESTION LIBRARY</span><strong>{sharedQuestions.length}</strong><p>Thoughtful questions across five parts of getting to know someone.</p><a href="/create">Explore the library ↗</a></div></div><div className="dashboard-section-heading"><div><span className="platform-kicker">YOUR ACTIVITY</span><h2>Experiences</h2></div><span className="draft-pill">{savedDrafts.length} {cloudReady ? 'saved experiences' : 'local drafts'}</span></div>
{savedDrafts.length ? <div className="experience-list">{savedDrafts.map((record) => <article className="experience-preview-card" key={record.id}><div><span className="platform-kicker">{record.status === 'published' ? 'PUBLISHED EXPERIENCE' : cloudReady ? 'CLOUD DRAFT' : 'LOCAL DRAFT · NOT PUBLISHED'}</span><h3>{record.title}</h3><p>{record.data.selectedIds.length} questions · Updated {new Date(record.updatedAt).toLocaleDateString()}</p></div><div className="experience-card-actions">{record.status !== 'published' && <a className="platform-button platform-button--small" href={`/create?id=${encodeURIComponent(record.id)}`}>Edit</a>}{record.status === 'published' && <><a className="text-action" href={`/experience/${record.publicToken}`}>Recipient link</a><a className="text-action" href={`/results/${record.id}`}>Results</a></>}<button className="text-action" onClick={() => duplicateExperience(record)}>Duplicate</button><button className="text-action text-action--danger" onClick={() => setDeleteTarget(record.id)}>Delete</button></div></article>)}</div> : <div className="empty-experiences"><span className="empty-icon">♡</span><h3>Your first experience starts here.</h3><p>Save an experience and it will appear here. Once published, you can share its private recipient link and review responses.</p><a className="platform-text-link" href="/create" onClick={(event) => { event.preventDefault(); openNewExperience() }}>Create your first experience →</a></div>}
{deleteTarget && <div className="confirm-overlay" role="presentation"><section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h3 id="delete-title">{savedDrafts.find((item) => item.id === deleteTarget)?.status === 'published' ? 'Delete this published experience?' : 'Delete this draft?'}</h3><p>This removes the experience and its uploaded images. If it is published, its recipient link will stop working. This cannot be undone.</p><div><button className="text-action" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="platform-button platform-button--small" onClick={() => deleteExperience(deleteTarget)}>Delete experience</button></div></section></div>}
<div className="prototype-note">{cloudReady ? 'Cloud storage is connected. Your experiences sync to your account.' : 'Cloud storage is not ready yet. Your drafts are backed up in this browser.'}</div></div></section>
    </main>
  )
}

export default PlatformApp

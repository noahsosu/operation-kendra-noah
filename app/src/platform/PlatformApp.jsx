import { useEffect, useMemo, useRef, useState } from 'react'
import { QUESTION_LIBRARY, QUESTION_LIBRARY_CATEGORIES } from '../data/questionLibrary'
import { snapshotQuestionScoring } from '../lib/platformScoring'
import { getCurrentUser, isAuthConfigured, loginAccount, logoutAccount, readSession, registerAccount, requestPasswordReset, completePasswordRecovery, updateAccountPassword, updateAccountName } from '../lib/platformAuth'
import ExperienceImageFields from './ExperienceImageFields'
import CreatorAnswerFields from './CreatorAnswerFields'
import { deleteCustomerExperience, isCloudDataConfigured, loadCustomerExperiences, loadSharedQuestionLibrary, publishCustomerExperience, saveCustomerExperience, submitQuestionSuggestion, createPlatformReport, getPublicPlatformSettings, loadCreatorSlotStatus, createPaystackSlotCheckout } from './platformCloud'
import './platform.css'
import './platform-refinement.css'

const EMPTY_DRAFT = {
  title: 'Our connection story',
  experienceMode: 'individual',
  creatorName: '',
  otherName: '',
  direction: 'I am asking someone',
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
  const [draftId, setDraftId] = useState(() => new URLSearchParams(window.location.search).get('id'))
  const requestedDraftIdRef = useRef(draftId)
  const [savedDrafts, setSavedDrafts] = useState([])
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [expandedCategory, setExpandedCategory] = useState('communication')
  const [showCustomForm, setShowCustomForm] = useState(false)
  const [customPrompt, setCustomPrompt] = useState('')
  const [customOptions, setCustomOptions] = useState(['', '', '', ''])
  const [customComparisonStyle, setCustomComparisonStyle] = useState('similar')
  const [editingCustomQuestionId, setEditingCustomQuestionId] = useState(null)
  const [slotStatus, setSlotStatus] = useState(null)
  const [slotStatusError, setSlotStatusError] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)
  const [accountNotice, setAccountNotice] = useState('')
  const [accountError, setAccountError] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)
  const [resetNotice, setResetNotice] = useState('')
  const [resetError, setResetError] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [settingsName, setSettingsName] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const [draftError, setDraftError] = useState('')
  const [sharedQuestions, setSharedQuestions] = useState(QUESTION_LIBRARY)
  const [cloudReady, setCloudReady] = useState(false)
  const [publishedLink, setPublishedLink] = useState('')
  const [publishBusy, setPublishBusy] = useState(false)
  const [purchaseBusy, setPurchaseBusy] = useState(false)
  const [purchaseError, setPurchaseError] = useState('')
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
    if (!user?.id) return undefined
    let active = true
    const requestedDraftId = requestedDraftIdRef.current

    async function loadWorkspace() {
      if (!isCloudDataConfigured) {
        setSavedDrafts([])
        setCloudReady(false)
        setAccountNotice('The platform database is not connected yet. Drafts and experiences will be saved to your account once Supabase is configured.')
        return
      }
      try {
        const records = await loadCustomerExperiences(user.id, readSession())
        if (!active) return
        setSavedDrafts(records)
        const requested = records.find((item) => item.id === requestedDraftId)
        if (requested?.status === 'published') {
          window.location.replace('/dashboard')
          return
        }
        setDraft(requested ? requested.data : EMPTY_DRAFT)
        setDraftId(requested?.id || null)
        setCloudReady(true)
      } catch (error) {
        if (active) {
          setSavedDrafts([])
          setCloudReady(false)
          setAccountNotice(error.message || 'Your cloud workspace could not be loaded. Please try again.')
        }
      }
      try {
        const status = await loadCreatorSlotStatus(readSession())
        if (active) { setSlotStatus(status); setSlotStatusError('') }
      } catch (error) {
        if (active) setSlotStatusError(error.message || 'Launch setup is incomplete. Apply the platform database migrations.')
      }
      try {
        const questions = await loadSharedQuestionLibrary()
        if (active && questions.length) setSharedQuestions(questions)
      } catch {}
    }

    const refreshExperienceCounts = async () => {
      if (!isCloudDataConfigured || document.visibilityState === 'hidden') return
      try {
        const records = await loadCustomerExperiences(user.id, readSession())
        if (active) setSavedDrafts(records)
      } catch {}
      try {
        const status = await loadCreatorSlotStatus(readSession())
        if (active) setSlotStatus(status)
      } catch (error) {
        if (active) setSlotStatusError(error.message || 'Launch setup is incomplete. Apply the platform database migrations.')
      }
    }

    loadWorkspace()
    const refreshInterval = window.setInterval(refreshExperienceCounts, 60000)
    window.addEventListener('focus', refreshExperienceCounts)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
      window.removeEventListener('focus', refreshExperienceCounts)
    }
  }, [user?.id])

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
        const result = await registerAccount({ name: values.get('name'), email: values.get('email'), password: values.get('password') })
        if (result.access_token) window.location.assign('/dashboard')
        else setAccountNotice('If you already have an account with this email, choose Log in below. Otherwise, check your inbox for a confirmation link, then return here to log in.')
      } else {
        await loginAccount({ email: values.get('email'), password: values.get('password') })
        window.location.assign('/dashboard')
      }
    } catch (error) {
      setAccountError(error.message || 'Unable to complete this request.')
    } finally {
      setAccountBusy(false)
    }
  }

  async function handlePurchaseSlots() {
    setPurchaseError('')
    setPurchaseBusy(true)
    try {
      const checkout = await createPaystackSlotCheckout(1, readSession())
      if (!checkout?.authorizationUrl) throw new Error('Paystack did not return a checkout link.')
      window.location.assign(checkout.authorizationUrl)
    } catch (error) {
      setPurchaseError(error.message || 'The additional slot purchase could not be started.')
      setPurchaseBusy(false)
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault()
    setResetError('')
    setResetNotice('')
    setAccountBusy(true)
    const values = new FormData(event.currentTarget)
    try {
      await requestPasswordReset(values.get('email'))
      setResetNotice('If an account exists for that address, a password reset link has been sent. Check your inbox.')
    } catch (error) {
      setResetError(error.message || 'The password reset email could not be sent.')
    } finally {
      setAccountBusy(false)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    setResetError('')
    setResetNotice('')
    setAccountBusy(true)
    const hashParams = new URLSearchParams(window.location.hash.slice(1))
    let accessToken = hashParams.get('access_token')
    const recoveryType = hashParams.get('type')
    const values = new FormData(event.currentTarget)
    try {
      if (new URLSearchParams(window.location.search).has('code')) {
        const recoveredSession = await completePasswordRecovery()
        accessToken = recoveredSession?.access_token
      } else if (recoveryType !== 'recovery') {
        throw new Error('This password reset link is invalid or has expired. Request a new one.')
      }
      await updateAccountPassword(values.get('password'), accessToken)
      await logoutAccount()
      setResetNotice('Your password has been updated. You can now sign in.')
      window.history.replaceState({}, document.title, '/reset-password')
    } catch (error) {
      setResetError(error.message || 'Your password could not be updated.')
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
    if (!prompt || options.length !== 4 || options.some((option) => !option)) {
      setSuggestionNotice('Add a question and all four answer options.')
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
    const options = customOptions.map((text) => text.trim())
    if (!prompt || options.length !== 4 || options.some((text) => !text)) return
    const id = editingCustomQuestionId || `custom-${Date.now()}`
    const question = {
      id,
      category: 'custom',
      isCustom: true,
      prompt,
      measures: 'Creator-written question.',
      comparisonStyle: customComparisonStyle,
      options: options.map((text, index) => ({ id: editingCustomQuestionId ? (draft.customQuestions.find((item) => item.id === id)?.options?.[index]?.id || `${id}-${index + 1}`) : `${id}-${index + 1}`, text })),
    }
    setDraft((current) => ({
      ...current,
      customQuestions: editingCustomQuestionId
        ? current.customQuestions.map((item) => item.id === id ? question : item)
        : [...current.customQuestions, question],
      selectedIds: current.selectedIds.includes(id) ? current.selectedIds : [...current.selectedIds, id],
    }))
    setCustomPrompt('')
    setCustomOptions(['', '', '', ''])
    setCustomComparisonStyle('similar')
    setEditingCustomQuestionId(null)
    setShowCustomForm(false)
  }

  function editCustomQuestion(question) {
    setEditingCustomQuestionId(question.id)
    setCustomPrompt(question.prompt)
    setCustomOptions(question.options.map((option) => option.text))
    setCustomComparisonStyle(question.comparisonStyle || 'similar')
    setShowCustomForm(true)
  }

  async function saveDraft() {
    if (!isCloudDataConfigured || !user?.id) {
      setDraftError('Your account database is not connected yet. Please try again after the platform setup is complete.')
      return null
    }
    if (savedDrafts.some((item) => item.id === draftId && item.status === 'published')) {
      setDraftError('Launched experiences are locked. Create a new draft to make another experience.')
      return null
    }
    if (!draft.title.trim()) { setDraftError('Give your experience a title before saving.'); return null }
    if (draft.selectedIds.length < 5) { setDraftError('Choose at least five questions before saving.'); return null }

    try {
      const record = await saveCustomerExperience({
        id: draftId,
        userId: user.id,
        draft: { ...draft, images: draft.images || {}, creatorAnswers: draft.creatorAnswers || {} },
        questions: selectedQuestions.map(snapshotQuestionScoring),
        session: readSession(),
      })
      setSavedDrafts((items) => [record, ...items.filter((item) => item.id !== record.id)])
      setDraft(record.data)
      setDraftId(record.id)
      setCloudReady(true)
      setAccountNotice('Draft saved to your account.')
      setPublishedLink('')
      setDraftError('')
      setSavedNotice(true)
      window.history.replaceState({}, '', '/create?id=' + encodeURIComponent(record.id))
      window.setTimeout(() => setSavedNotice(false), 2400)
      return record.id
    } catch (error) {
      setDraftError(error.message || 'Could not save this draft to your account. Please try again.')
      return null
    }
  }

  function openNewExperience() {
    // Let the app entry point resolve /create on a fresh navigation.
    // pushState alone does not trigger a React render in this route-based app.
    window.location.assign('/create')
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
    if (!draft.creatorName.trim() || !draft.otherName.trim()) {
      setDraftError(draft.experienceMode === 'group'
        ? 'Add your name and the group name before launching.'
        : 'Add your name and the other person’s name before launching.')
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
      loadCreatorSlotStatus(readSession()).then(setSlotStatus).catch(() => {})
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
          <p>Create a playful compatibility experience for a friend, partner or group. Choose your questions, make it yours, then share one simple link.</p>
          <div className="platform-hero-actions"><a className="platform-button" href="/register">Create your experience <span>→</span></a><a className="platform-text-link" href="/dashboard">Explore the dashboard</a></div>
          <div className="platform-preview"><div className="preview-top"><span>YOUR LITTLE EXPERIENCE</span><span>01 / 12</span></div><div className="preview-card"><span className="preview-heart">♡</span><h2>Let's get to know<br />each other.</h2><p>A few questions, a little curiosity, and no pressure.</p><div className="preview-options"><span>Talk it through</span><span>Take a little time</span><span>Keep it light</span></div><div className="preview-kevin"><img src="/assets/kevin/Kevin/Expression/Kevin_Standard.webp" alt="Kevin" /><div><span>KEVIN SAYS</span><p>Some connections are worth investigating. I have a notebook, a theory, and absolutely no intention of being ignored.</p></div></div></div></div>
        </section>
        <section className="platform-benefits"><div><span>01</span><h3>Make it yours</h3><p>Names, images, colours and a message that sounds like you.</p></div><div><span>02</span><h3>Choose the questions</h3><p>Start with 12, choose from 30, or write your own.</p></div><div><span>03</span><h3>Share a private link</h3><p>The other person can take part without creating an account.</p></div></section>
        <footer className="platform-footer">Some connections are worth investigating.</footer>
      </main>
    )
  }


  if (route === '/forgot-password') {
    return (
      <main className="account-shell">
        <nav className="platform-nav"><a className="platform-brand" href="/platform"><ConnectionMark /> Connection Theory</a><a href="/login" className="platform-text-link">Back to log in</a></nav>
        <section className="account-panel">
          <span className="platform-kicker">ACCOUNT RECOVERY</span>
          <h1>Let's get you<br /><em>back in.</em></h1>
          <p>Enter the email address on your account. We'll send a secure password reset link.</p>
          <form className="account-form" onSubmit={handleForgotPassword}>
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
            <button className="platform-button" type="submit" disabled={!isAuthConfigured || accountBusy}>{accountBusy ? 'Sending…' : 'Send reset link'} <span>→</span></button>
            {resetError && <p className="account-notice account-error" role="alert">{resetError}</p>}
            {resetNotice && <p className="account-notice" role="status">{resetNotice}</p>}
          </form>
          <div className="account-switch"><a href="/login">Return to log in</a></div>
        </section>
      </main>
    )
  }

  if (route === '/reset-password') {
    return (
      <main className="account-shell">
        <nav className="platform-nav"><a className="platform-brand" href="/platform"><ConnectionMark /> Connection Theory</a><a href="/login" className="platform-text-link">Back to log in</a></nav>
        <section className="account-panel">
          <span className="platform-kicker">SECURE ACCOUNT RECOVERY</span>
          <h1>Choose a<br /><em>new password.</em></h1>
          <p>Use at least eight characters. Your password is handled securely by Supabase.</p>
          <form className="account-form" onSubmit={handleResetPassword}>
            <label>New password<input name="password" type="password" autoComplete="new-password" minLength="8" placeholder="At least 8 characters" required /></label>
            <button className="platform-button" type="submit" disabled={!isAuthConfigured || accountBusy}>{accountBusy ? 'Updating…' : 'Update password'} <span>→</span></button>
            {resetError && <p className="account-notice account-error" role="alert">{resetError}</p>}
            {resetNotice && <p className="account-notice" role="status">{resetNotice}</p>}
          </form>
          <div className="account-switch"><a href="/login">Return to log in</a></div>
        </section>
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
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
            <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength="8" placeholder="At least 8 characters" required /></label>
            <button className="platform-button" type="submit" disabled={!isAuthConfigured || accountBusy || (registering && (publicSettingsLoading || (publicSettings && (publicSettings.maintenanceMode || !publicSettings.allowRegistrations))))}>{accountBusy ? 'Please wait…' : registering ? 'Create account' : 'Log in'} <span>→</span></button>
            {accountError && <p className="account-notice account-error" role="alert">{accountError}</p>}
            {accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}
          </form>
          {!registering && <div className="account-switch"><a href="/forgot-password">Forgot your password?</a></div>}
          <div className="account-switch">{registering ? 'Already have an account?' : 'New to Connection Theory?'} <a href={registering ? '/login' : '/register'}>{registering ? 'Log in' : 'Create an account'}</a></div>
          <div className="account-preview-note">Secure sign-in is handled by Supabase. Passwords are never stored by this application.</div>
        </section>
      </main>
    )
  }

  if (route === '/settings') {
    return (
      <main className="dashboard-shell">
        <aside className="dashboard-sidebar"><a href="/platform" className="platform-brand"><ConnectionMark /> Connection Theory</a><div className="sidebar-section">WORKSPACE</div><a className="sidebar-link" href="/dashboard">◫ <span>Overview</span></a><a className="sidebar-link" href="/create">＋ <span>New experience</span></a><a className="sidebar-link sidebar-link--active" href="/settings">⚙ <span>Settings</span></a><div className="sidebar-bottom"><div className="avatar-circle">{(user?.user_metadata?.full_name || user?.email || "U").slice(0, 1).toUpperCase()}</div><div><strong>{user?.user_metadata?.full_name || "Your workspace"}</strong><small>{user?.email}</small></div><button className="sidebar-signout" onClick={handleLogout}>Log out</button></div></aside>
        <section className="dashboard-main"><header className="dashboard-topbar"><span>Workspace / Settings</span><a href="/platform">View website ↗</a></header><div className="dashboard-content settings-content"><span className="platform-kicker">WORKSPACE PREFERENCES</span><h1>Make this space<br /><em>feel like yours.</em></h1><p className="dashboard-intro">Manage your profile and contribute ideas to the shared question library.</p><form className="settings-card settings-profile-form" onSubmit={saveProfile}><div><strong>Profile name</strong><p>Update the name displayed in your workspace.</p><input value={settingsName} onChange={(event) => setSettingsName(event.target.value)} minLength="2" maxLength="80" required /></div><button className="platform-button platform-button--small" type="submit">Save profile</button></form><section className="settings-card"><div><strong>Email address</strong><p>{user?.email}</p></div><span>Managed by Supabase Auth</span></section><section className="settings-card"><div><strong>Privacy</strong><p>Your saved experience data and results are account-protected. Published experiences use unguessable recipient links. Uploaded images use public media URLs and can be viewed by anyone who has the direct image URL.</p></div><span>Platform controls</span></section><section className="settings-card settings-suggestion-card"><div><strong>Suggest a shared question</strong><p>Send a creator-written question to the platform owner. It remains private unless it is reviewed and approved for the shared library.</p></div><form onSubmit={submitQuestionSuggestionForm}><label>Question<textarea value={suggestionPrompt} onChange={(event) => setSuggestionPrompt(event.target.value)} maxLength={500} required /></label><label>Category<select value={suggestionCategory} onChange={(event) => setSuggestionCategory(event.target.value)}><option value="communication">Communication</option><option value="values">Values & expectations</option><option value="personality">Personality</option><option value="lifestyle">Lifestyle</option><option value="interests">Interests & humour</option></select></label><div className="settings-suggestion-options">{suggestionOptions.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setSuggestionOptions((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>)}</div><button className="platform-button platform-button--small" type="submit" disabled={suggestionBusy}>{suggestionBusy ? 'Sending…' : 'Send for review'}</button>{suggestionNotice && <p className="account-notice" role="status">{suggestionNotice}</p>}</form></section><section className="settings-card settings-suggestion-card"><div><strong>Report a platform issue</strong><p>Send a technical issue or content concern to the platform owner for review.</p></div><form onSubmit={submitPlatformReport}><label>Reason<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option>Technical issue</option><option>Inappropriate content</option><option>Safety concern</option><option>Other</option></select></label><label>Details<textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} rows={4} placeholder="Describe the issue." /></label><button className="platform-button platform-button--small" type="submit" disabled={reportBusy}>{reportBusy ? 'Sending…' : 'Send report'}</button>{reportNotice && <p className="account-notice" role="status">{reportNotice}</p>}</form></section>{settingsNotice && <p className="account-notice" role="status">{settingsNotice}</p>}<div className="prototype-note">{cloudReady ? 'Your experiences are synchronised with your account.' : 'Your account is authenticated. Drafts remain on this device until the Supabase migration is applied.'}</div></div></section>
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
            <p className="builder-intro">Choose who the experience is for, add your details, then build your question set.</p>
            <div className="builder-kevin-note">
              <img src="/assets/kevin/Kevin/Expression/Kevin_Thinking.webp" alt="Kevin" />
              <div><span>KEVIN’S NOTE</span><p>Pick questions that reveal something real. A thoughtful set beats a long, random one. I should know. I investigate these things.</p></div>
            </div>
            <div className="builder-card">
              <label>What should we call this experience?<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={120} placeholder="e.g. A little getting-to-know-you" /></label>
              <fieldset className="experience-mode-picker"><legend>Who will take part?</legend><label><input type="radio" name="experienceMode" checked={(draft.experienceMode || 'individual') === 'individual'} onChange={() => setDraft({ ...draft, experienceMode: 'individual' })} /> Individual <small>One person completes this experience.</small></label><label><input type="radio" name="experienceMode" checked={draft.experienceMode === 'group'} onChange={() => setDraft({ ...draft, experienceMode: 'group' })} /> Group <small>Share one link with as many people as you like.</small></label></fieldset>
              <div className="builder-fields"><label>Your name<input value={draft.creatorName} onChange={(event) => setDraft({ ...draft, creatorName: event.target.value })} maxLength={80} placeholder="Your name" /></label><label>{draft.experienceMode === 'group' ? 'Group name' : 'Other person’s name'}<input value={draft.otherName} onChange={(event) => setDraft({ ...draft, otherName: event.target.value })} maxLength={80} placeholder={draft.experienceMode === 'group' ? 'e.g. The Inner Circle' : 'Their name'} /></label></div>
              <label>Opening message<textarea value={draft.welcomeMessage} onChange={(event) => setDraft({ ...draft, welcomeMessage: event.target.value })} maxLength={280} rows={3} placeholder="A short note before the questions begin." /></label>
              <label>Closing message<textarea value={draft.closingMessage} onChange={(event) => setDraft({ ...draft, closingMessage: event.target.value })} maxLength={280} rows={2} placeholder="A thank-you message after the questions." /></label>
              <div className="theme-picker"><span className="theme-label">Choose a starting theme</span><div className="theme-options">
                <label className={draft.theme === 'rose' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="rose" checked={draft.theme === 'rose'} onChange={() => setDraft({ ...draft, theme: 'rose' })} /><span className="theme-swatch theme-swatch--rose" />Rose</label>
                <label className={draft.theme === 'sage' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="sage" checked={draft.theme === 'sage'} onChange={() => setDraft({ ...draft, theme: 'sage' })} /><span className="theme-swatch theme-swatch--sage" />Sage</label>
                <label className={draft.theme === 'midnight' ? 'theme-option is-active' : 'theme-option'}><input type="radio" name="theme" value="midnight" checked={draft.theme === 'midnight'} onChange={() => setDraft({ ...draft, theme: 'midnight' })} /><span className="theme-swatch theme-swatch--midnight" />Midnight</label>
              </div></div>
            </div>
            <ExperienceImageFields
              images={draft.images || {}}
              onChange={(images) => setDraft((current) => ({ ...current, images }))}
              experienceMode={draft.experienceMode || 'individual'}
            />
            {draftError && <p className="account-notice account-error" role="alert">{draftError}</p>}
            <div className="question-builder-heading"><div><span className="platform-kicker">THE QUESTION SET</span><h2>Choose what feels right.</h2><p>We've selected the original 12 to get you started. Add or remove any question.</p></div><div className="selected-counter"><strong>{draft.selectedIds.length}</strong><span>selected</span></div></div>
            <div className="question-presets" aria-label="Choose a question set size">
              <span>QUICK START</span>
              {[5, 10, 30].map((count) => <button type="button" key={count} className={draft.selectedIds.length === count && draft.selectedIds.every((id) => allQuestions.slice(0, count).some((question) => question.id === id)) ? 'is-active' : ''} onClick={() => setDraft((current) => ({ ...current, selectedIds: allQuestions.slice(0, count).map((question) => question.id) }))}>{count} questions</button>)}
            </div>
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
            {draft.customQuestions.length > 0 && <section className="custom-saved"><span className="platform-kicker">YOUR PRIVATE QUESTIONS</span>{draft.customQuestions.map((question) => <div className="private-question" key={question.id}><label><input type="checkbox" checked={draft.selectedIds.includes(question.id)} onChange={() => toggleQuestion(question.id)} /><strong>{question.prompt}</strong></label><div><button type="button" onClick={() => editCustomQuestion(question)}>Edit</button><button type="button" onClick={() => setDraft({ ...draft, customQuestions: draft.customQuestions.filter((item) => item.id !== question.id), selectedIds: draft.selectedIds.filter((id) => id !== question.id) })}>Remove</button></div></div>)}</section>}
            <button className="custom-question-cta" onClick={() => { setShowCustomForm(!showCustomForm); setEditingCustomQuestionId(null); setCustomPrompt(''); setCustomOptions(['', '', '', '']) }}><span>＋</span><span><strong>Write your own question</strong><small>Only you can see and reuse your custom questions.</small></span><span>{showCustomForm ? '−' : '→'}</span></button>
            {showCustomForm && <form className="custom-question-form" onSubmit={saveCustomQuestion}><label>Your question<textarea value={customPrompt} onChange={(event) => setCustomPrompt(event.target.value)} maxLength={240} placeholder="What would you like to ask?" required /></label><div className="custom-options-grid">{customOptions.map((option, index) => <label key={index}>Option {index + 1}<input value={option} onChange={(event) => setCustomOptions((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Answer option ${index + 1}`} required /></label>)}</div><label>How should answers be compared?<select value={customComparisonStyle} onChange={(event) => setCustomComparisonStyle(event.target.value)}><option value="similar">Similar answers score higher</option><option value="complementary">Different but complementary answers can align</option><option value="exact">Exact agreement matters most</option></select></label><p className="form-hint">Every custom question needs four answer options. Choose the comparison style that best fits your question.</p><button className="platform-button" type="submit">{editingCustomQuestionId ? 'Save question changes' : 'Add to my questions'}</button></form>}
            <CreatorAnswerFields
              questions={selectedQuestions}
              answers={draft.creatorAnswers || {}}
              onChange={(creatorAnswers) => setDraft((current) => ({ ...current, creatorAnswers }))}
            />
{accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}{publishedLink && <div className="published-link-panel"><span>Your recipient link</span><a href={publishedLink}>{publishedLink}</a><button type="button" onClick={() => navigator.clipboard?.writeText(publishedLink)}>Copy link</button></div>}{slotStatusError && <p className="account-notice account-error" role="status">Launch controls are unavailable: {slotStatusError}</p>}<div className="builder-bottom"><span>{savedNotice ? (cloudReady ? 'Draft saved to your account.' : 'Draft saved on this device.') : (cloudReady ? 'Cloud-synced draft.' : 'Save to your account when the cloud database is ready.')}</span><div><button className="platform-button platform-button--secondary" onClick={saveDraft}>Save draft</button><button className="platform-button" onClick={slotStatus?.availableSlots <= 0 && slotStatus?.paymentsEnabled ? handlePurchaseSlots : publishExperience} disabled={publishBusy || purchaseBusy || !slotStatus || (slotStatus.availableSlots <= 0 && !slotStatus.paymentsEnabled)}>{publishBusy ? 'Publishing…' : purchaseBusy ? 'Opening secure checkout…' : !slotStatus ? (slotStatusError ? 'Launch setup unavailable' : 'Checking launch slots…') : slotStatus.availableSlots <= 0 ? (slotStatus.paymentsEnabled ? 'Purchase a launch slot' : 'No launch slots left') : 'Publish experience'} <span>→</span></button></div></div>
          </section>
          <aside className="builder-aside"><div className="aside-sticky"><span className="platform-kicker">LIVE PREVIEW</span><div className={"experience-mini-preview theme-" + draft.theme}>{draft.images?.cover && <img className="experience-preview-cover" src={draft.images.cover} alt="Experience cover preview" />}<div className="experience-preview-people">{draft.images?.creator && <img src={draft.images.creator} alt="Your photo" />}{draft.images?.recipient && <img src={draft.images.recipient} alt="Recipient photo" />}</div><span>{draft.creatorName || "YOUR NAME"} + {draft.otherName || "THEIR NAME"}</span><h3>{draft.title || "Your experience title"}</h3><p>{draft.welcomeMessage}</p><div className="experience-mini-kevin"><img src="/assets/kevin/Kevin/Expression/Kevin_Standard.webp" alt="Kevin" /><span><b>KEVIN SAYS</b><small>I will supervise the investigation. You're welcome.</small></span></div><small>{draft.selectedIds.length} questions selected</small></div><h3>Your question set</h3><strong className="aside-total">{draft.selectedIds.length}<small> / {allQuestions.length}</small></strong><p>questions selected</p><div className="aside-selected-list">{selectedQuestions.slice(0, 5).map((question, index) => <div key={question.id}><span>{String(index + 1).padStart(2, '0')}</span>{question.prompt}</div>)}{selectedQuestions.length > 5 && <small>+ {selectedQuestions.length - 5} more questions</small>}{selectedQuestions.length === 0 && <small>Your selected questions will appear here.</small>}</div><div className="aside-note">A good conversation matters more than a long questionnaire. Choose only what feels useful.</div></div></aside>
        </div>
      </main>
    )
  }

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <a href="/platform" className="platform-brand"><ConnectionMark /> Connection Theory</a>
        <div className="sidebar-section">WORKSPACE</div>
        <a className="sidebar-link sidebar-link--active" href="/dashboard">◫ <span>Overview</span></a>
        <a className="sidebar-link" href="/create">＋ <span>New experience</span></a>
        <a className="sidebar-link" href="/settings">⚙ <span>Settings</span></a>
        <div className="sidebar-bottom">
          <div className="avatar-circle">{(user?.user_metadata?.full_name || user?.email || "U").slice(0, 1).toUpperCase()}</div>
          <div><strong>{user?.user_metadata?.full_name || "Your workspace"}</strong><small>{user?.email}</small></div>
          <button className="sidebar-signout" onClick={handleLogout}>Log out</button>
        </div>
      </aside>
      <section className="dashboard-main">
        <header className="dashboard-topbar"><span>Workspace / Overview</span><a href="/platform">View website ↗</a></header>
        <div className="dashboard-content dashboard-content--simple">
          <div className="dashboard-heading-row">
            <div>
              <span className="platform-kicker">YOUR WORKSPACE</span>
              <h1>Your experiences</h1>
              <p className="dashboard-intro">Create an experience, share its link and see each completed result here.</p>
            </div>
            <a className="platform-button" href="/create" onClick={(event) => { event.preventDefault(); openNewExperience() }}>＋ New experience</a>
          </div>

          <section className="dashboard-quick-stats" aria-label="Workspace activity">
            <article><span>Launched</span><strong>{savedDrafts.filter((item) => item.status === 'published').length}</strong></article>
            <article><span>Completed responses</span><strong>{savedDrafts.reduce((total, item) => total + (item.status === 'published' ? Number(item.responseCount || 0) : 0), 0)}</strong></article>
            <article><span>Drafts</span><strong>{savedDrafts.filter((item) => item.status !== 'published').length}</strong></article>
          </section>

          <section className="slot-summary slot-summary--simple">
            <div>
              <span className="platform-kicker">LAUNCH SLOTS</span>
              <strong>{slotStatus ? `${slotStatus.availableSlots} available` : 'Checking…'}</strong>
              <p>{slotStatus
                ? slotStatus.availableSlots > 0
                  ? `${slotStatus.launchedCount} of ${3 + slotStatus.extraSlots} used. Saved drafts do not use a slot.`
                  : slotStatus.paymentsEnabled
                    ? 'You have used all available launch slots.'
                    : 'You have used your three free launches. Additional slots will be available later.'
                : 'Your launch allowance will appear here.'}</p>
            </div>
            <div className="slot-progress-track" aria-label={slotStatus ? `${slotStatus.launchedCount} of ${3 + slotStatus.extraSlots} launch slots used` : 'Checking launch slots'}>
              <span style={{ width: slotStatus ? `${Math.min(100, slotStatus.launchedCount / Math.max(1, 3 + slotStatus.extraSlots) * 100)}%` : '0%' }} />
            </div>
            <span className="slot-summary-note">3 free launches</span>
          </section>
          {slotStatus?.availableSlots === 0 && slotStatus?.paymentsEnabled && (
            <div className="slot-purchase-panel">
              <div><strong>Need another launch slot?</strong><p>One additional permanent slot costs {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(slotStatus.slotPriceKobo || 0) / 100)}.</p></div>
              <button className="platform-button platform-button--small" type="button" onClick={handlePurchaseSlots} disabled={purchaseBusy}>{purchaseBusy ? 'Opening secure checkout…' : 'Purchase one slot'}</button>
            </div>
          )}
          {purchaseError && <p className="account-notice account-error" role="alert">{purchaseError}</p>}
          {new URLSearchParams(window.location.search).get('payment') === 'complete' && <p className="account-notice" role="status">Your payment status is being verified. A new slot will appear only after successful confirmation.</p>}
          {accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}
          <div className="dashboard-section-heading dashboard-section-heading--simple">
            <div><span className="platform-kicker">YOUR SAVED WORK</span><h2>Saved experiences</h2></div>
            <span className="draft-pill">{savedDrafts.length} total</span>
          </div>

          {savedDrafts.length ? (
            <div className="experience-list">
              {savedDrafts.map((record) => (
                <article className="experience-preview-card experience-preview-card--simple" key={record.id}>
                  <div className="experience-card-main">
                    <div className="experience-card-labels">
                      <span className="platform-kicker">{record.status === 'published' ? 'LAUNCHED' : 'DRAFT'}</span>
                      <span className="experience-mode-tag">{record.experienceMode === 'group' ? 'Group' : 'Individual'}</span>
                    </div>
                    <h3>{record.title}</h3>
                    <p>{record.data.selectedIds.length} questions · {record.status === 'published' ? `${record.responseCount || 0} completed responses` : 'Not launched yet'}</p>
                    {record.status === 'published' && <span className={record.participationOpen ? 'experience-status is-open' : 'experience-status'}>{record.participationOpen ? 'Accepting responses' : 'Responses paused'}</span>}
                  </div>
                  <div className="experience-card-actions">
                    {record.status !== 'published' ? (
                      <>
                        <a className="platform-button platform-button--small" href={`/create?id=${encodeURIComponent(record.id)}`}>Continue draft</a>
                        <button className="text-action text-action--danger" onClick={() => setDeleteTarget(record.id)}>Delete draft</button>
                      </>
                    ) : (
                      <>
                        <a className="text-action" href={`/results/${record.id}`}>View results</a>
                        <a className="text-action" href={`/experience/${record.publicToken}`}>Open link</a>
                        <button className="text-action" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/experience/${record.publicToken}`)}>Copy link</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-experiences empty-experiences--simple">
              <span className="empty-icon">♡</span>
              <h3>Your first experience starts here.</h3>
              <p>Choose individual or group, pick your questions and save a draft. You can launch it when it is ready.</p>
              <a className="platform-button" href="/create" onClick={(event) => { event.preventDefault(); openNewExperience() }}>Create an experience <span>→</span></a>
            </div>
          )}

          {deleteTarget && (
            <div className="confirm-overlay" role="presentation">
              <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
                <h3 id="delete-title">Delete this draft?</h3>
                <p>This permanently removes the draft and its uploaded images. Launched experiences cannot be deleted because each one uses a permanent launch slot.</p>
                <div><button className="text-action" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="platform-button platform-button--small" onClick={() => deleteExperience(deleteTarget)}>Delete draft</button></div>
              </section>
            </div>
          )}
          <div className="prototype-note">{cloudReady ? 'Your experiences are saved to your account.' : 'Connect the platform database to save experiences.'}</div>
        </div>
      </section>
    </main>
  )
}

export default PlatformApp

import { useEffect, useState } from 'react'
import { loadPublishedExperience } from './recipientExperienceApi'
import CustomerDemoExperience from './CustomerDemoExperience'
import './recipientExperience.css'

export default function RecipientExperience({ token }) {
  const [experience, setExperience] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    loadPublishedExperience(token)
      .then((data) => {
        if (!active) return
        if (!Array.isArray(data.questions) || data.questions.length === 0) {
          throw new Error('This experience does not contain any available questions.')
        }
        setExperience(data)
      })
      .catch((reason) => {
        if (active) setError(reason.message || 'This experience could not be opened.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  if (loading) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><p>Kevin is preparing the case file…</p></section></main>
  }

  if (error || !experience) {
    return <main className="recipient-shell"><section className="recipient-state-card"><span className="recipient-brand">Connection Theory</span><h1>This link is not available.</h1><p>{error || 'The experience could not be found.'}</p></section></main>
  }

  return <CustomerDemoExperience experience={experience} token={token} />
}

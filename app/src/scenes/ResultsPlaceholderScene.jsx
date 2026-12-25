import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import { QUESTIONS } from '../data/questions'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'
import { getKevinSubmissionMessage } from '../lib/platformQuestionnaire'

function scoreLabel(score) {
  if (score === null || score === undefined) return 'Not enough answers'
  if (score >= 85) return 'Strong alignment'
  if (score >= 70) return 'A promising overlap'
  if (score >= 50) return 'Some common ground'
  return 'Different approaches'
}

function getKevinVerdict(score) {
  if (score === null) return { expression: 'suspicious', line: 'The case is missing evidence. I refuse to invent a score just to satisfy the audience. We have standards in this production.' }
  if (score >= 85) return { expression: 'celebrating', line: 'Well, look at that! A strong collection of shared answers. I would like to thank the evidence, the contestants and, naturally, the excellent hosting. Please hold your applause until the credits.' }
  if (score >= 70) return { expression: 'smirking', line: 'There is promising overlap here. I had a theory, obviously. I always have a theory. But the answers get the final word, not my suspiciously confident moustache.' }
  if (score >= 50) return { expression: 'standard', line: 'Some answers line up; others have taken separate exits. That is useful conversation material, not a verdict. Different answers can make for an interesting conversation, and I am an excellent host of those.' }
  return { expression: 'embarrassed', line: 'The answers show different approaches. No dramatic elimination music, please. This is information, not a disaster, and nobody owes anyone a particular outcome. A good host knows when to respect the result.' }
}

export default function ResultsPlaceholderScene({ result, saveStatus, onContinue, onExit, questions = QUESTIONS, config = DEMO_CONFIG }) {
  if (!result) {
    return (
      <div className="scene">
        <ExitControl onExit={onExit} />
        <div className="scene__kevin"><Kevin expression="suspicious" size="lg" /></div>
        <div className="scene__body">
          <h1 className="scene__title">{saveStatus === 'saving' ? 'Kevin is filing the evidence…' : 'Case file incomplete'}</h1>
          <p className="scene__text">{saveStatus === 'saving' ? 'The answers are being matched against the creator’s saved responses. Please allow the investigator a moment.' : 'The production team has misplaced the comparison. I have requested a meeting. It will be brief and deeply uncomfortable.'}</p>
        </div>
      </div>
    )
  }

  const verdict = getKevinVerdict(result.rawScore)
  const categoryLabels = { communication: 'Communication', values: 'Values & Expectations', personality: 'Personality', lifestyle: 'Lifestyle', interests: 'Interests & Humour', custom: 'Your questions' }
  const categories = Object.entries(result.categoryScores || {}).map(([key, meta]) => ({ key, ...meta, label: categoryLabels[key] || meta.label }))
  const questionById = Object.fromEntries(questions.map((question) => [question.id, question]))
  const strongestDifferences = [...result.differences].slice(0, 3)
  const sharedCount = result.sharedAnswers.length
  const unansweredCount = result.unanswered.length
  const hostSubmissionNote = getKevinSubmissionMessage({
    creatorName: config.participants.personA.name,
    recipientName: config.participants.personB.name,
  })

  return (
    <div className="scene results-scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin"><Kevin expression={verdict.expression} size="lg" /></div>
      <div className="scene__body">
        <p className="results-eyebrow">KEVIN’S INVESTIGATION REPORT</p>
        <h1 className="scene__title">The connection case file</h1>
        <p className="scene__text">{verdict.line}</p>
        <p className="scene__text">{hostSubmissionNote}</p>
        {saveStatus === 'saving' && <p className="save-status">Saving this case file…</p>}
        {saveStatus === 'saved' && <p className="save-status">The answers are safely on file. Kevin has stamped the paperwork twice.</p>}
        {saveStatus === 'error' && <p className="save-status save-status--error">The answers could not be saved. Please try again before closing this page.</p>}

        <section className="score-card" aria-label="Overall compatibility result">
          <span className="score-card__label">CONNECTION COMPARISON</span>
          <div className="score-card__number">{result.rawScore === null ? '—' : result.rawScore}{result.rawScore !== null && <span>%</span>}</div>
          <strong className="score-card__verdict">{scoreLabel(result.rawScore)}</strong>
          <p className="score-card__note">Based on {(result.totalQuestionCount ?? questions.length) - unansweredCount} of {result.totalQuestionCount ?? questions.length} answered questions. This is a playful comparison, not a scientific measure or prediction.</p>
        </section>

        <section className="results-section">
          <h2 className="results-section__title">The category breakdown</h2>
          {categories.map((category) => (
            <div className="category-score" key={category.key}>
              <div className="category-score__heading"><span>{category.label}</span><strong>{category.score === null ? '—' : `${category.score}%`}</strong></div>
              <div className="category-score__track" role="progressbar" aria-label={category.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={category.score ?? 0} aria-valuetext={category.score === null ? 'No answers recorded' : `${category.score}%`}>
                <div className="category-score__fill" style={{ width: `${category.score ?? 0}%` }} />
              </div>
            </div>
          ))}
        </section>

        <section className="results-section">
          <h2 className="results-section__title">Clues you agreed on</h2>
          <p className="scene__text">You chose the same option on {sharedCount} {sharedCount === 1 ? 'question' : 'questions'}. I have highlighted the evidence. You may applaud the organisation.</p>
          {sharedCount > 0 ? <ul className="evidence-list">{result.sharedAnswers.slice(0, 4).map((item) => <li key={item.questionId}><strong>{questionById[item.questionId]?.prompt}</strong><span>{item.textA}</span></li>)}</ul> : <p className="evidence-empty">No identical answers this time. Similarity can show up in more than one way. My clipboard remains optimistic.</p>}
        </section>

        <section className="results-section">
          <h2 className="results-section__title">Where the evidence differs</h2>
          {strongestDifferences.length > 0 ? (
            <ul className="evidence-list">
              {strongestDifferences.map((item) => (
                <li key={item.questionId}>
                  <strong>{questionById[item.questionId]?.prompt}</strong>
                  <span><b>{config.participants.personA.name}:</b> {item.textB}</span>
                  <span><b>{config.participants.personB.name}:</b> {item.textA}</span>
                </li>
              ))}
            </ul>
          ) : <p className="evidence-empty">No differing answered questions to investigate. Suspiciously tidy. I may need a second clipboard.</p>}
        </section>

        {unansweredCount > 0 && <p className="results-footnote">{unansweredCount} question{unansweredCount === 1 ? ' was' : 's were'} skipped or left unanswered and excluded from the score.</p>}

        <div className="kevin-confession">
          <Kevin expression="smirking" size="sm" />
          <p>I am the host, not the judge. The comparison uses the creator’s saved answers and the guest’s submitted answers. The evidence gets the final word.</p>
        </div>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onContinue} disabled={saveStatus === 'saving'}>
          {saveStatus === 'saving' ? 'Saving case file…' : 'See the final message'}
        </button>
      </div>
    </div>
  )
}

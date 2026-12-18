import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import { CATEGORIES, QUESTIONS } from '../data/questions'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

function scoreLabel(score) {
  if (score === null || score === undefined) return 'Not enough answers'
  if (score >= 85) return 'Strong alignment'
  if (score >= 70) return 'A promising overlap'
  if (score >= 50) return 'Some common ground'
  return 'Different approaches'
}

function getKevinVerdict(score) {
  if (score === null) {
    return {
      expression: 'suspicious',
      line: 'A mysterious case. Not enough answers were available to calculate a fair comparison. I refuse to manufacture evidence.',
    }
  }
  if (score >= 85) {
    return {
      expression: 'celebrating',
      line: 'Well. That is a rather encouraging collection of clues. I would like the record to show that I expected this. The evidence speaks for itself.',
    }
  }
  if (score >= 70) {
    return {
      expression: 'smirking',
      line: 'There is some promising overlap here. I am not saying I planned this investigation to produce a particular result. I am saying the evidence is being unusually cooperative.',
    }
  }
  if (score >= 50) {
    return {
      expression: 'standard',
      line: 'Some things line up, and some do not. That is what getting to know another person is for. Compatibility is not decided by a spreadsheet. Even a very handsome spreadsheet.',
    }
  }
  return {
    expression: 'embarrassed',
    line: 'The answers show some different approaches. That is not a disaster. It simply means people are more complicated than my best friend would prefer.',
  }
}

export default function ResultsPlaceholderScene({ result, saveStatus, onContinue, onExit }) {
  if (!result) {
    return (
      <div className="scene">
        <ExitControl onExit={onExit} />
        <div className="scene__kevin"><Kevin expression="suspicious" size="lg" /></div>
        <div className="scene__body">
          <h1 className="scene__title">Case file incomplete</h1>
          <p className="scene__text">I could not find a completed comparison. No invented evidence. We will have to close this file.</p>
        </div>
      </div>
    )
  }

  const verdict = getKevinVerdict(result.rawScore)
  const categories = Object.entries(CATEGORIES).map(([key, meta]) => ({
    key,
    label: meta.label,
    ...result.categoryScores[key],
  }))
  const questionById = Object.fromEntries(QUESTIONS.map((question) => [question.id, question]))
  const strongestDifferences = [...result.differences].slice(0, 3)
  const sharedCount = result.sharedAnswers.length
  const unansweredCount = result.unanswered.length

  return (
    <div className="scene results-scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression={verdict.expression} size="lg" />
      </div>
      <div className="scene__body">
        <p className="results-eyebrow">THE INVESTIGATION REPORT</p>
        <h1 className="scene__title">The friendship compatibility file</h1>
        <p className="scene__text">{verdict.line}</p>
        {saveStatus === 'saving' && <p className="save-status">Saving this case file…</p>}
        {saveStatus === 'saved' && <p className="save-status">Your answers have been saved.</p>}
        {saveStatus === 'error' && <p className="save-status save-status--error">Your answers could not be saved. Please try again before closing this page.</p>}

        <section className="score-card" aria-label="Overall compatibility result">
          <span className="score-card__label">FRIENDSHIP COMPATIBILITY</span>
          <div className="score-card__number">
            {result.rawScore === null ? '—' : result.rawScore}
            {result.rawScore !== null && <span>%</span>}
          </div>
          <strong className="score-card__verdict">{scoreLabel(result.rawScore)}</strong>
          <p className="score-card__note">
            Based on {12 - unansweredCount} of 12 answered questions. This is a playful comparison, not a scientific measure or prediction.
          </p>
        </section>

        <section className="results-section">
          <h2 className="results-section__title">The category breakdown</h2>
          {categories.map((category) => (
            <div className="category-score" key={category.key}>
              <div className="category-score__heading">
                <span>{category.label}</span>
                <strong>{category.score === null ? '—' : `${category.score}%`}</strong>
              </div>
              <div
                className="category-score__track"
                role="progressbar"
                aria-label={category.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={category.score ?? 0}
                aria-valuetext={category.score === null ? 'No answers recorded' : `${category.score}%`}
              >
                <div
                  className="category-score__fill"
                  style={{ width: `${category.score ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        <section className="results-section">
          <h2 className="results-section__title">Clues you agreed on</h2>
          <p className="scene__text">
            You chose the same option on {sharedCount} {sharedCount === 1 ? 'question' : 'questions'}.
          </p>
          {sharedCount > 0 ? (
            <ul className="evidence-list">
              {result.sharedAnswers.slice(0, 4).map((item) => (
                <li key={item.questionId}>
                  <strong>{questionById[item.questionId]?.prompt}</strong>
                  <span>{item.textA}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="evidence-empty">No identical answers this time. Similarity can show up in more than one way.</p>
          )}
        </section>

        <section className="results-section">
          <h2 className="results-section__title">Different-coloured detective flags</h2>
          {strongestDifferences.length > 0 ? (
            <ul className="evidence-list">
              {strongestDifferences.map((item) => (
                <li key={item.questionId}>
                  <strong>{questionById[item.questionId]?.prompt}</strong>
                  <span><b>{DEMO_CONFIG.participants.personA.name}:</b> {item.textB}</span>
                  <span><b>{DEMO_CONFIG.participants.personB.name}:</b> {item.textA}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="evidence-empty">No differing answered questions to investigate. Suspiciously tidy.</p>
          )}
        </section>

        {unansweredCount > 0 && (
          <p className="results-footnote">
            {unansweredCount} question{unansweredCount === 1 ? ' was' : 's were'} skipped or left unanswered and excluded from the score.
          </p>
        )}

        <div className="kevin-confession">
          <Kevin expression="smirking" size="sm" />
          <p>
            This demonstration uses a fixed set of sample answers for the first participant. In a real experience, the creator would provide their own answers. The comparison is calculated from the submitted responses, not from a negotiated score.
          </p>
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

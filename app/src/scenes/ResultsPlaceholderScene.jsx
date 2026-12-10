import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'

/**
 * Deliberately shows no score of any kind — not rawScore, not a category
 * breakdown, nothing. This scene's only job is to confirm the
 * questionnaire finished and a result was generated; designing what
 * Kendra actually sees is M7's job.
 */
export default function ResultsPlaceholderScene({ result, onExit }) {
  const hasResult = Boolean(result)

  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="celebrating" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">Case file complete</h1>
        <p className="scene__text">
          {hasResult
            ? "All twelve questions are in, and the comparison's been run. The full results experience isn't built yet — that's next."
            : 'Something went wrong putting the case file together.'}
        </p>
      </div>
    </div>
  )
}

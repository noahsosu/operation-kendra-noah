import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'

export default function WelcomeScene({ onAdvance, onExit }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="standard" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">Operation: Kendra &amp; Noah</h1>
        <p className="scene__text">
          A playful little investigation, conducted by yours truly. Nothing
          official, nothing scientific — just a fun way to compare notes.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Let's begin
        </button>
      </div>
    </div>
  )
}

import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'

export default function CharacterIntroScene({ onAdvance, onExit }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="standard" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">Meet the suspects</h1>
        <p className="scene__text">
          Kendra and Noah. Twelve quick questions each — Noah's answers are
          already on file. Now it's your turn, Kendra.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Start the questions
        </button>
      </div>
    </div>
  )
}

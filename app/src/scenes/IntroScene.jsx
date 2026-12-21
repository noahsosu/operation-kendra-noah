import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function IntroScene({ onAdvance, onExit, config = DEMO_CONFIG }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="laughing" size="lg" />
      </div>
      <div className="scene__body">
        <p className="results-eyebrow">LIVE FROM THE CASE ROOM</p>
        <h1 className="scene__title">Here’s how tonight’s investigation works</h1>
        <p className="scene__text">{config.copy.intro}</p>
        <p className="scene__text">
          I’ll introduce the case, guide you through the questions and deliver commentary with the confidence of a bear who has never once been asked to leave a press conference. Answer honestly, skip anything you prefer not to answer, and leave whenever you like.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Bring on the participants
        </button>
      </div>
    </div>
  )
}

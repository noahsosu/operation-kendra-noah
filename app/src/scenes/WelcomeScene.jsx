import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function WelcomeScene({ onAdvance, onExit, config = DEMO_CONFIG }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="smirking" size="lg" />
      </div>
      <div className="scene__body">
        <p className="results-eyebrow">YOUR HOST · CHIEF INVESTIGATOR</p>
        <h1 className="scene__title">{config.productName}</h1>
        <p className="scene__text">{config.copy.welcome}</p>
        <p className="scene__text">House rule: answer honestly, skip anything you do not want to answer, and remember that Kevin is in charge of the microphone, not your life.</p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Kevin, take the stage
        </button>
      </div>
    </div>
  )
}

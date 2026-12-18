import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function IntroScene({ onAdvance, onExit }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="smirking" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">The case, as I understand it</h1>
        <p className="scene__text">
          {DEMO_CONFIG.copy.intro}
        </p>
        <p className="scene__text">
          This is a playful friendship compatibility test, not a scientific measure
          and certainly not a verdict on your friendship. Answer honestly,
          skip anything you prefer not to answer, and leave whenever you like.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Meet the participants
        </button>
      </div>
    </div>
  )
}

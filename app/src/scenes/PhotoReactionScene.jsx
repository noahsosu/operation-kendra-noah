import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function PhotoReactionScene({ onAdvance, onExit }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="shocked" size="lg" />
      </div>
      <div className="scene__body">
        <p className="results-eyebrow">A CLOSER LOOK AT THE EVIDENCE</p>
        <h1 className="scene__title">Kevin has reviewed the photographs</h1>
        <p className="scene__text">
          “Oh. Oh, my. This is a case worth investigating.”
        </p>
        <p className="scene__text">
          “Both participants have provided excellent photographic evidence. I shall remain professionally impartial. Mostly.”
        </p>
        <p className="scene__text">
          “I can see why these two wanted a proper compatibility report. The evidence deserves a thorough review.”
        </p>
        <p className="scene__text">
          “I have documented the relevant details. Any personal opinions remain classified.”
        </p>
        <p className="scene__text">
          “Back to the investigation. A connection is about more than first impressions.”
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Kevin, behave yourself
        </button>
      </div>
    </div>
  )
}

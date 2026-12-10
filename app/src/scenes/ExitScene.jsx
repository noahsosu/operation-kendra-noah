import Kevin from '../components/kevin/Kevin'
import './scenes.css'

/**
 * No ExitControl here — there's nothing left to exit from. No "are you
 * sure", no survey, no prompt to come back. Just a calm, warm stop.
 */
export default function ExitScene() {
  return (
    <div className="scene">
      <div className="scene__kevin">
        <Kevin expression="standard" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">That's okay</h1>
        <p className="scene__text">
          Thanks for stopping by — no pressure, and nothing's expected from
          here. Take care.
        </p>
      </div>
    </div>
  )
}

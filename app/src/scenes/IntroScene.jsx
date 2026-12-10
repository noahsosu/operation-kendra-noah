import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'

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
          Noah wanted a fun way to compare personalities. Kendra's already
          said she's not looking for a relationship right now — and that's
          completely fine, no case to answer there. This is just a
          lighthearted comparison, not a verdict on anything. Answer
          honestly, skip whatever you'd rather not answer, and leave
          whenever you like.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Continue
        </button>
      </div>
    </div>
  )
}

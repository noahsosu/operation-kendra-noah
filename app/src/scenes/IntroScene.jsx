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
          Noah is my best friend, and he thought it would be interesting to find out
          how compatible the two of you are as friends. So he asked me to run
          a little investigation and compare your answers. I should disclose
          that I am very much on his side. I will still report the answers
          honestly. Well, as honestly as a loyal best friend with a magnifying
          glass can.
        </p>
        <p className="scene__text">
          This is a playful friendship compatibility test, not a scientific measure
          and certainly not a verdict on your friendship. Answer honestly,
          skip anything you prefer not to answer, and leave whenever you like.
        </p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Meet the suspects
        </button>
      </div>
    </div>
  )
}

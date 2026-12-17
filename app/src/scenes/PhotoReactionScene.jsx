import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'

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
          “Oh. Oh, my. Well, Noah... I see we have a case worth investigating.”
        </p>
        <p className="scene__text">
          “Kendra, you look lovely. And then there's Noah.
          Look, I'm his best friend. I'm supposed to support him, not lie under oath.”
        </p>
        <p className="scene__text">
          “I can see why Noah wanted a proper compatibility report. He takes
          friendship research very seriously, apparently.”
        </p>
        <p className="scene__text">
          “To be fair, he has other qualities. I just haven't documented all of
          them yet. Please don't tell him I said that. He thinks I am here to help.”
        </p>
        <p className="scene__text">
          “Fine. Back to the investigation. Friendship is about more than first
          impressions. Which is fortunate for my best friend.”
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

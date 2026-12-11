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
        <h1 className="scene__title">Meet Kendra and Noah</h1>
        <p className="scene__text">
          Every investigation begins with identifying the people involved.
          Noah has submitted the evidence. And, apparently, so have you.
        </p>
        <div className="people-photos">
          <figure className="people-photo">
            <img src="/assets/people/kendra.jpg" alt="Kendra" loading="lazy" decoding="async" />
            <figcaption>Kendra</figcaption>
          </figure>
          <figure className="people-photo">
            <img src="/assets/people/noah.jpg" alt="Noah" loading="lazy" decoding="async" />
            <figcaption>Noah</figcaption>
          </figure>
        </div>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Kevin has something to say
        </button>
      </div>
    </div>
  )
}

import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function CharacterIntroScene({ onAdvance, onExit }) {
  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="standard" size="lg" />
      </div>
      <div className="scene__body">
        <h1 className="scene__title">Meet {DEMO_CONFIG.participants.personA.name} and {DEMO_CONFIG.participants.personB.name}</h1>
        <p className="scene__text">
          {DEMO_CONFIG.copy.invitation}
        </p>
        <div className="people-photos">
          <figure className="people-photo">
            <img src={DEMO_CONFIG.participants.personB.photo} alt={DEMO_CONFIG.participants.personB.name} loading="lazy" decoding="async" />
            <figcaption>{DEMO_CONFIG.participants.personB.name}</figcaption>
          </figure>
          <figure className="people-photo">
            <img src={DEMO_CONFIG.participants.personA.photo} alt={DEMO_CONFIG.participants.personA.name} loading="lazy" decoding="async" />
            <figcaption>{DEMO_CONFIG.participants.personA.name}</figcaption>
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

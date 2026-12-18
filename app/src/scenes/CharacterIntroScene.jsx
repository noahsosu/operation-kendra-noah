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
        <p className="results-eyebrow">MEET THE PEOPLE BEHIND THE CASE</p>
        <h1 className="scene__title">{DEMO_CONFIG.participants.personA.name} and {DEMO_CONFIG.participants.personB.name}</h1>
        <p className="scene__text">{DEMO_CONFIG.copy.invitation}</p>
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
        <p className="scene__text">And I’m Kevin. You may consider me the host, the investigator and the person keeping this production from descending into chaos. You’re welcome.</p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Let Kevin explain the evidence
        </button>
      </div>
    </div>
  )
}

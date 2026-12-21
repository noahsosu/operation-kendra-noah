import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

export default function PhotoReactionScene({ onAdvance, onExit, config = DEMO_CONFIG }) {
  const { personA, personB } = config.participants

  return (
    <div className="scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression="shocked" size="lg" />
      </div>
      <div className="scene__body">
        <p className="results-eyebrow">THE HOST HAS REVIEWED THE VISUAL EVIDENCE</p>
        <h1 className="scene__title">A strong opening for our case</h1>
        <p className="scene__text">“Well, well. {personA.name} and {personB.name}. A very interesting cast. I approve of the casting. Nobody asked, but that has never stopped a host.”</p>
        <p className="scene__text">“One participant’s answers are already in the file. The other participant is here to add their side. That, ladies and gentlemen, is what we call a developing investigation.”</p>
        <p className="scene__text">“I’ll keep the show moving, ask the important questions and provide expert-level facial expressions. You provide the honest answers.”</p>
        <p className="scene__text">“And remember: a photograph is an introduction, not a full biography. Let’s investigate what’s underneath the first impression.”</p>
      </div>
      <div className="scene__actions">
        <button type="button" className="primary-button" onClick={onAdvance}>
          Start the investigation
        </button>
      </div>
    </div>
  )
}

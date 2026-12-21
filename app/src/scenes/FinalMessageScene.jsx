import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

const RESPONSES = {
  talk: {
    title: 'The case may have a sequel.',
    text: 'Well, well. The participants may now compare notes and decide where the connection goes. My hosting duties are complete. My curiosity, unfortunately, is not.',
    expression: 'celebrating',
  },
  kevin: {
    title: 'Finally, the recognition I deserve.',
    text: 'A compliment for the host! Please direct all awards, trophies and tasteful fruit baskets to my office. I accept applause in several currencies.',
    expression: 'laughing',
  },
  later: {
    title: 'Case closed. No pressure.',
    text: 'Quite right. No pressure, no awkwardness and no obligation to explain. A good host knows when to end the show. Thank you for being part of it.',
    expression: 'neutral',
  },
}

export default function FinalMessageScene({ response, saveStatus, onRespond, onExit, config = DEMO_CONFIG }) {
  const selectedResponse = response ? RESPONSES[response] : null

  return (
    <div className="scene final-scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression={selectedResponse?.expression ?? 'smirking'} size="lg" />
      </div>
      <div className="scene__body">
        {selectedResponse ? (
          <>
            <p className="results-eyebrow">YOUR HOST’S FINAL WORD</p>
            <h1 className="scene__title">{selectedResponse.title}</h1>
            <p className="scene__text">{selectedResponse.text}</p>
            <p className="scene__text final-signoff">That’s the show. I’ve been Kevin, your host and chief investigator. Good night, and keep the evidence interesting.</p>
          </>
        ) : (
          <>
            <p className="results-eyebrow">KEVIN’S CLOSING REMARKS</p>
            <h1 className="scene__title">Before the credits roll…</h1>
            <p className="scene__text">{config.copy.finalMessage}</p>
            <p className="scene__text">My official report: you made it to the end, nobody had to interrogate a witness, and my clipboard remains in excellent condition. I call that a successful production.</p>
            <h2 className="final-question">How would you like to wrap up?</h2>
          </>
        )}
      </div>

      {selectedResponse && saveStatus === 'saving' && <p className="save-status">Saving your final response…</p>}
      {selectedResponse && saveStatus === 'saved' && <p className="save-status">Your final response has been saved. Kevin has filed it under “important paperwork”.</p>}
      {selectedResponse && saveStatus === 'error' && <p className="save-status save-status--error">Your final response could not be saved. Please try again.</p>}
      {selectedResponse && saveStatus === 'blocked' && <p className="save-status save-status--error">The case file was not saved, so this choice could not be recorded.</p>}

      {!selectedResponse && (
        <div className="scene__actions final-choices">
          <button type="button" className="primary-button" onClick={() => onRespond('talk')}>I’d like to compare notes</button>
          <button type="button" className="nav-button" onClick={() => onRespond('kevin')}>Kevin, you’re hilarious</button>
          <button type="button" className="nav-button" onClick={() => onRespond('later')}>Maybe another time, but thank you</button>
        </div>
      )}
    </div>
  )
}

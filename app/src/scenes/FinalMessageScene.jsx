import Kevin from '../components/kevin/Kevin'
import ExitControl from '../components/ui/ExitControl'
import './scenes.css'
import { DEMO_CONFIG } from '../data/demoConfig'

const RESPONSES = {
  talk: {
    title: 'The friendship case may have a sequel.',
    text: 'Well, would you look at that. The participants can take it from here. Perhaps they can compare notes and see where the connection goes.',
    expression: 'celebrating',
  },
  kevin: {
    title: 'At last. Recognition.',
    text: 'Finally. Appreciation for my outstanding detective work. I will be accepting awards on Thursdays. The participants can take it from here.',
    expression: 'laughing',
  },
  later: {
    title: 'Case closed, no pressure.',
    text: 'Understood. No pressure, no awkwardness, and no obligation to explain. Thank you for taking part. This detective knows when to close a case.',
    expression: 'neutral',
  },
}

export default function FinalMessageScene({ response, saveStatus, onRespond, onExit }) {
  const selectedResponse = response ? RESPONSES[response] : null

  return (
    <div className="scene final-scene">
      <ExitControl onExit={onExit} />
      <div className="scene__kevin">
        <Kevin expression={selectedResponse?.expression ?? 'embarrassed'} size="lg" />
      </div>
      <div className="scene__body">
        {selectedResponse ? (
          <>
            <p className="results-eyebrow">KEVIN’S FINAL NOTE</p>
            <h1 className="scene__title">{selectedResponse.title}</h1>
            <p className="scene__text">{selectedResponse.text}</p>
            <p className="scene__text final-signoff">Case closed. Thanks for taking part.</p>
          </>
        ) : (
          <>
            <p className="results-eyebrow">A NOTE FROM THE CREATOR</p>
            <h1 className="scene__title">One last thing</h1>
            <p className="scene__text">
              {DEMO_CONFIG.copy.finalMessage}
            </p>
            <p className="scene__text">
              And that is the message. Just a friendly compatibility test. No hidden terms and conditions. I checked.
            </p>
            <h2 className="final-question">How would you like to wrap up?</h2>
          </>
        )}
      </div>

      {selectedResponse && saveStatus === 'saving' && <p className="save-status">Saving your final response…</p>}
      {selectedResponse && saveStatus === 'saved' && <p className="save-status">Your final response has been saved.</p>}
      {selectedResponse && saveStatus === 'error' && <p className="save-status save-status--error">Your final response could not be saved. Please try again.</p>}
      {selectedResponse && saveStatus === 'blocked' && <p className="save-status save-status--error">The case file was not saved, so this choice could not be recorded.</p>}

      {!selectedResponse && (
        <div className="scene__actions final-choices">
          <button type="button" className="primary-button" onClick={() => onRespond('talk')}>
            I’d like to compare notes
          </button>
          <button type="button" className="nav-button" onClick={() => onRespond('kevin')}>
            Kevin, you’re hilarious
          </button>
          <button type="button" className="nav-button" onClick={() => onRespond('later')}>
            Maybe another time, but thank you
          </button>
        </div>
      )}
    </div>
  )
}

import './ExitControl.css'

/**
 * A quiet, always-visible way to leave the experience at any point.
 * Deliberately a single tap with no confirmation dialog, no "are you sure",
 * and no follow-up questions — friction at the exit is itself a form of
 * pressure, so there isn't any here.
 */
export default function ExitControl({ onExit }) {
  return (
    <button type="button" className="exit-control" onClick={onExit}>
      Leave anytime
    </button>
  )
}

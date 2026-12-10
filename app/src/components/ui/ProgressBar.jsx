import './ProgressBar.css'

export default function ProgressBar({ current, total }) {
  const percent = Math.min(100, Math.round((current / total) * 100))

  return (
    <div className="progress-bar">
      <span className="progress-bar__label">
        Question {current} of {total}
      </span>
      <div
        className="progress-bar__track"
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={1}
        aria-valuemax={total}
      >
        <div className="progress-bar__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export default function CreatorAnswerFields({ questions = [], answers = {}, onChange }) {
  const answered = questions.filter((question) => question.options.some((option) => option.id === answers[question.id])).length

  function updateAnswer(questionId, optionId) {
    onChange({ ...answers, [questionId]: optionId })
  }

  return (
    <section className="creator-answer-section">
      <div className="creator-answer-heading">
        <span className="platform-kicker">YOUR SIDE OF THE STORY</span>
        <h2>Answer your questions too.</h2>
        <p>Your answers let the results compare both people's choices. You can complete this now or return to it later.</p>
        <span className="creator-answer-count">{answered} of {questions.length} answered</span>
      </div>
      {questions.map((question, index) => (
        <label className="creator-answer-row" key={question.id}>
          <span><small>QUESTION {String(index + 1).padStart(2, '0')}</small><strong>{question.prompt}</strong></span>
          <select value={answers[question.id] || ''} onChange={(event) => updateAnswer(question.id, event.target.value)}>
            <option value="">Choose your answer</option>
            {question.options.map((option) => <option key={option.id} value={option.id}>{option.text}</option>)}
          </select>
        </label>
      ))}
    </section>
  )
}

const DEFAULT_KEVIN_INTROS = {
  communication: 'Welcome to the communication round. The art of saying what you mean before the other person hires a detective to interpret a two-word text. Fortunately, I am that detective. Speak freely.',
  values: 'Every person has a code. Some call it values; I call it the fine print. I read the fine print. I once read a cereal box warranty. Nothing escapes me. Let us see what matters to you.',
  personality: 'Personality round. No wrong answers, officially. Unofficially, I reserve the right to raise one eyebrow, make a note, and look directly into the camera.',
  lifestyle: 'Lifestyle. The small habits, the grand plans, the sacred weekend routine. This is where compatibility quietly reveals itself while everyone is busy discussing brunch.',
  interests: 'Interests. Excellent. A chance to discover what makes you light up. I have prepared follow-up questions, a notebook, and an entirely justified confidence in my taste.',
  custom: 'A question submitted by the creator. I was not consulted during production. A serious oversight. Still, I am a professional investigator and I shall recover with dignity.',
}

const HOST_ASIDES = [
  'I’m Kevin. Host, chief investigator, keeper of the official record. The clipboard is not decorative. Please respect the process.',
  'Interesting. I am going to underline that in my notebook. Twice. Continue; the case is not going to solve itself.',
  'Your answer has been entered into the official record. It is a very nice notebook, by the way. Leather-bound. Serious business.',
  'Excellent. A new clue. I shall now perform a thoughtful pause. It is part of the service.',
  'I am not judging. I am professionally observing. The expressive face is a separate feature and cannot be switched off.',
  'Clue secured. At this rate, I may have to ask the production team for a more challenging case.',
]

export function isValidQuestion(question) {
  if (!question || typeof question.id !== 'string' || !question.id.trim()) return false
  if (typeof question.prompt !== 'string' || !question.prompt.trim()) return false
  if (!Array.isArray(question.options) || question.options.length < 2) return false
  const ids = question.options.map((option) => option?.id)
  return ids.every((id) => typeof id === 'string' && id.trim())
    && new Set(ids).size === ids.length
    && question.options.every((option) => typeof option.text === 'string' && option.text.trim())
}

export function buildQuestionSet({ questionLibrary = [], customQuestions = [], selectedIds = [] } = {}) {
  const available = new Map([...questionLibrary, ...customQuestions].filter(isValidQuestion).map((question) => [question.id, question]))
  return [...new Set(selectedIds)].map((id) => available.get(id)).filter(Boolean)
}

export function sanitiseExperienceAnswers(questions = [], answers = {}) {
  const safeAnswers = answers && typeof answers === 'object' ? answers : {}
  const valid = {}
  const invalidQuestionIds = []
  for (const question of questions) {
    const answerId = safeAnswers[question.id]
    if (answerId === undefined || answerId === null || answerId === '') continue
    if (typeof answerId === 'string' && question.options.some((option) => option.id === answerId)) valid[question.id] = answerId
    else invalidQuestionIds.push(question.id)
  }
  return { answers: valid, invalidQuestionIds }
}

export function getQuestionnaireProgress(questions = [], answers = {}) {
  const { answers: validAnswers } = sanitiseExperienceAnswers(questions, answers)
  const total = questions.length
  const answered = Object.keys(validAnswers).length
  return { total, answered, remaining: total - answered, percentage: total ? Math.round((answered / total) * 100) : 0 }
}

export function getKevinHostWelcome(experience = {}) {
  const creator = experience.creatorName?.trim() || 'the creator'
  const respondent = experience.recipientName?.trim() || 'our guest'
  return `Well, well. ${respondent}, welcome to the case room. I’m Kevin: host, chief investigator, and the only bear here with a working theory. ${creator} has already submitted their answers. Your assignment is to submit yours. I will supervise, make observations, and try not to say “I told you so” before the evidence is in. Ready? Let’s investigate.`
}

export function getKevinSubmissionMessage(experience = {}) {
  const creator = experience.creatorName?.trim() || 'the other participant'
  const respondent = experience.recipientName?.trim() || 'you'
  return `And that, ${respondent}, is a completed investigation. Your answers are on the record and ready to be compared with ${creator}. You have done your part. I shall now review the evidence with the seriousness this extremely important matter deserves. Kevin signing off. Try not to miss me.`
}

export function getKevinQuestionIntro(question, questionIndex = 0) {
  const category = question?.category || 'custom'
  const base = question?.kevinIntro
    || `${DEFAULT_KEVIN_INTROS[category] || DEFAULT_KEVIN_INTROS.custom} Clue ${questionIndex + 1}: ${question?.prompt || 'A question without a prompt.'}`
  const aside = HOST_ASIDES[Math.abs(questionIndex) % HOST_ASIDES.length]
  return `${base} ${aside}`
}

export function getKevinResultCommentary(score) {
  if (score === null || score === undefined) return { tone: 'measured', line: 'The case is missing evidence. I refuse to invent a score just to satisfy the audience. We have standards in this production, and one of them is basic honesty.' }
  if (score >= 85) return { tone: 'celebrating', line: 'Well, well, WELL. Look at that evidence! A remarkable amount of common ground. I would like to thank the contestants, the answers, and the outstanding investigative work of your host. Mostly the host. I am available for interviews.' }
  if (score >= 70) return { tone: 'encouraging', line: 'Promising overlap. I had a theory, naturally. I always have a theory. But I am a professional, so the answers get the final word. My suspicious expression may remain.' }
  if (score >= 50) return { tone: 'balanced', line: 'Some answers are practically holding hands. Others appear to have taken separate trains. That is not a verdict; it is a conversation waiting to happen. I recommend snacks and honest communication. I recommend snacks for most things.' }
  return { tone: 'honest', line: 'The evidence shows different approaches. Nobody panic. I am putting away the dramatic music. Different answers are not a failure; they are useful information, and every person deserves respect. A good investigator reports what the evidence says, even when the plot refuses to be predictable.' }
}

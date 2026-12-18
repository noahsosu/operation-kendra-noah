const DEFAULT_KEVIN_INTROS = {
  communication: 'The microphones are on. Communication: the part where people say what they mean, or send a three-business-day-delayed “k”. I am listening.',
  values: 'Every contestant has a code. Some call it values; I call it the fine print. Let’s find out what actually matters to you.',
  personality: 'Time for the personality round. There are no wrong answers, although I reserve the right to raise one eyebrow.',
  lifestyle: 'The lifestyle round. This is where we discover whether your ideal Saturday is an adventure or refusing to leave the blanket. Both are respectable evidence.',
  interests: 'The interests round. Finally, a category where my expertise is beyond question. I have excellent taste. Ask me.',
  custom: 'A question from the creator. I was not consulted during production, but I am a professional and will recover.',
}

const HOST_ASIDES = [
  'I’m Kevin, your host. I have the floor and, technically, the clipboard.',
  'The audience is leaning forward. Or perhaps that is just me. Continue.',
  'I have entered your answer into the official record. The official record is a very nice notebook.',
  'Excellent. The case is developing. My dramatic pause was intentional.',
  'I am not judging. I am observing with an extremely expressive face.',
  'That is one clue secured. Please try not to make my job look easy.',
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
  const available = new Map(
    [...questionLibrary, ...customQuestions]
      .filter(isValidQuestion)
      .map((question) => [question.id, question]),
  )
  return [...new Set(selectedIds)].map((id) => available.get(id)).filter(Boolean)
}

export function sanitiseExperienceAnswers(questions = [], answers = {}) {
  const safeAnswers = answers && typeof answers === 'object' ? answers : {}
  const valid = {}
  const invalidQuestionIds = []
  for (const question of questions) {
    const answerId = safeAnswers[question.id]
    if (answerId === undefined || answerId === null || answerId === '') continue
    if (typeof answerId === 'string' && question.options.some((option) => option.id === answerId)) {
      valid[question.id] = answerId
    } else {
      invalidQuestionIds.push(question.id)
    }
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
  return `Welcome, ${respondent}. I’m Kevin, your host and chief investigator. You’re here to complete your side of the connection investigation for ${creator}. Their side is already on file, and I’ll be guiding you through the questions. Settle in; the case room is officially open.`
}

export function getKevinSubmissionMessage(experience = {}) {
  const creator = experience.creatorName?.trim() || 'the other participant'
  const respondent = experience.recipientName?.trim() || 'you'
  return `That’s it, ${respondent}. Your answers are officially on file, and you’ve completed your side of the connection check for ${creator}. I’ll pass the evidence to the case owner for comparison. You did your part; the next move is theirs. Kevin, your very invested host, is signing off for now.`
}

export function getKevinQuestionIntro(question, questionIndex = 0) {
  const base = question?.kevinIntro || DEFAULT_KEVIN_INTROS[question?.category || 'custom'] || DEFAULT_KEVIN_INTROS.custom
  const aside = HOST_ASIDES[Math.abs(questionIndex) % HOST_ASIDES.length]
  return `${base} ${aside}`
}

export function getKevinResultCommentary(score) {
  if (score === null || score === undefined) {
    return {
      tone: 'measured',
      line: 'The case is missing evidence. I refuse to invent a score just to satisfy the audience. We have standards in this production, and one of them is basic honesty.',
    }
  }
  if (score >= 85) {
    return {
      tone: 'celebrating',
      line: 'Well, look at that! A strong collection of shared answers. I would like to thank the evidence, the contestants and, naturally, the excellent hosting. Please hold your applause until the credits.',
    }
  }
  if (score >= 70) {
    return {
      tone: 'encouraging',
      line: 'There is promising overlap here. I had a theory, obviously. I always have a theory. But the answers get the final word, not my suspiciously confident moustache.',
    }
  }
  if (score >= 50) {
    return {
      tone: 'balanced',
      line: 'Some answers line up; others have taken separate exits. That is useful conversation material, not a verdict. Different answers can make for an interesting conversation, and I am an excellent host of those.',
    }
  }
  return {
    tone: 'honest',
    line: 'The answers show different approaches. No dramatic elimination music, please. This is information, not a disaster, and nobody owes anyone a particular outcome. A good host knows when to respect the result.',
  }
}

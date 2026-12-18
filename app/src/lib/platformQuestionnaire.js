const DEFAULT_KEVIN_INTROS = {
  communication: 'A conversation is a two-person operation. I am told listening is important. I remain unconvinced, but proceed.',
  values: 'Time to inspect the principles behind the person. I have reviewed the available evidence. It is remarkably well organised.',
  personality: 'Personality evidence incoming. I should disclose that I am a detective with a flair for dramatic conclusions.',
  lifestyle: 'Daily habits: the small clues that reveal how a person actually lives. The evidence is rarely as simple as it first appears.',
  interests: 'Interests and humour. A critical category. I am an expert in both, according to me.',
  custom: 'A creator-written question. I was not consulted during drafting, which is frankly a governance failure.',
}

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
  return [...new Set(selectedIds)]
    .map((id) => available.get(id))
    .filter(Boolean)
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
  return {
    total,
    answered,
    remaining: total - answered,
    percentage: total ? Math.round((answered / total) * 100) : 0,
  }
}

export function getKevinQuestionIntro(question, questionIndex = 0) {
  if (question?.kevinIntro) return question.kevinIntro
  const category = question?.category || 'custom'
  return `${DEFAULT_KEVIN_INTROS[category] || DEFAULT_KEVIN_INTROS.custom} Clue ${questionIndex + 1}: ${question?.prompt || 'A question without a prompt.'}`
}

export function getKevinResultCommentary(score) {
  if (score === null || score === undefined) {
    return {
      tone: 'measured',
      line: 'There is not enough evidence for a fair comparison. I refuse to invent a score. Especially when the evidence is incomplete.',
    }
  }
  if (score >= 85) {
    return {
      tone: 'celebrating',
      line: 'That is a strong collection of shared answers. I would like the record to show that I expected this. I may be dramatic, but the comparison itself follows the answers.',
    }
  }
  if (score >= 70) {
    return {
      tone: 'encouraging',
      line: 'There is promising overlap here. I may have a preferred theory, but I cannot manufacture agreement where the answers do not show it.',
    }
  }
  if (score >= 50) {
    return {
      tone: 'balanced',
      line: 'Some answers line up and others do not. That is useful conversation material, not a verdict. The evidence gets to speak for itself.',
    }
  }
  return {
    tone: 'honest',
    line: 'The answers show different approaches. That is not a disaster, and it is not a reason to pressure anyone. A good investigator should respect an honest result.',
  }
}

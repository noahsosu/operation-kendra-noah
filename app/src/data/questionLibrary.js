import { QUESTIONS as ORIGINAL_QUESTIONS } from './questions'

// The shared library is intentionally separate from the original 12-question
// standalone demonstration experience. Customer-created questions are stored per owner
// and must never be appended to this global catalogue automatically.
export const ADDITIONAL_QUESTIONS = [
  {
    id: 'q13', category: 'communication',
    prompt: 'When you disagree with someone close to you, what helps most?',
    measures: 'Conflict repair and listening preferences.',
    options: [
      { id: 'q13-a', text: 'Talking it through immediately' },
      { id: 'q13-b', text: 'Taking a little time to cool down first' },
      { id: 'q13-c', text: 'Writing down what I mean before discussing it' },
      { id: 'q13-d', text: 'A calm conversation with no interruptions' },
    ],
  },
  {
    id: 'q14', category: 'communication',
    prompt: 'How do you prefer someone to bring up a difficult topic?',
    measures: 'Openness and communication comfort.',
    options: [
      { id: 'q14-a', text: 'Be direct and get to the point' },
      { id: 'q14-b', text: 'Start gently and give me context' },
      { id: 'q14-c', text: 'Ask if it is a good time to talk' },
      { id: 'q14-d', text: 'Give me a little notice so I can prepare' },
    ],
  },
  {
    id: 'q15', category: 'communication',
    prompt: 'What makes you feel heard in a conversation?',
    measures: 'Listening and emotional communication needs.',
    options: [
      { id: 'q15-a', text: 'Someone listens without interrupting' },
      { id: 'q15-b', text: 'They ask thoughtful follow-up questions' },
      { id: 'q15-c', text: 'They remember details I shared' },
      { id: 'q15-d', text: 'They acknowledge how I feel, even if they disagree' },
    ],
  },
  {
    id: 'q16', category: 'values',
    prompt: 'Which quality matters most when building trust?',
    measures: 'Foundational expectations around trust.',
    options: [
      { id: 'q16-a', text: 'Consistency between words and actions' },
      { id: 'q16-b', text: 'Honesty, even about uncomfortable things' },
      { id: 'q16-c', text: 'Respecting privacy and boundaries' },
      { id: 'q16-d', text: 'Taking responsibility after mistakes' },
    ],
  },
  {
    id: 'q17', category: 'values',
    prompt: 'How important is having similar long-term goals?',
    measures: 'Future expectations and life direction.',
    options: [
      { id: 'q17-a', text: 'Very important; we should want similar things' },
      { id: 'q17-b', text: 'Important, but our paths can look different' },
      { id: 'q17-c', text: 'Not essential if we support each other' },
      { id: 'q17-d', text: 'I prefer to focus on the present for now' },
    ],
  },
  {
    id: 'q18', category: 'values',
    prompt: 'What does a healthy personal boundary look like to you?',
    measures: 'Autonomy, respect and boundaries.',
    options: [
      { id: 'q18-a', text: 'Being able to say no without guilt' },
      { id: 'q18-b', text: 'Having private time and personal space' },
      { id: 'q18-c', text: 'Being honest about what I am comfortable with' },
      { id: 'q18-d', text: 'Agreeing on boundaries together and revisiting them' },
    ],
  },
  {
    id: 'q19', category: 'values',
    prompt: 'When making an important decision, what guides you most?',
    measures: 'Decision-making priorities.',
    options: [
      { id: 'q19-a', text: 'Careful facts and practical thinking' },
      { id: 'q19-b', text: 'My values and principles' },
      { id: 'q19-c', text: 'Advice from people I trust' },
      { id: 'q19-d', text: 'My intuition and how it feels' },
    ],
  },
  {
    id: 'q20', category: 'personality',
    prompt: 'When you have had a difficult day, what usually helps you reset?',
    measures: 'Stress responses and self-regulation.',
    options: [
      { id: 'q20-a', text: 'Quiet time by myself' },
      { id: 'q20-b', text: 'Talking to someone I trust' },
      { id: 'q20-c', text: 'Doing something active or creative' },
      { id: 'q20-d', text: 'A distraction, a laugh, or something entertaining' },
    ],
  },
  {
    id: 'q21', category: 'personality',
    prompt: 'How do you usually react to trying something completely new?',
    measures: 'Openness to novelty and uncertainty.',
    options: [
      { id: 'q21-a', text: 'I am usually the first to volunteer' },
      { id: 'q21-b', text: 'I am interested once I know what to expect' },
      { id: 'q21-c', text: 'I prefer to observe before joining in' },
      { id: 'q21-d', text: 'I usually stick with what I already enjoy' },
    ],
  },
  {
    id: 'q22', category: 'personality',
    prompt: 'Which description sounds most like your sense of ambition?',
    measures: 'Motivation and personal drive.',
    options: [
      { id: 'q22-a', text: 'I set big goals and pursue them steadily' },
      { id: 'q22-b', text: 'I work best when inspiration strikes' },
      { id: 'q22-c', text: 'I value balance more than constant achievement' },
      { id: 'q22-d', text: 'I am still figuring out what I want' },
    ],
  },
  {
    id: 'q23', category: 'personality',
    prompt: 'How do you prefer to spend time when you need to recharge?',
    measures: 'Personal energy and recovery preferences.',
    options: [
      { id: 'q23-a', text: 'Completely alone' },
      { id: 'q23-b', text: 'With one or two favourite people' },
      { id: 'q23-c', text: 'Around a lively group' },
      { id: 'q23-d', text: 'It depends on my mood and the week' },
    ],
  },
  {
    id: 'q24', category: 'lifestyle',
    prompt: 'How do you feel about planning things in advance?',
    measures: 'Planning style and spontaneity.',
    options: [
      { id: 'q24-a', text: 'I like a clear plan and schedule' },
      { id: 'q24-b', text: 'A rough plan with room to change' },
      { id: 'q24-c', text: 'I prefer spontaneous decisions' },
      { id: 'q24-d', text: 'I plan important things but improvise the rest' },
    ],
  },
  {
    id: 'q25', category: 'lifestyle',
    prompt: 'What would your ideal shared day off look like?',
    measures: 'Shared leisure and lifestyle preferences.',
    options: [
      { id: 'q25-a', text: 'Staying in, relaxing and talking' },
      { id: 'q25-b', text: 'Going out for food or an activity' },
      { id: 'q25-c', text: 'Exploring somewhere neither of us knows' },
      { id: 'q25-d', text: 'Handling a few tasks, then unwinding together' },
    ],
  },
  {
    id: 'q26', category: 'lifestyle',
    prompt: 'How do you prefer to approach money and spending?',
    measures: 'Everyday financial attitudes; not a financial assessment.',
    options: [
      { id: 'q26-a', text: 'Save carefully and plan purchases' },
      { id: 'q26-b', text: 'Spend on experiences that matter to me' },
      { id: 'q26-c', text: 'Keep a balance between saving and enjoying life' },
      { id: 'q26-d', text: 'I am still developing my approach' },
    ],
  },
  {
    id: 'q27', category: 'interests',
    prompt: 'Which kind of activity would you most enjoy learning together?',
    measures: 'Curiosity and shared interests.',
    options: [
      { id: 'q27-a', text: 'Cooking or trying new foods' },
      { id: 'q27-b', text: 'A sport, dance or outdoor activity' },
      { id: 'q27-c', text: 'Music, art, photography or making things' },
      { id: 'q27-d', text: 'A game, language or practical skill' },
    ],
  },
  {
    id: 'q28', category: 'interests',
    prompt: 'What kind of conversation can keep you interested for hours?',
    measures: 'Intellectual and conversational interests.',
    options: [
      { id: 'q28-a', text: 'Ideas, science, technology or how things work' },
      { id: 'q28-b', text: 'People, stories and personal experiences' },
      { id: 'q28-c', text: 'Plans, ambitions and possibilities' },
      { id: 'q28-d', text: 'Pop culture, entertainment and funny observations' },
    ],
  },
  {
    id: 'q29', category: 'interests',
    prompt: 'If you could plan a small adventure, what would you choose?',
    measures: 'Adventure preferences and shared recreation.',
    options: [
      { id: 'q29-a', text: 'A beach, nature or scenic escape' },
      { id: 'q29-b', text: 'A new city, market or cultural place' },
      { id: 'q29-c', text: 'A concert, event or lively gathering' },
      { id: 'q29-d', text: 'A cosy stay-in with a new film or game' },
    ],
  },
  {
    id: 'q30', category: 'interests',
    prompt: 'Which little thing would make an ordinary day better?',
    measures: 'Everyday sources of joy and appreciation.',
    options: [
      { id: 'q30-a', text: 'A thoughtful message or check-in' },
      { id: 'q30-b', text: 'A shared joke that becomes an inside joke' },
      { id: 'q30-c', text: 'An unexpected treat or small surprise' },
      { id: 'q30-d', text: 'Someone making time to be present with me' },
    ],
  },
]

export const QUESTION_LIBRARY = [...ORIGINAL_QUESTIONS, ...ADDITIONAL_QUESTIONS]

export const QUESTION_LIBRARY_CATEGORIES = [
  { id: 'communication', label: 'Communication', description: 'How you talk, listen and work through things.' },
  { id: 'values', label: 'Values & expectations', description: 'What matters to you and what you expect.' },
  { id: 'personality', label: 'Personality', description: 'Temperament, energy and how you approach life.' },
  { id: 'lifestyle', label: 'Lifestyle', description: 'Daily habits, plans and shared routines.' },
  { id: 'interests', label: 'Interests & humour', description: 'Things you enjoy, curiosity and having fun.' },
]

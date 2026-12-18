// The 12 demonstration compatibility questions for Connection Theory Demo 1.
// Data only — no scoring logic here (that's M5, lib/scoring.js).
//
// Every question/option id is stable (q1..q12, q1-a..q1-d, etc.) so answer
// sets (see demoParticipantAnswers.js) can reference them safely regardless of display
// order or wording tweaks later.

export const CATEGORIES = {
  communication: { label: 'Communication', weight: 0.25 },
  values: { label: 'Values & Expectations', weight: 0.25 },
  personality: { label: 'Personality', weight: 0.2 },
  lifestyle: { label: 'Lifestyle', weight: 0.15 },
  interests: { label: 'Interests & Humour', weight: 0.15 },
}

export const QUESTIONS = [
  {
    id: 'q1',
    category: 'communication',
    prompt: "When something's bothering you, what's your first move?",
    measures:
      'How directly someone processes and expresses difficult feelings.',
    kevinIntro:
      "Rule one of detective work — people leak information under pressure. Let's see how you leak it.",
    options: [
      { id: 'q1-a', text: 'Say it straight away, before it builds up' },
      { id: 'q1-b', text: 'Think it over, then bring it up' },
      { id: 'q1-c', text: 'Give subtle hints and see if they pick up on them' },
      { id: 'q1-d', text: 'Vent to a friend first to sort my thoughts' },
    ],
  },
  {
    id: 'q2',
    category: 'communication',
    prompt: "A friend keeps cancelling plans last-minute. What's your move?",
    measures: 'Assertiveness and emotional honesty when feeling let down.',
    kevinIntro:
      'The Case of the Vanishing Friend. Confrontation, denial, or a joke with a side of resentment — which detective are you?',
    options: [
      { id: 'q2-a', text: "Ask directly if something's going on" },
      { id: 'q2-b', text: "Let it slide, everyone gets busy" },
      { id: 'q2-c', text: 'Joke about it, half-joking half real complaint' },
      { id: 'q2-d', text: 'Say nothing, but it quietly bugs me' },
    ],
  },
  {
    id: 'q3',
    category: 'communication',
    prompt: "What's your texting personality?",
    measures:
      "Everyday communication rhythm — how two people's default mode of staying in touch lines up.",
    kevinIntro: 'Exhibit A in every case file: the read receipt. Let\'s get yours on record.',
    options: [
      { id: 'q3-a', text: 'Lightning-fast, short and snappy' },
      { id: 'q3-b', text: 'Thoughtful replies when I have a minute' },
      { id: 'q3-c', text: 'Essay or nothing, no in-between' },
      { id: 'q3-d', text: 'Voice notes forever, typing is for cowards' },
    ],
  },
  {
    id: 'q4',
    category: 'values',
    prompt: 'What do you value most in the people you keep close?',
    measures: 'Core relational priorities.',
    kevinIntro: "Every good detective has a code. So — what's yours?",
    options: [
      { id: 'q4-a', text: 'Honesty, even when it stings' },
      { id: 'q4-b', text: 'Loyalty, showing up no matter what' },
      { id: 'q4-c', text: "Humour, life's too short for serious" },
      { id: 'q4-d', text: 'Personal growth, people who keep learning and improving' },
    ],
  },
  {
    id: 'q5',
    category: 'values',
    prompt: 'How do you define a good life, roughly?',
    measures: 'Bigger-picture life priorities.',
    kevinIntro: 'Forget the horoscope. THIS is the real personality test.',
    options: [
      { id: 'q5-a', text: 'Stability and peace of mind' },
      { id: 'q5-b', text: 'Adventure and new experiences' },
      { id: 'q5-c', text: 'A few deep connections' },
      { id: 'q5-d', text: "Achieving things I'm proud of" },
    ],
  },
  {
    id: 'q6',
    category: 'values',
    prompt: "When someone's trying to show you they care, what actually lands?",
    measures:
      'How someone prefers friends to show appreciation and support.',
    kevinIntro:
      'One participant answered this one in about four seconds flat. Apparently, they have strong opinions about how people show they care.',
    options: [
      { id: 'q6-a', text: 'Thoughtful words' },
      { id: 'q6-b', text: 'Showing up / doing something helpful' },
      { id: 'q6-c', text: 'Just quality time together' },
      { id: 'q6-d', text: 'A small, unexpected gesture' },
    ],
  },
  {
    id: 'q7',
    category: 'personality',
    prompt: 'At a party full of strangers, you are most likely...',
    measures: 'Social energy / introversion-extroversion tendencies.',
    kevinIntro: 'Social situations: the ultimate stress test. No notes, just vibes. Pick one.',
    options: [
      { id: 'q7-a', text: 'Working the room, meeting everyone' },
      { id: 'q7-b', text: 'Finding your one person and talking all night' },
      { id: 'q7-c', text: 'On the edges, happy to watch' },
      { id: 'q7-d', text: 'Looking for the exit within the hour' },
    ],
  },
  {
    id: 'q8',
    category: 'personality',
    prompt: 'Something unexpected throws your whole day off plan. Gut reaction?',
    measures: 'Temperament under unpredictability.',
    kevinIntro: 'Every detective loves a good plot twist. Let\'s see if you do too.',
    options: [
      { id: 'q8-a', text: 'Roll with it, adapt on the fly' },
      { id: 'q8-b', text: 'Mild internal panic, then adapt' },
      { id: 'q8-c', text: 'Try to salvage the original plan anyway' },
      { id: 'q8-d', text: 'Step back and rethink everything before deciding what to do' },
    ],
  },
  {
    id: 'q9',
    category: 'lifestyle',
    prompt: 'Pick your ideal Saturday:',
    measures: 'How someone likes to spend downtime.',
    kevinIntro: 'Saturdays reveal more than any job interview ever could. Choose wisely.',
    options: [
      { id: 'q9-a', text: 'Slow morning, pyjamas, zero plans' },
      { id: 'q9-b', text: 'Packed with errands, ticking things off' },
      { id: 'q9-c', text: 'Out with friends all day' },
      { id: 'q9-d', text: 'One big adventure somewhere new' },
    ],
  },
  {
    id: 'q10',
    category: 'lifestyle',
    prompt: 'Are you more of a...',
    measures: 'Daily energy patterns — practical day-to-day fit.',
    kevinIntro: "Even detectives need sleep. Eventually. What's your clock look like?",
    options: [
      { id: 'q10-a', text: 'Early riser, mornings are sacred' },
      { id: 'q10-b', text: 'Night owl, I come alive after dark' },
      { id: 'q10-c', text: 'Whatever the day demands, no fixed schedule' },
      { id: 'q10-d', text: 'Early riser in theory, night owl in practice' },
    ],
  },
  {
    id: 'q11',
    category: 'interests',
    prompt: 'What kind of humour actually makes you laugh, not just smile politely?',
    measures: 'Comedic sensibility — a genuinely telling compatibility signal.',
    kevinIntro:
      "A bear in a trench coat with a magnifying glass has OPINIONS about comedy. Your turn. The other participant's answer is already on file and, frankly, surprising.",
    options: [
      { id: 'q11-a', text: 'Dry, sarcastic, deadpan' },
      { id: 'q11-b', text: 'Big, silly, over-the-top' },
      { id: 'q11-c', text: 'Clever wordplay and puns' },
      { id: 'q11-d', text: 'Unexpected, absurd and slightly unconventional humour' },
    ],
  },
  {
    id: 'q12',
    category: 'interests',
    prompt: 'A free afternoon, zero obligations. You\'d probably be...',
    measures: 'Genuine interests and how someone likes to spend unstructured time.',
    kevinIntro:
      'Last clue of the day. What does freedom actually look like for you? Case adjourned, pending your approval.',
    options: [
      { id: 'q12-a', text: 'Deep in a show, book, or game' },
      { id: 'q12-b', text: 'Out exploring somewhere new' },
      { id: 'q12-c', text: 'Making something, cooking, art, building' },
      { id: 'q12-d', text: 'With people, doing basically anything together' },
    ],
  },
]

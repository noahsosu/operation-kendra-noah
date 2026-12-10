// Exact asset paths and casing, copied verbatim from ASSET_MANIFEST.md.
// Do not alter casing, spacing, or folder names here — Linux is
// case-sensitive and these must match the files under app/public exactly.

export const DEFAULT_EXPRESSION = 'standard'

// Close-up bust shots — Kevin's reactions/commentary.
export const KEVIN_EXPRESSIONS = {
  standard: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Standard.webp',
    alt: 'Kevin the detective bear, standard expression',
  },
  neutral: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Neutral.webp',
    alt: 'Kevin the detective bear, neutral expression',
  },
  smirking: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Smirking.webp',
    alt: 'Kevin the detective bear, smirking',
  },
  shocked: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Shocked.webp',
    alt: 'Kevin the detective bear, shocked',
  },
  suspicious: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Suspicious.webp',
    alt: 'Kevin the detective bear, suspicious',
  },
  laughing: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Laughing.webp',
    alt: 'Kevin the detective bear, laughing',
  },
  embarrassed: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Embarrassed.webp',
    alt: 'Kevin the detective bear, embarrassed',
  },
  celebrating: {
    src: '/assets/kevin/Kevin/Expression/Kevin_Celebrating.webp',
    alt: 'Kevin the detective bear, celebrating',
  },
  // 'thinking' intentionally omitted: Kevin_Thinking.png has a checkerboard
  // pattern baked into its pixels instead of real transparency and needs a
  // proper background-removal pass first. Re-add once that's fixed —
  // do not point this at the original file in the meantime.
}

// Full-body poses — Kevin moving around / acting within a scene.
export const KEVIN_ACTIONS = {
  idle: {
    src: '/assets/kevin/Kevin/Animations/Kevin_idle.png',
    alt: 'Kevin the detective bear, standing idle',
  },
  investigating: {
    // Exact filename has a literal space after the underscore. Do not "fix" it.
    src: '/assets/kevin/Kevin/Animations/Kevin_ investigating.png',
    alt: 'Kevin the detective bear, investigating',
  },
  walking: {
    src: '/assets/kevin/Kevin/Animations/Kevin_walk.png',
    alt: 'Kevin the detective bear, walking',
  },
  celebrating: {
    src: '/assets/kevin/Kevin/Animations/Kevin_celebrating.png',
    alt: 'Kevin the detective bear, celebrating',
  },
}

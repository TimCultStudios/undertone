// What each feeling sounds like, as eight numbers. This is the one home for them: the word reader, the
// on-device language model and the tests all use this table.
//   light  dark..bright     energy  still..surging    warmth  glassy..wooden    space  close..vast
//   tension  settled..aching  full  bare..lush          pulse  floating..driving  grit  pure..worn
export const AXES = ['light', 'energy', 'warmth', 'space', 'tension', 'full', 'pulse', 'grit'];
const f = (...v) => Object.fromEntries(AXES.map((a, i) => [a, v[i] / 100]));

export const START = f(46, 30, 66, 52, 34, 40, 24, 18);

export const FEELINGS = {
  grief: f(12, 14, 52, 66, 62, 26, 4, 22), longing: f(30, 26, 62, 68, 66, 40, 14, 20), melancholy: f(26, 24, 58, 52, 44, 34, 20, 26),
  loneliness: f(18, 12, 34, 82, 46, 12, 3, 18), heartbreak: f(16, 32, 60, 56, 76, 44, 14, 28), regret: f(20, 18, 50, 50, 58, 26, 8, 30),
  nostalgia: f(52, 28, 82, 46, 38, 44, 26, 58), tenderness: f(58, 14, 88, 26, 20, 26, 8, 14), love: f(68, 32, 90, 44, 22, 56, 26, 12),
  gratitude: f(74, 28, 84, 54, 12, 50, 22, 10), comfort: f(62, 16, 92, 24, 10, 36, 14, 24), calm: f(58, 10, 70, 60, 8, 24, 4, 8),
  serenity: f(66, 8, 56, 84, 6, 28, 2, 4), relief: f(74, 24, 72, 66, 12, 42, 18, 8), hope: f(78, 42, 68, 66, 24, 52, 34, 8),
  joy: f(92, 70, 74, 48, 10, 70, 72, 12), playfulness: f(86, 62, 66, 28, 16, 42, 66, 16), wonder: f(76, 30, 38, 92, 26, 52, 12, 4),
  awe: f(56, 48, 44, 100, 42, 78, 14, 8), triumph: f(88, 88, 66, 82, 18, 94, 74, 18), courage: f(66, 74, 64, 66, 36, 74, 66, 24),
  freedom: f(84, 68, 58, 90, 12, 62, 62, 10), excitement: f(82, 88, 56, 50, 32, 74, 88, 22), desire: f(36, 46, 80, 34, 54, 46, 48, 32),
  mystery: f(24, 24, 32, 76, 58, 32, 18, 20), unease: f(16, 32, 20, 62, 86, 30, 22, 38), dread: f(5, 40, 22, 78, 94, 50, 24, 52),
  anger: f(10, 92, 40, 40, 90, 84, 84, 88), restlessness: f(38, 70, 44, 40, 68, 48, 74, 34), chaos: f(26, 98, 32, 60, 96, 96, 82, 84),
  numbness: f(20, 5, 14, 70, 34, 10, 2, 32), exhaustion: f(22, 6, 56, 46, 36, 18, 4, 40), mischief: f(46, 58, 54, 26, 50, 34, 66, 36),
  confidence: f(62, 66, 62, 38, 22, 60, 78, 34), dreaminess: f(60, 14, 58, 88, 20, 46, 6, 14), innocence: f(80, 22, 66, 46, 8, 18, 12, 8),
};

// What the on-device language model is asked when words alone are not enough.
const TEMPERATURE = { 'ice cold': 6, cool: 28, 'neither': null, warm: 76, 'hot and close': 94 };
const SIZE = { 'inside your chest': 8, 'a small room': 26, 'a large hall': 62, 'open sky': 92 };
const MOVEMENT = { still: 3, drifting: 16, swaying: 34, walking: 50, dancing: 74, running: 90 };
export const ASKS = [
  { name: 'feeling', about: 'The strongest emotion in what they said', options: Object.keys(FEELINGS) },
  { name: 'underneath', about: 'A second, quieter emotion beneath the first', options: Object.keys(FEELINGS) },
  { name: 'temperature', about: 'How warm the scene feels', options: Object.keys(TEMPERATURE) },
  { name: 'size', about: 'How large the space around it feels', options: Object.keys(SIZE) },
  { name: 'movement', about: 'How much it moves', options: Object.keys(MOVEMENT) },
];
export const RULES = `A musician describes a picture, a memory or a feeling. Answer with what it feels like to be inside it, never what the words literally are.
"hospital corridor at 3am": feeling unease, underneath loneliness, ice cold, a large hall, still.
"nan's kitchen on Christmas morning": feeling nostalgia, underneath joy, warm, a small room, swaying.
"driving out of town and never coming back": feeling freedom, underneath regret, neither, open sky, running.
"the last night of summer": feeling nostalgia, underneath longing, warm, open sky, drifting.`;

export function fromReading(r) {
  const a = FEELINGS[r.feeling], b = FEELINGS[r.underneath] || a;
  if (!a) return null;
  const out = {};
  for (const k of AXES) out[k] = a[k] * 0.68 + b[k] * 0.32;
  const t = TEMPERATURE[r.temperature], s = SIZE[r.size], m = MOVEMENT[r.movement];
  if (t != null) out.warmth = out.warmth * 0.45 + t / 100 * 0.55;
  if (s != null) out.space = out.space * 0.45 + s / 100 * 0.55;
  if (m != null) { out.pulse = out.pulse * 0.5 + m / 100 * 0.5; out.energy = out.energy * 0.7 + m / 100 * 0.3; }
  return out;
}

export function nearestFeeling(v) {
  let best = null, d = Infinity;
  for (const [name, f0] of Object.entries(FEELINGS)) { let s = 0; for (const a of AXES) s += (f0[a] - v[a]) ** 2; if (s < d) { d = s; best = name; } }
  return best;
}

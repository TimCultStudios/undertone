// When a sound lands, in the words people use for it: "4 by 4", "every second beat", "135 BPM".
// Each phrase is swapped for one made-up word, so the rest of the sentence can be read as usual.
const N = { two: '2', four: '4', eight: '8', sixteen: '16' }, num = (t) => t.replace(/\b(?:two|four|eight|sixteen)\b(?= ?(?:x|×|by|times|per|to|and|&|$))|(?<=(?:x|×|by|times|and|&) )(?:two|four|eight|sixteen)\b/g, (m) => N[m]);
export const STEP_WORDS = { stepsone: 'on every beat', stepstwo: 'on every second beat', stepshalf: 'twice a beat', stepsquarter: 'four times a beat', stepsbar: 'once a bar', stepsoff: 'between the beats' };
export const STEPS = { stepsone: '1', stepstwo: '2', stepshalf: '0.5', stepsquarter: '0.25', stepsbar: '4', stepsoff: 'off' };
const said = Object.fromEntries(Object.entries(STEPS).map(([w, k]) => [k, STEP_WORDS[w]]));
export const stepsSaid = (k) => said[k] || '';
const by = (n) => new RegExp(`\\b(?:on |in |a )?${n} ?(?:x|×|by|times) ?${n}s?\\b`, 'g');
const PATTERNS = [
  [/\b(?:on |in |for )?(?:every|each) (?:single )?(?:second|2nd|other|alternate|2|two) beats?\b/g, 'stepstwo'], [/\bon (?:the |beats? )?(?:2|second|2nd) (?:and|&) (?:the )?(?:4|fourth|4th)(?: beats?)?\b/g, 'stepstwo'], [by(2), 'stepstwo'], [/\b(?:twice|2 times|two times) (?:a|per|every|each) bar\b/g, 'stepstwo'], [/\b2 (?:x|by)$/g, 'stepstwo'],
  [/\b(?:on |in |at )?(?:every |each |the )?half[ -]beats?\b/g, 'stepshalf'], [/\b(?:in |on )?(?:the )?(?:8ths?|eighths?)(?: notes?)?\b/g, 'stepshalf'], [/\b(?:twice|2 times|two times) (?:a|per|every|each) beat\b/g, 'stepshalf'], [by(8), 'stepshalf'],
  [/\b(?:in |on )?(?:the )?(?:16ths?|sixteenths?)(?: notes?)?\b/g, 'stepsquarter'], [by(16), 'stepsquarter'], [/\b(?:4|four) times (?:a|per|every|each) beat\b/g, 'stepsquarter'],
  [/\b(?:on |once )?(?:every|each|per|a) (?:single )?bar\b/g, 'stepsbar'], [/\b(?:on )?(?:every|each) (?:4|four)(?:th)? beats?\b/g, 'stepsbar'], [/\bon the (?:first|1st) beat\b/g, 'stepsbar'], [/\bon the 1\b/g, 'stepsbar'], [/\bonce\b(?= stepsbar)/g, ''],
  [/\bon (?:the |every )?off[ -]?beats?\b/g, 'stepsoff'], [/\bin ?between (?:the |every )?beats?\b/g, 'stepsoff'], [/\boff the beat\b/g, 'stepsoff'],
  [/\b(?:on |in |for )?(?:every|each) (?:single )?beat\b/g, 'stepsone'], [by(4), 'stepsone'], [/\b4 (?:x|by)$/g, 'stepsone'], [/\bon the beat\b/g, 'stepsone'],
  // "Change the bassline to 2" can only be about how often it lands.
  [/(?<=\b(?:bass|base) ?(?:lines?)?(?: back)? (?:to|into) (?:a )?)2(?: turns?| times| beats?| hits?)?$/g, 'stepstwo'], [/(?<=\b(?:bass|base) ?(?:lines?)?(?: back)? (?:to|into) (?:a )?)4(?: turns?| times| beats?| hits?)?$/g, 'stepsone'],
];
const BPM = /(?:\b(?:at|to|in|with|and|a|of|the|it|make it|tempo|temper|speed)[, ]+)*(?<![\w.])(\d{2,3}) ?(?:bpm|b\.? ?p\.? ?m\b\.?|btm|bpn|pbm|bbm|beats? (?:per|a|for) minute)(?: (?:tempo|speed))?/, TEMPO = /\b(?:tempo|temper|bpm|speed)(?: (?:of|to|at|is|up to|down to))?[ ,]+(\d{2,3})\b/;
export function timing(text) {
  let t = text.toLowerCase().replace(/[’‘]/g, "'"), bpm = null; const m = t.match(BPM) || t.match(TEMPO);
  if (m && +m[1] >= 40 && +m[1] <= 200) { bpm = +m[1]; t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`; }
  t = num(t.replace(/\b(?:two|four)(?= ?(?:turns?|beats?)?[.!?]?$)/g, (x) => N[x]).replace(/[.!?\s]+$/, '')); for (const [r, w] of PATTERNS) t = t.replace(r, ` ${w} `);
  return { t: t.replace(/\s+/g, ' ').replace(/^[\s,.]+|[\s,]+$/g, ''), bpm };
}

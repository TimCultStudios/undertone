// Turns words into something to sing: which syllable goes where, how long it lasts and on what note. Pure, so the same
// words over the same chords are always sung the same way. Nobody sees any of it; they only hear it.
import { chordAt } from './compose.js';
import { chordPcs, clamp, mod, nearestIn, rng, scaleOver } from './theory.js';

// Each kind of voice: whose speech it starts from, where it sits, and what is done to it. `size` is how big the singer is: under 1 is bigger.
const SHE = ['Karen', 'Samantha', 'Moira', 'Tessa'], HE = ['Daniel', 'Rishi', 'Reed'];
export const VOICES = {
  woman: { label: 'woman’s voice', from: SHE, at: 64 }, man: { label: 'man’s voice', from: HE, at: 53, male: true },
  deep: { label: 'deep voice', from: HE, at: 46, male: true, size: 0.86 }, high: { label: 'high voice', from: SHE, at: 70, size: 1.1 },
  child: { label: 'child’s voice', from: SHE, at: 69, size: 1.24 }, soft: { label: 'breathy voice', from: SHE, at: 62, breath: 0.5 },
  choir: { label: 'choir singing', from: SHE, at: 64, many: true }, robot: { label: 'robot voice', from: HE, at: 52, male: true, robot: true },
  whisper: { label: 'whisper', from: SHE, at: 60, whisper: true, free: true }, spoken: { label: 'speaking voice', from: SHE, at: 60, free: true }, rap: { label: 'rapping voice', from: HE, at: 52, male: true, free: true, grid: true },
  // Sung close to where each of them speaks, so as little as possible is done to the voice, and with the small unevenness of a person.
  natural: { label: 'natural woman’s voice', from: SHE, at: 60, natural: true }, naturalman: { label: 'natural man’s voice', from: HE, at: 49, male: true, natural: true }, naturalclose: { label: 'natural close-up voice', from: SHE, at: 57, natural: true, breath: 0.2 },
};
export const ACCENTS = { australian: [['Karen'], ['Lee']], british: [['Serena', 'Kate', 'Martha'], ['Daniel', 'Arthur']], american: [['Samantha', 'Allison'], ['Alex', 'Aaron', 'Reed']], irish: [['Moira'], []], indian: [['Veena'], ['Rishi']], 'south african': [['Tessa'], []], scottish: [['Fiona'], []] };
// "A man rapping" and "a woman rapping" are the same way of singing by two people.
export const voiceOf = (p) => { const v = VOICES[p.voice] || VOICES.woman, he = p.male; return he == null || he === !!v.male ? v : { ...v, male: he, from: he ? HE : SHE, at: v.at + (he ? -9 : 9) }; };

// How many beats of the tongue a word takes. English spelling only hints at it, so the common exceptions are written down.
const ODD = { every: 2, evening: 2, different: 2, heaven: 2, over: 2, fire: 1, hour: 1, our: 1, tired: 1, people: 2, little: 2, being: 2, doing: 2, going: 2, seeing: 2, create: 2, area: 3, idea: 3, ocean: 2, something: 2, someone: 2, sometimes: 2, somewhere: 2, everything: 3, everyone: 3, everybody: 4, business: 2, beautiful: 3, chocolate: 2, family: 2, memories: 3, lonely: 2, lovely: 2, baby: 2, maybe: 2, real: 1, feel: 1, cruel: 2, quiet: 2, poem: 2, lion: 2, dying: 2, flying: 2, crying: 2, trying: 2, lying: 2, science: 2, violet: 3, radio: 3, piano: 3, violence: 3, naked: 2, wicked: 2, sacred: 2, hundred: 2, rhythm: 2, the: 1, me: 1, we: 1, he: 1, she: 1, be: 1, eye: 1, eyes: 1, ok: 2, okay: 2, tv: 2, dj: 2, ahead: 2, forever: 3, whatever: 3, moment: 2, movement: 2, homesick: 2, careful: 2, lifetime: 2, hopeful: 2, useless: 2, lonesome: 2, safely: 2, surely: 2, likely: 2, namely: 2, oh: 1, ooh: 1, ahh: 1, hmm: 1, mmm: 1 };
export function syllables(word) {
  const w = word.toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, ''); if (!w) return 1; if (ODD[w]) return ODD[w]; const s = w.replace(/'(?:s|t|d|m|ll|ve|re)?$/, '') || w; if (ODD[s]) return ODD[s];
  let t = s.replace(/(?:[^laeiouy]|[aeiouy]l)es$/, (m) => (/(?:[sxz]|ch|sh|[cg])es$/.test(s) ? `${m.slice(0, -2)}is` : m.slice(0, -2))).replace(/([^td])ed$/, '$1').replace(/([^l]|[aeiouy]l)e$/, '$1').replace(/^y/, 'j').replace(/qu/g, 'q').replace(/([aeiou])y([aeiou])/g, '$1j$2');
  const n = (t.match(/[aeiouy]+/g) || []).length + (t.match(/i[ao](?!u)|[^aeiou]le$|sm$|eo$/g) || []).length - (t.match(/[tsc]i[ao]n|[tsc]ial|gion/g) || []).length; return Math.max(1, n + (/n't$/.test(w) && /[dsz]n't$/.test(w) ? 1 : 0));
}
export const tidyWords = (text) => String(text).replace(/[“”"]/g, '').replace(/[^\p{L}\p{N}'’,.;:!?\n\-\s/]/gu, '').replace(/[ \t]+/g, ' ').trim().slice(0, 400);
// Sung a line at a time. Her own commas and full stops end a line, and a long run is broken where it would need a breath.
export function linesOf(text) {
  const out = []; for (const raw of tidyWords(text).split(/[,.;:!?\n/]+/)) { const w = raw.trim().split(/[\s-]+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).map((x) => ({ w: x, n: syllables(x) })); if (w.length) out.push(w); }
  const size = (l) => l.reduce((a, x) => a + x.n, 0), cut = (l) => { const all = size(l); if (all <= 11 || l.length < 2) return [l]; let best = 1, off = 99, n = 0; for (let i = 1; i < l.length; i++) { n += l[i - 1].n; const d = Math.abs(n - all / 2) - (/^(?:and|but|so|when|under|over|with|in|on|to|for|like|that|because|until|while|if|where|i|you|we)$/i.test(l[i].w) ? 1.6 : 0); if (d < off) { off = d; best = i; } } return [...cut(l.slice(0, best)), ...cut(l.slice(best))]; };
  const long = out.flatMap(cut), join = []; for (const l of long) { const p = join.at(-1); if (p && size(p) + size(l) <= 5) { p.at(-1).stop = true; p.push(...l); } else join.push([...l]); } return join;
}
const SMALL = /^(?:a|an|the|to|of|in|on|at|and|or|but|i|you|we|he|she|it|me|my|your|our|is|am|are|was|be|for|with|from|by|as|so|if|that|this|i'm|it's|you're|do|don't|can|will)$/i;
const ARC = [(x) => 5 * Math.sin(x * Math.PI), (x) => 4 - 6 * x, (x) => -3 + 7 * x, (x) => 3 * Math.cos(x * 5), (x) => (x < 0.5 ? 6 * x : 5 - 4 * x), (x) => 2 - 5 * Math.sin(x * Math.PI)];

// A line's rhythm: every syllable on the half beat or the beat, the ones that matter held longer, and the last one let ring.
function pace(line, B, unit, start, free) {
  const syl = line.flatMap((w, wi) => Array.from({ length: w.n }, (_, k) => ({ w: wi, k, last: k === w.n - 1, weight: (SMALL.test(w.w) ? 0 : 1) + (w.stop && k === w.n - 1 ? 2 : 0) }))), n = syl.length, tail = free ? unit : Math.max(unit, 1), bars = Math.max(1, Math.ceil((start + (n - 1) * unit + tail + 0.5) / B - 1e-6));
  const room = bars * B - start - 0.5, d = syl.map(() => unit); d[n - 1] = tail; let spare = room - (n - 1) * unit - tail; const ring = Math.min(spare, free ? 0 : 2); d[n - 1] += ring; spare -= ring;
  for (const turn of [2, 1, 1]) for (let i = 0; i < n - 1 && spare >= unit; i++) if (syl[i].weight >= turn && (syl[i].last || syl[i].k === 0) && d[i] < unit * 3) { d[i] += unit; spare -= unit; }
  let t = start; return { bars, notes: syl.map((s, i) => { const o = { w: s.w, k: s.k, t, d: d[i], big: s.weight > 0 }; t += d[i]; return o; }) };
}

const held = new WeakMap();
export function scoreOf(plan, p) { let m = held.get(plan); if (!m) held.set(plan, m = new Map()); if (!m.has(p.id)) m.set(p.id, write(plan, p)); return m.get(p.id); }
function write(plan, p) {
  const V = voiceOf(p), B = plan.beats, spb = 60 / plan.bpm, lines = linesOf(p.lyric), r = rng(p.seed + 5), free = !!V.free && !V.grid;
  let unit = V.grid ? (0.25 * spb > 0.17 ? 0.25 : 0.5) : 0.5 * spb >= 0.235 ? 0.5 : 1; unit = clamp(unit * (p.pace >= 1 ? 0.5 : p.pace <= -1 ? 2 : 1), 0.25, 2);
  const centre = V.at + Math.round(clamp(p.high || 0, -1, 1) * 7), set = lines.map((l, i) => pace(l, B, unit, V.grid || free ? 0 : [0.5, 1, 0.5, 0][(i + Math.floor(r() * 2)) % 4] * (unit > 1 ? 2 : 1), free));
  // Each line begins on a bar, and a short verse goes round again until the chords do, so the words always meet the same harmony.
  let once = set.reduce((a, l) => a + l.bars, 0), bars = once, rounds = 1; while (bars * 2 <= plan.bars) { bars *= 2; rounds *= 2; } while (bars % plan.bars && bars < 32) bars++; if (bars === 1) bars = 2;
  const arcs = [Math.floor(r() * ARC.length), 0]; arcs[1] = (arcs[0] + 1 + Math.floor(r() * (ARC.length - 1))) % ARC.length;
  const notes = [], words = lines.flat(); let bar = 0, was = null;
  for (let k = 0; k < rounds; k++) { let first = 0; lines.forEach((l, i) => {
    const L = set[i], arc = ARC[arcs[i % 4 === 2 ? 1 : 0]], lift = i % 4 === 2 ? 2 : 0, N = L.notes.length, end = i === lines.length - 1 && k === rounds - 1;
    L.notes.forEach((s, j) => {
      const beat = bar * B + s.t, c = chordAt(plan, Math.floor(beat / B) + (p.into || 0)).chord, tones = chordPcs(c), x = N > 1 ? j / (N - 1) : 0.5, firm = s.d > unit || s.t % 1 === 0 && s.big || j === N - 1;
      let want = centre + lift + arc(x) * 1.05 + (k % 2 && x > 0.6 ? 2 : 0); if (was != null && Math.abs(want - was) > 5) want = was + Math.sign(want - was) * 5;
      const home = tones.filter((t) => [0, 3, 4, 7].includes(mod(t - c.root, 12))), m = end && j === N - 1 ? nearestIn(home.slice(0, 2), want) : nearestIn(firm ? home : scaleOver(plan.key, plan.mode, c), want);
      notes.push({ w: first + s.w, k: s.k, t: +beat.toFixed(3), d: s.d, m, h: nearestIn(tones, m - 4) === m ? nearestIn(tones, m - 7) : nearestIn(tones, m - 4), v: s.big ? 1 : 0.84, last: j === N - 1, first: j === 0 }); was = m;
    }); bar += L.bars; first += l.length;
  }); was = null; }
  const accents = ACCENTS[p.accent] || [[], []], stops = V.free, job = { text: lines.map((l) => l.map((w) => w.w + (stops && w.stop ? ',' : '')).join(' ')).join(stops ? ', ' : ' '), rate: stops ? 0.46 : 0.3, words: words.map((w) => [w.w, w.n]), from: [...accents[V.male ? 1 : 0], ...accents[V.male ? 0 : 1], ...V.from], male: !!V.male, voice: p.voice || 'woman', breath: clamp((V.breath || 0) + (p.airy ? 0.45 : 0)), spb: +spb.toFixed(6), beats: bars * B, seed: p.seed, notes, ...(V.natural ? { natural: true, best: p.accent ? 'accent' : 'any' } : {}) };
  return { key: JSON.stringify(job), bars, once, notes };
}
// A new song sheet starts from its first word, so the bars are counted again from there.
export const lyrics = (s) => s.parts.filter((p) => p.kind === 'vocal').map((p) => `${p.id}|${p.lyric}`);
export const enters = (old, now) => { const was = new Set(old ? lyrics(old) : []); return lyrics(now).some((l) => !was.has(l)); };

// Writes one bar of one part at a time. Seeded, so a bar can be rewritten halfway through and only what changed will change.
import { DRUM_PATTERNS, FILLS, held, natureOf, solo } from './arrange.js';
import { scoreOf } from './vocal.js';
import { BASSLINES, HOOKS } from './genres.js';
import { BEATS, COMPS, STYLES } from './styles.js';
import { chordPcs, clamp, lerp, mod, nearestIn, rng, scaleOver, voice } from './theory.js';

export function chordAt(plan, bar) { let b = mod(bar, plan.bars), i = 0; while (b >= plan.chords[i].bars) { b -= plan.chords[i].bars; i = (i + 1) % plan.chords.length; } return { chord: plan.chords[i], i, into: b, start: b === 0 }; }
const cache = new Map();
export function voicings(plan, centre = 60, count = 4) {
  const key = `${plan.chords.map((c) => c.root + c.q)}|${centre}|${count}`; if (cache.has(key)) return cache.get(key);
  const out = []; let prev = null;
  // Twice round, so the last chord leads smoothly back to the first.
  for (let k = 0; k < 2; k++) plan.chords.forEach((c, i) => { prev = voice(c, prev, { centre, count, top: centre + 15 }); out[i] = prev; });
  if (cache.size > 200) cache.clear(); cache.set(key, out); return out;
}
// The long breath: everything leans in and lets go over sixteen bars, so it never feels looped.
export function tide(plan, bar) { return clamp(0.5 - 0.5 * Math.cos((mod(bar, 16) / 16) * Math.PI * 2) * (0.4 + plan.feel.energy * 0.3) + plan.lift * 0.4); }

export function composeBar(plan, bar) { return plan.parts.flatMap((p) => p.on > 0.001 ? writePart(plan, p, bar) : []); }

// `song` is the bar the chords are counted by. A part on a timeline has its own count as well, which the rest of it goes by.
export function writePart(plan, p, song) {
  const own = song + (p.lag || 0), whole = Math.round(own), B = plan.beats; if (Math.abs(own - whole) < 1e-6) return inBar(plan, p, song, whole); if (p.kind === 'air') return [];
  // A block slid by a beat or two: its own bars lie across the bars of the song, so each bar of the song holds the end of one and the start of the next.
  const k = Math.floor(own), into = (own - k) * B;
  if (p.kind === 'vocal') return [[k, -into], [k + 1, B - into]].flatMap(([n, by]) => inBar(plan, p, song, n).map((e) => ({ ...e, t: Math.max(0, by), from: e.from - Math.min(0, by), d: by < 0 ? B + by : B - by })));
  // A sound that only turns with the chords still turns with them.
  if (tied(plan, p)) return inBar(plan, p, song, k);
  const turns = p.kind === 'inst' && !p.melody && plan.chords.length > 1 && chordAt(plan, song + 1).start;
  return [[k, -into], [k + 1, B - into]].flatMap(([n, by]) => inBar(plan, p, song, n).map((e) => ({ ...e, t: e.t + by }))).filter((e) => e.t >= -0.03 && e.t < B - 0.03).map((e) => (turns && e.t + e.d > B + 0.25 ? { ...e, d: B + 0.05 - e.t } : e));
}
const tied = (plan, p) => {
  if (p.kind !== 'inst' || p.steps) return false; const slow = p.pace <= -1, how = p.comp || (!p.pace && STYLES[p.style]?.bass);
  return p.play === 'chords' ? slow && !COMPS[p.comp] : p.play === 'low' ? !(p.pace >= 1) && (slow || p.inst === 'sub') && !BASSLINES[how] && !['walk', 'octaves', 'round'].includes(how) : p.play === 'swell' || p.play === 'long' || !WAYS[p.play];
};
// One bar of a part: `own` is which bar of its own it is, `song` the bar of the song whose chord it is heard over.
function inBar(plan, p, song, own) {
  const bar = own < 0 ? own + 240 * Math.ceil(-own / 240) : own;
  if (p.kind === 'air') return [];
  // Words are sung in one breath from end to end, so each bar is a slice of the same recording.
  if (p.kind === 'vocal') { const s = scoreOf(plan, p), B = plan.beats; return [{ part: p.id, role: p.role, inst: 'sing', key: s.key, from: mod(own, s.bars) * B, t: 0, d: B, m: 60, v: 0.9 }]; }
  const ev = [], up = tide(plan, bar), spb = 60 / plan.bpm, r = rng(p.seed * 131 + bar * 17), g = STYLES[p.style] || null, loose = 0.009 * (g?.tight ?? 1) / spb, late = () => (r() - 0.5) * 2 * loose;
  const add = (t, d, m, v, x) => { const n = natureOf(p.inst); if (n && m) { while (m < n.low) m += 12; while (m > n.high) m -= 12; } if (v > 0.02) ev.push({ part: p.id, role: p.role, inst: p.inst, t: Math.max(0, t), d, m, v: clamp(v * lerp(0.9, 1.08, up), 0.03, 1), ...x }); };
  const at = (s) => (s % 2 ? Math.floor(s / 2) * 0.5 + plan.swing * 0.5 : s / 4), o = { g, bar, song, up, r, late, add, at, B: plan.beats, S: plan.beats * 4 };
  if (p.kind === 'beat') drums(p, o, p.style); else if (p.kind === 'inst' && p.steps) stepped(plan, p, { ...o, ...chordAt(plan, song) }); else if (p.kind === 'hum') theirLine(plan, p, { ...o, bar: own }); else (WAYS[p.play] || WAYS.long)(plan, p, { ...o, ...chordAt(plan, song) });
  return p.length || p.ease || p.mix || p.pitch ? shaped(p, ev, plan.beats) : ev;
}
// What she set for this sound alone: how long its notes are, how they start, and how loud each drum of a kit is.
function shaped(p, ev, B) {
  if (p.kind === 'beat') return ev.filter((e) => (p.mix?.[e.drum] ?? 1) > 0.01).map((e) => ({ ...e, ...(p.mix?.[e.drum] != null && { gain: p.mix[e.drum] }), ...(p.pitch && !e.fit && { tune: (e.tune || 0) + p.pitch * 7 }) }));
  if (p.kind !== 'inst') return ev; const at = [...new Set(ev.map((e) => Math.round(e.t * 8) / 8))].sort((a, b) => a - b), n = p.length || 0;
  // Longer notes reach for the next one and no further, so a run turns smooth and never into mud.
  return ev.map((e) => { const next = at.find((t) => t > e.t + 0.1) ?? B, d = n < 0 ? Math.max(0.06, e.d * 2 ** (n * 2.6)) : n > 0 ? Math.max(e.d, e.d + (next - e.t + 0.1 - e.d) * n) : e.d; return { ...e, d, ...(n && { snip: n }), ...(p.ease && { ease: p.ease }) }; });
}

// "Every second beat", "4 by 4": exactly where she said, and nowhere else. A clap or a hat on every second beat goes on two and four.
const BACK = /hat|clap|snare|tamb|snap|rim/;
export const landings = (p, B, lane = p.inst) => { if (p.steps === 'off') return Array.from({ length: B }, (_, i) => i + 0.5); if (p.steps === '4') return [0]; const e = +p.steps, out = []; for (let t = e === 2 && BACK.test(lane) ? 1 : 0; t < B - 0.01; t += e) out.push(t); return out; };
function stepped(plan, p, { bar, i, chord, add, late, r, B }) {
  const at = landings(p, B), gap = p.steps === 'off' ? 0.5 : p.steps === '4' ? B : +p.steps, low = p.role === 'bass', f0 = p.at - 6, n = low ? [f0 + mod(chord.root - f0, 12)] : solo(p.inst) ? [single(plan, p, chord)] : voicings(plan, p.at, count(p))[i], d = Math.min(gap * (low ? 0.82 : 0.7), low ? 1.6 : 1.4), soft = held(p.inst) ? { swell: 0.02 } : {}, from = bar * at.length;
  at.forEach((t, k) => { const v = p.touch * (t % B ? 0.88 : 1) * (low ? 1.1 : 1); (p.play === 'broken' ? [n[(from + k) % n.length]] : n).forEach((m) => add(t + late() * 0.4, d, m, v * lerp(0.95, 1, r()), soft)); });
}

// One drum on its own follows the style of the song, when that style has a part for it.
const patterns = (p, style) => { const g = BEATS[style]?.[p.inst]; return g && DRUM_PATTERNS[p.inst] ? { [p.inst]: g } : DRUM_PATTERNS[p.inst] || BEATS[p.inst] || BEATS.soft; };
export const drumsOf = (p) => [...new Set(Object.keys(DRUM_PATTERNS[p.inst] || BEATS[p.inst] || BEATS.soft))];
// Only the drums she asked for, at the pace she asked for. A list is one bar after another.
function drums(p, { g, bar, r, late, add, at, S }, style) {
  const pat = patterns(p, style), slow = p.pace <= -1 ? 2 : 1, quick = p.pace >= 1 ? 2 : 1, human = g?.club ? 0.12 : 0.6;
  for (const [d, rows] of Object.entries(pat)) {
    // In a whole kit it is the kick she means; a single drum is all of it.
    if (p.steps && !FILLS[d] && (DRUM_PATTERNS[p.inst] ? d === Object.keys(pat)[0] : /kick/.test(d))) { landings(p, S / 4, d).forEach((t) => add(t + late() * human * 0.5, 0.2, 0, p.touch * 1.1 * lerp(0.94, 1.04, r()), { drum: d })); continue; }
    if (p.steps && DRUM_PATTERNS[p.inst] && !FILLS[d]) continue;
    const steps = Array.isArray(rows) ? rows[mod(bar, rows.length)] : rows, len = steps.length; if (d === 'swell' && bar % 4) continue;
    for (let s = 0; s < S; s++) {
      const k = (slow === 2 && !FILLS[d] ? (bar % 2) * S + s : s * (FILLS[d] ? 1 : quick)); if (slow === 2 && !FILLS[d] && k % 2) continue;
      const c = steps[(slow === 2 && !FILLS[d] ? k / 2 : k) % len]; if (!c || c === '.') continue;
      const v = p.touch * (c === 'o' ? 0.55 : 1.1) * lerp(g?.club ? 0.96 : 0.9, 1.05, r()), n = c === 't' ? 3 : c === 'r' ? 2 : 1;
      if (FILLS[d]) { add(at(s), FILLS[d], 0, v, { drum: d, fit: true }); continue; }
      for (let j = 0; j < n; j++) add(at(s) + j / n / 4 + late() * human, d === 'swell' ? 3 : 0.2, 0, v * (n > 1 ? 0.62 + j * 0.12 : 1), { drum: d });
    }
  }
}

// A choice that belongs to this part for good, so it repeats, yet differs from song to song.
const own = (p, list, salt = 1) => list[Math.floor(rng(p.seed * 53 + salt * 911)() * list.length)];
const count = (p) => p.inst === 'organ' || p.inst === 'glass' ? 3 : p.at > 68 || p.at < 48 ? 3 : 4;
// One voice: the chord note nearest to where the part sits, moving as little as it can.
const single = (plan, p, chord) => p.at < 48 ? nearestIn([chord.root], p.at) : nearestIn(chordPcs(chord), p.at);

const WAYS = {
  // Held for as long as the chord lasts.
  long(plan, p, { chord, i, start, add, r, B }) {
    if (!start) return; const d = chord.bars * B + 0.12, notes = solo(p.inst) ? [single(plan, p, chord)] : voicings(plan, p.at, count(p))[i];
    if (!held(p.inst)) return notes.forEach((m, k) => add(k * 0.05, d, m, p.touch * lerp(0.85, 1, r())));
    notes.forEach((m, k) => add(k * 0.02, d, m, p.touch * lerp(0.88, 1, r()), { swell: lerp(1.1, 0.16, p.touch) }));
  },
  // Breathes in and out with each chord.
  swell(plan, p, { chord, i, start, add, B }) { if (start) (solo(p.inst) ? [single(plan, p, chord)] : voicings(plan, p.at, count(p))[i]).forEach((m) => add(0, chord.bars * B * 0.8, m, p.touch * 1.1, { swell: chord.bars * B * 0.42 * 60 / plan.bpm })); },
  // One note that never moves.
  drone(plan, p, { bar, add, B }) { if (bar % 2 === 0) { const m = nearestIn([plan.key], p.at); add(0, B * 2 + 0.2, m, p.touch, { swell: 0.7 }); if (!solo(p.inst)) add(0, B * 2 + 0.2, m + 7, p.touch * 0.7, { swell: 0.9 }); } },
  tremble(plan, p, { i, add, chord, S }) { const n = solo(p.inst) ? [single(plan, p, chord)] : voicings(plan, p.at, 3)[i]; for (let s = 0; s < S; s++) n.forEach((m) => add(s / 4, 0.27, m, p.touch * (s % 4 ? 0.62 : 0.78), { swell: 0.03 })); },
  chords(plan, p, { g, i, start, add, at, late, r, B, S }) {
    const n = p.inst === 'overdrive' ? power(plan.chords[i], p.at) : voicings(plan, p.at, count(p))[i], c = COMPS[p.comp || (p.pace ? null : g?.comp)], hits0 = c?.alts ? own(p, c.alts) : c?.hits;
    if (hits0) { for (const [s, d, a] of hits0) if (s < S) n.forEach((m, k) => add(at(s) + late() + (c.late || 0) + k * 0.007, Math.min(d, B), m, p.touch * a)); return; }
    const hits = p.pace <= -1 ? (start ? [[0, 1]] : []) : p.pace >= 1 ? [0, 1, 2, 3].slice(0, B).map((b) => [b, b ? 0.75 : 1]) : B === 4 ? [[0, 1], [2.5, 0.6]] : [[0, 1]];
    hits.forEach(([t, a], h) => { const d = (hits[h + 1]?.[0] ?? (p.pace <= -1 ? plan.chords[i].bars * B : B)) - t; n.forEach((m, k) => add(t + late() + k * lerp(0.045, 0.008, p.touch), d + 0.1, m, p.touch * a * lerp(0.86, 1, r()) * (k === n.length - 1 ? 1.06 : 0.9))); });
  },
  // The chord a note at a time.
  broken(plan, p, { g, bar, i, add, at, late, r, B, S }) {
    const n = voicings(plan, p.at, 4)[i];
    // An arpeggiator: every note the same length, up and round again, whatever is playing it.
    if (p.comp === 'arp') { const up = [...n, n[0] + 12], run = own(p, [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 1]], 3), gap = p.pace >= 1 ? 1 : p.pace <= -1 ? 4 : 2; let k = bar * S / gap; for (let s = 0; s < S; s += gap, k++) add(at(s), gap / 4 * 0.85, up[run[k % run.length] % up.length], p.touch * (s % 4 ? 0.8 : 1), held(p.inst) ? { swell: 0.012 } : {}); return; }
    if (g?.club && p.pace > -1) {
      // The machine's way: the same figure round and round, with the rests in the same place each time.
      const mask = p.pace >= 1 ? 'x' : g.arp || own(p, HOOKS.arp, 2), run = own(p, RUNS, 3), up = [...n, ...n.map((m) => m + 12)]; let k = 0;
      for (let s = 0; s < S; s++) if (mask[s % mask.length] === 'x') add(at(s) + late() * 0.3, 0.32, up[run[k++ % run.length] % up.length], p.touch * (s % 4 ? 0.74 : 0.98)); return;
    }
    const order = own(p, ORDERS), gap = p.pace <= -1 ? 4 : p.pace >= 1 ? 1 : 2; let k = 0;
    for (let s = 0; s < S; s += gap) { const lift = s >= S / 2 && s % 8 === 4 && bar % 2 ? 12 : 0, m = n[order[k++ % order.length] % n.length] + lift; if (s && gap < 4 && r() < 0.1) continue; add(at(s) + late(), Math.max(0.8, B - s / 4), m, p.touch * (s ? lerp(0.66, 0.9, r()) : 1)); }
  },
  // Even notes, like breath or footsteps.
  pulse(plan, p, { i, chord, add, late, B }) { const n = solo(p.inst) ? [single(plan, p, chord)] : voicings(plan, p.at, 3)[i], gap = p.pace <= -1 ? 1 : p.pace >= 1 ? 0.25 : 0.5; for (let t = 0; t < B - 0.01; t += gap) n.forEach((m) => add(t + late() * 0.5, gap * 0.8, m, p.touch * (t % 1 ? 0.66 : 0.92), held(p.inst) ? { swell: 0.03 } : {})); },
  // A few notes with room between them. The first is always there, so she hears it arrive.
  sparse(plan, p, { bar, chord, add, at, late, r, S }) { const pcs = chordPcs(chord), n = p.pace >= 1 ? 4 : p.pace <= -1 ? 1 : 2; if (p.pace <= -1 && bar % 2) return; for (let k = 0; k < n; k++) { const s = k ? Math.floor(r() * S / 2) * 2 : bar % 2 ? 4 : 0; add(at(s) + late(), 2.5, nearestIn(pcs, p.at + lerp(-7, 8, r())), p.touch * lerp(0.62, 0.95, r())); } },
  // A tune that walks from one chord to the next by step, and stops for breath every fourth bar.
  line(plan, p, o) {
    if (o.g?.hook && o.g.club && p.pace > -1) return WAYS.hook(plan, p, o);
    const { bar, song, chord, add, late, B } = o;
    const seed = rng(p.seed * 77), shape = SHAPES[Math.floor(seed() * SHAPES.length)], wide = lerp(0.8, 1.4, plan.feel.energy), four = mod(bar, 4), pick = Math.floor(seed() * 6);
    const anchor = (b) => { const c = chordAt(plan, b - bar + song).chord; return nearestIn(chordPcs(c), p.at + shape[mod(b, 8)] * wide); }, from = anchor(bar), to = anchor(bar + 1), scale = scaleOver(plan.key, plan.mode, chord);
    const set = RHYTHMS[p.pace >= 1 ? 'quick' : p.pace <= -1 ? 'slow' : 'easy'], beats = (four === 3 ? set.end : set.go[(pick + (four === 2 ? 0 : four)) % set.go.length]).filter((t) => t < B), end = four === 3 ? B - 0.7 : B;
    let was = null; beats.forEach((t, k) => { const x = k / beats.length; let m = k ? nearestIn(scale, lerp(from, to, x) + (k % 2 && Math.abs(to - from) < 3 ? 2.5 : 0)) : from; if (m === was) m = nearestIn(scale, m + (to >= from ? 2 : -2)); was = m; add(t + (k ? late() : 0), (beats[k + 1] ?? end) - t + (held(p.inst) ? 0.06 : 0.4), m, p.touch * (k ? 0.88 : 1), { swell: lerp(0.34, 0.07, p.touch) }); });
  },
  // A hook: a few notes, chosen once, that keep coming back. The last bar of four turns the end of it around.
  hook(plan, p, { g, bar, chord, add, at, late, S }) {
    const kind = g?.hook || (plan.feel.energy > 0.6 ? 'house' : 'lazy'), pat = own(p, HOOKS[kind], 4), home = ['techno', 'acid', 'phonk', 'baile'].includes(kind), scale = scaleOver(plan.key, plan.mode, chord), long = held(p.inst);
    const pool = own(p, home ? [[0, 0, 12, 0, 3, 0, 7, 10], [0, 3, 0, 5, 0, 3, 7, 0], [0, 0, 1, 0, 0, 7, 0, 8], [12, 10, 7, 12, 7, 3, 5, 0]] : [[7, 7, 5, 3, 5, 7, 12, 10], [0, 4, 7, 12, 7, 4, 9, 7], [12, 11, 7, 5, 7, 9, 7, 4], [4, 4, 7, 4, 2, 0, 2, 4], [0, 7, 5, 7, 12, 7, 5, 2]], 5), turn = rng(p.seed * 7 + 3), alt = pool.map((x) => (turn() < 0.45 ? x + (turn() < 0.5 ? 2 : -3) : x));
    const root = nearestIn([home ? plan.key : chord.root], p.at - 4), hits = []; for (let s = 0; s < S; s++) if (pat[s % 16] === 'x') hits.push(s);
    const start = Math.floor(rng(p.seed * 17)() * 3);
    hits.forEach((s, k) => { const row = bar % 4 === 3 && k >= hits.length / 2 ? alt : pool, m = nearestIn(k || home ? scale : chordPcs(chord), root + row[(k + start) % row.length]), gap = ((hits[k + 1] ?? S) - s) / 4; add(at(s) + late() * 0.4, long ? Math.min(gap * 0.94, 2) : Math.min(gap * 1.2, 1.2), m, p.touch * (s % 4 ? 0.8 : 1), long ? { swell: 0.015 } : {}); });
  },
  low(plan, p, { g, bar, song, i, chord, start, add, at, late, r, B, S }) {
    const f0 = p.at - 6, root = f0 + mod(chord.root - f0, 12), next = chordAt(plan, song + 1).chord, to = f0 + mod(next.root - f0, 12), fifth = root + 7 > p.at + 9 ? root - 5 : root + 7, scale = scaleOver(plan.key, plan.mode, chord), n = (s, d, m, a = 1) => s < S && add(at(s) + late() * 0.4, d, m, p.touch * a * 1.1, p.inst === 'sub' ? { swell: 0.05 } : {});
    const line = BASSLINES[p.comp] || (!p.comp && !p.pace && BASSLINES[g?.bass]), how = p.comp || (!p.pace && g?.bass);
    if (line) {
      const flat = root + 10 > p.at + 12 ? root - 2 : nearestIn(scale, root + 10), note = { r: root, o: root + 12, f: fifth, b: flat, n: to };
      for (const [s, d, k, a, w] of own(p, line, 6)) if (s < S) add(at(s) + late() * 0.2, d, note[k], p.touch * a * 1.1, { ...(held(p.inst) ? { swell: 0.012 } : {}), ...(w ? { wob: w } : {}) }); return;
    }
    switch (how) {
      case 'walk': [root, nearestIn(scale, root + (to > root ? 3 : -3)), fifth, to + (r() < 0.5 ? 1 : -1)].slice(0, B).forEach((m, b) => n(b * 4, 0.9, m, b ? 0.84 : 1)); return;
      case 'octaves': for (let s = 0; s < S; s += 2) n(s, 0.36, s % 4 ? root + 12 : root, s % 4 ? 0.8 : 1); return;
      case 'round': n(0, 1.3, root); n(6, 0.5, root, 0.6); n(10, 0.9, fifth, 0.8); return;
    }
    if (p.pace >= 1) { for (let s = 0; s < S; s += 2) n(s, 0.42, root, s % 4 ? 0.74 : 0.95); return; }
    if (p.inst === 'sub' || p.pace <= -1) { if (start) n(0, chord.bars * B, root); return; }
    n(0, 2.4, root); if (B === 4) n(10, 1.3, bar % 2 ? fifth : root, 0.72);
  },
};
// Power chords, for a guitar turned right up: anything richer turns to mud.
const power = (c, at) => { const m = nearestIn([c.root], at - 3); return [m, m + 7, m + 12]; };
const ORDERS = [[0, 2, 1, 3, 2, 3, 1, 2], [0, 1, 2, 3, 2, 1], [0, 1, 2, 3], [3, 2, 1, 0, 1, 2], [0, 2, 3, 2, 1, 2, 3, 2], [0, 3, 1, 2, 0, 3, 2, 1], [0, 1, 3, 1, 2, 1, 3, 1]];
const RUNS = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 1, 2, 4, 2, 1], [4, 2, 1, 0], [0, 4, 1, 5, 2, 6], [0, 1, 2, 3, 4, 3, 2, 1], [0, 0, 2, 0, 3, 0, 4, 2], [0, 2, 4]];
const SHAPES = [[4, 2, 0, -3, 0, 2, 4, 0], [0, 5, 4, 2, 7, 5, 4, 0], [7, 5, 3, 5, 7, 9, 5, 2], [-3, 0, 0, 2, 4, 2, 0, -3], [0, 0, 7, 5, 0, 0, 9, 7], [5, 3, 2, 0, 3, 2, 0, -2], [0, 2, 5, 3, 0, 3, 7, 2], [0, -2, 3, 0, 2, 5, 3, -1], [3, 0, 5, 7, 5, 2, 0, -2], [0, 4, 2, -1, 0, 4, 7, 4]];
const RHYTHMS = { slow: { go: [[0], [0, 3], [0, 2]], end: [0] }, easy: { go: [[0, 2.5], [0, 2, 3], [0, 1.5, 2], [0, 1, 2.5], [0, 3, 3.5], [0, 1.5, 3]], end: [0] }, quick: { go: [[0, 0.5, 1, 2, 2.5], [0, 1, 1.5, 2, 3, 3.5], [0, 0.5, 1.5, 2, 3]], end: [0, 1, 1.5] } };

// The tune she hummed, in her timing, and nothing around it.
function theirLine(plan, p, { bar, song, add, B }) {
  const mel = p.melody, at = mod(bar - mel.from, mel.bars) * B, shift = plan.key - mel.key, key = scaleOver(plan.key, plan.mode, chordAt(plan, song).chord), oct = Math.round((p.high || 0) * 1.4) * 12;
  for (const n of mel.notes) {
    if (n.t < at || n.t >= at + B) continue;
    const raw = n.m + shift, near = nearestIn(key, raw), m = Math.abs(near - raw) < 1.6 ? near : Math.round(raw), t = n.t - at, x = { curve: n.curve, bend: raw - m, own: n };
    if (p.voiced && n.slice) add(t, n.d, m, n.v * 0.9, { inst: 'voice', slice: n.slice, tune: m - raw + shift, ...x });
    add(t, n.d, m + (mel.oct || 0) + oct, n.v * (p.voiced ? 0.55 : 0.95), { ...x, inst: p.inst });
  }
}

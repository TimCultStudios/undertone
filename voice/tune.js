// From a hum to a song: find her notes, then the key, the pulse and the chords already hiding in them.
import { PROGRESSIONS } from '../music/progressions.js';
import { MODES, QUALITIES, chordPcs, clamp, isMinor, mod, nearestIn } from '../music/theory.js';

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
// frames: [{ t, m (midi or 0), v (level 0..1) }] about every 10 ms.
// A singer's vibrato swings well past a semitone. Where the pitch is swinging evenly, use its centre.
function centre(f, dt) {
  const w = Math.round(0.092 / dt), far = Math.round(0.27 / dt), n = f.length, mid = new Float32Array(n), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { if (!f[i].m) continue; let s = 0, c = 0; for (let k = -w; k <= w; k++) { const x = f[i + k]; if (x?.m && Math.abs(x.m - f[i].m) < 4) { s += x.m; c++; } } mid[i] = s / c; }
  const swing = new Uint8Array(n), flat = Math.round(0.11 / dt), near = Math.round(0.13 / dt);
  for (let i = 0; i < n; i++) {
    out[i] = f[i].m; if (!f[i].m) continue; let lo = mid[i], hi = mid[i]; for (let k = -flat; k <= flat; k++) { const x = mid[i + k]; if (x) { lo = Math.min(lo, x); hi = Math.max(hi, x); } } if (hi - lo > 1) continue; const turns = []; let sign = 0, sw = 0, c = 0;
    for (let k = -far; k <= far; k++) { const j = i + k; if (!f[j]?.m) continue; const d = f[j].m - mid[j]; sw += Math.abs(d); c++; if (Math.abs(d) > 0.08 && Math.sign(d) !== sign) { if (sign) turns.push(j); sign = Math.sign(d); } }
    if (turns.length < 3 || sw / c < 0.12) continue; const g = turns.slice(1).map((t, k) => (t - turns[k]) * dt); if (g.every((x) => x > 0.055 && x < 0.15) && Math.max(...g) < Math.min(...g) * 1.9) swing[i] = 1;
  }
  for (let i = 0; i < n; i++) if (f[i].m) for (let k = -near; k <= near; k++) if (swing[i + k]) { out[i] = mid[i]; break; }
  return out;
}
export function toNotes(frames) {
  const f = frames.map((x) => ({ ...x }));
  for (let i = 1; i < f.length - 1; i++) { if (!f[i].m && f[i - 1].m && f[i + 1].m && Math.abs(f[i - 1].m - f[i + 1].m) < 1) f[i].m = (f[i - 1].m + f[i + 1].m) / 2; }
  // Octave slips: a lone jump of about twelve that comes straight back.
  for (let i = 0; i < f.length; i++) { if (!f[i].m) continue; const near = f.slice(Math.max(0, i - 9), i + 10).filter((x) => x.m).map((x) => x.m), md = median(near); for (const o of [12, -12]) if (Math.abs(f[i].m - o - md) < 1.5) f[i].m -= o; }
  const dt = f.length > 1 ? (f[f.length - 1].t - f[0].t) / (f.length - 1) : 0.0107, mid = centre(f, dt); f.forEach((x, i) => { x.c = mid[i]; });
  const notes = []; let cur = null, gap = 0, off = 0;
  const close = () => { if (cur && cur.f.length * dt > 0.075) notes.push(cur); cur = null; };
  for (let i = 0; i < f.length; i++) {
    const x = f[i];
    if (!x.m) { gap += dt; if (gap > 0.07) close(); continue; }
    gap = 0;
    if (!cur) { cur = { t: x.t, f: [x] }; off = 0; continue; }
    const c = median(cur.f.slice(-14).map((y) => y.c)), dip = i > 4 && x.v > 0.05 && f[i - 3].v < x.v * 0.5 && cur.f.length * dt > 0.12;
    if (Math.abs(x.c - c) > 0.62) off++; else off = 0;
    // A new note once she has truly arrived somewhere else, or has said "da" again on the same one.
    if (off * dt > 0.055 || dip) { const moved = dip ? 3 : off, tail = cur.f.splice(cur.f.length - moved + 1); close(); cur = { t: tail[0]?.t ?? x.t, f: [...tail, x] }; off = 0; continue; }
    cur.f.push(x);
  }
  close();
  const peak = Math.max(...notes.flatMap((n) => n.f.map((x) => x.v)), 0.001);
  return notes.map((n) => {
    const core = n.f.slice(Math.floor(n.f.length * 0.2), Math.ceil(n.f.length * 0.9)), m = median((core.length ? core : n.f).map((x) => x.m)), end = n.f[n.f.length - 1].t + dt, K = 24;
    const at = (p) => n.f[Math.min(n.f.length - 1, Math.floor(p * n.f.length))];
    return { t: n.t, d: end - n.t, m, v: clamp(0.35 + 0.65 * Math.max(...n.f.map((x) => x.v)) / peak), curve: Array.from({ length: K }, (_, k) => clamp(at(k / K).m - m, -2.5, 2.5)), loud: Array.from({ length: K }, (_, k) => at(k / K).v / peak) };
  }).filter((n) => n.d > 0.08);
}

const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const corr = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); p += (a[i] - ma) ** 2; q += (b[i] - mb) ** 2; } return n / Math.sqrt(p * q || 1); };
export function findKey(notes, { light = 0.5, now = null } = {}) {
  // People hum in the cracks between keys, so first find how far off concert pitch she is, all together.
  let sx = 0, sy = 0; for (const n of notes) { sx += Math.cos(n.m * Math.PI * 2) * n.d; sy += Math.sin(n.m * Math.PI * 2) * n.d; } const tune = Math.atan2(sy, sx) / (Math.PI * 2);
  const h = Array(12).fill(0); notes.forEach((n, i) => { h[mod(Math.round(n.m - tune), 12)] += Math.min(n.d, 1.5) * (i === notes.length - 1 ? 1.5 : i === 0 ? 1.2 : 1); });
  let best = { score: -9 };
  for (let k = 0; k < 12; k++) for (const minor of [false, true]) { const p = minor ? MIN : MAJ; let s = corr(h, p.map((_, i) => p[mod(i - k, 12)])); s += (minor ? 1 : -1) * (0.5 - light) * 0.22; if (now && now.key === k && now.minor === minor) s += 0.14; if (s > best.score) best = { score: s, key: k, minor }; }
  return { ...best, tune };
}
export function findPulse(notes, { want = 84 } = {}) {
  if (notes.length < 3) return { bpm: want, sure: 0 };
  const on = notes.map((n) => n.t - notes[0].t), w = notes.map((n) => 0.5 + Math.min(n.d, 0.8)); let best = { cost: 1e9 };
  for (let bpm = 50; bpm <= 144; bpm += 0.5) { const q = 60 / bpm / 2; let c = 0, tot = 0; on.forEach((t, i) => { const x = t / q, d = Math.abs(x - Math.round(x)) * (0.45 + q * 1.1); c += d * w[i]; const b = t / (q * 2), bd = Math.abs(b - Math.round(b)); c += bd * 0.12 * w[i]; tot += w[i]; }); c = c / tot + 0.085 * Math.abs(Math.log2(bpm / want)); if (c < best.cost) best = { cost: c, bpm }; }
  return { bpm: best.bpm, sure: clamp(1 - best.cost * 4) };
}
// How well a chord holds the notes sung over it.
function holds(notes, from, to, pcs, root) { let s = 0, tot = 0; for (const n of notes) { const a = Math.max(from, n.t), b = Math.min(to, n.t + n.d); if (b <= a) continue; const d = (b - a) * (n.t >= from - 0.02 && n.t < from + 0.5 ? 1.5 : 1), pc = mod(Math.round(n.m), 12); tot += d; if (pcs.includes(pc)) s += d * (pc === root ? 1.05 : 1); else if (pcs.some((p) => mod(p - pc, 12) === 1)) s -= d * 0.55; else s += d * 0.12; } return tot ? s / tot : 0.35; }

export function makeSong(notes, { feel, now = null, beats = 4, at = null }) {
  const k = findKey(notes, { light: feel.light, now }), pulse = now?.bpm ? { bpm: now.bpm, sure: 1 } : findPulse(notes, { want: 58 + feel.energy * 34 + feel.pulse * 28 }), spb = 60 / pulse.bpm;
  const tuned = notes.map((n) => ({ ...n, m: n.m - k.tune })), first = notes[0].t, last = notes[notes.length - 1], span = (last.t + last.d - first) / spb;
  // If music is already playing she sang it against that beat, so keep where in the bar she came in.
  const lead = at != null ? mod(at, beats) : 0, onsets = lead + (last.t - first) / spb, bars = [1, 2, 4, 8].find((b) => Math.max(onsets + 0.4, lead + span * 0.9) <= b * beats) || 8;
  const scale = MODES[k.minor ? 'aeolian' : 'major'].map((i) => mod(i + k.key, 12));
  const placed = tuned.map((n) => { const b = lead + (n.t - first) / spb, g = Math.round(b * 4) / 4; return { ...n, t: Math.max(0, b + (g - b) * 0.55), d: Math.min(n.d / spb, bars * beats), at: n.t }; }).filter((n) => n.t < bars * beats);
  placed.forEach((n, i) => { if (placed[i + 1]) n.d = Math.min(n.d, Math.max(0.12, placed[i + 1].t - n.t + 0.06)); n.pitch = nearestIn(scale, n.m); });
  // Try every feeling-tagged progression that suits her key, and keep the one her notes sit inside best.
  let best = null; const len = Math.max(bars, 2);
  for (const p of PROGRESSIONS) {
    if (isMinor(p.mode) !== k.minor || p.tags.includes('heavy')) continue;
    for (let rot = 0; rot < p.chords.length; rot++) { const cs = [...p.chords.slice(rot), ...p.chords.slice(0, rot)].map((c) => ({ root: mod(k.key + c.off, 12), q: c.q, bars: c.bars })), total = cs.reduce((a, c) => a + c.bars, 0); let fit = 0, bar = 0, cnt = 0;
      while (bar < Math.max(len, total)) for (const c of cs) { if (bar >= Math.max(len, total)) break; for (let b = 0; b < c.bars; b++, bar++) { const o = mod(bar, bars) * beats; fit += holds(placed, o, o + beats, chordPcs(c), c.root); cnt++; } }
      const mood = Math.abs(p.light - feel.light) * 0.5 + Math.abs(p.ache - feel.tension) * 0.4 + Math.abs(p.push - feel.energy) * 0.15, score = fit / cnt - mood - (rot ? 0.09 : 0) - (total > 4 ? 0.02 : 0); if (!best || score > best.score) best = { score, fit: fit / cnt, chords: cs, mode: p.mode, line: p.line }; }
  }
  return { key: k.key, minor: k.minor, bpm: pulse.bpm, sure: pulse.sure, chords: best.chords, mode: best.mode, fit: best.fit, line: best.line, melody: { key: k.key, bars, notes: placed.map((n) => ({ t: n.t, d: n.d, m: n.m, v: n.v, curve: n.curve, at: n.at, len: n.d * spb })) } };
}

// Is this singing or talking? Talking slides; singing arrives and stays.
export function sungness(frames) { const a = steady(frames), b = steady(frames, true); return { voiced: a.voiced, sung: Math.max(a.sung, b.sung), held: Math.max(a.held, b.held) }; }
function steady(frames, even = false) {
  // `sung` counts every steady stretch; `held` only the long ones, which speech almost never has.
  let voiced = 0, short = 0, long = 0, run = 0, anchor = 0, lo = 0, hi = 0; const dt = frames.length > 1 ? (frames[frames.length - 1].t - frames[0].t) / (frames.length - 1) : 0.0107;
  const end = () => { const d = run * dt; if (d > 0.16) short += run; if (d > 0.28 && hi - lo < 1.3) long += run; run = 0; };
  const mid = even ? centre(frames, dt) : frames.map((f) => f.m); for (const m of mid) { if (!m) { end(); continue; } voiced++; if (run && Math.abs(m - anchor) < 0.55) { run++; anchor += (m - anchor) * 0.12; lo = Math.min(lo, m); hi = Math.max(hi, m); } else { end(); run = 1; anchor = lo = hi = m; } } end();
  return { voiced: voiced * dt, sung: voiced ? short / voiced : 0, held: voiced ? long / voiced : 0 };
}
// Sung or spoken? Understood words count against singing unless the notes are clearly being held.
export function isSung(frames, words = 0) { const s = sungness(frames); return s.voiced > 0.75 && (words >= 3 ? s.held > 0.72 : s.held > 0.55 || s.sung > 0.74); }

// The shape of the sound in each lane of a timeline: every note's own recording, under the envelope the engine gives it.
import { DRUM } from './engine.js';
import { instrument } from './synth.js';
import { drumsOf } from '../music/compose.js';
import { first, secAt } from '../music/timeline.js';
import { pictured } from '../music/score.js';
import { drumGain, drumRate, nearest, noteShape, voiceFrom, voiceLen } from './envelope.js';
import { clamp } from '../music/theory.js';

// A recording boiled down to how loud it is, every two thousandths of a second.
const FINE = 0.002, peaks = new WeakMap();
export function outline(buffer) {
  let o = peaks.get(buffer); if (o) return o; const step = Math.round(buffer.sampleRate * FINE), n = Math.ceil(buffer.length / step); o = new Float32Array(n);
  for (let c = 0; c < buffer.numberOfChannels; c++) { const x = buffer.getChannelData(c); for (let i = 0; i < n; i++) { let m = o[i]; for (let j = i * step, e = Math.min(x.length, j + step); j < e; j++) { const v = x[j] < 0 ? -x[j] : x[j]; if (v > m) m = v; } o[i] = m; } } peaks.set(buffer, o); return o;
}
// One note, added into the lane. Loudness adds up as power, so a chord is not as tall as all of its notes end to end.
function ink(out, dt, n, bank) {
  const { e, d } = n; let buf, rate, from = 0, loop = null, gain, tail;
  if (e.drum) { const zs = bank.get('drum', e.drum); if (!zs) return; buf = zs[0].buffer; rate = drumRate(e, d, buf.duration); const g = DRUM[e.drum][0] * drumGain(e.v) * (e.gain ?? 1); gain = () => g; tail = buf.duration / rate; if (e.skip) { const k = d / e.d; rate = drumRate(e, e.full * k, buf.duration); from = e.skip * k * rate; tail = buf.duration / rate - e.skip * k; } }
  else if (e.inst === 'voice') { if (!n.take?.buffer) return; buf = n.take.buffer; rate = 2 ** ((e.tune || 0) / 12); from = voiceFrom(e, n.take); const len = voiceLen(e, d); tail = len; gain = (x) => e.v * clamp(Math.min(x / 0.025, (len - x) / 0.1)); }
  else if (e.inst === 'sing') { buf = bank.get('sing', e.key)?.[0]?.buffer; if (!buf) return; rate = 1; from = e.from * d / e.d; tail = d; gain = () => e.v; }
  else {
    const zs = bank.get('inst', e.inst); if (!zs) return; const z = nearest(zs, e.m), { lv, a, rel } = noteShape(e, d, instrument(e.inst).kind === 'held', n.feel); buf = z.buffer; rate = 2 ** ((e.m - z.midi) / 12); loop = z.loop; const L = e.own?.loud, stop = Math.max(d, a + 0.01);
    const body = L ? (x) => { const k = clamp(x / Math.max(0.05, d)) * L.length, i = Math.min(L.length - 1, Math.floor(k)), at = (j) => (j < 1 ? 0 : lv * (0.45 + 0.55 * L[j - 1])); return at(i) + (at(i + 1) - at(i)) * (k - i); } : a > 0.2 ? (x) => lv * (1 - Math.exp(-x / (a / 2.4))) : (x) => lv * Math.min(1, x / a);
    gain = (x) => (x <= stop ? body(x) : body(stop) * Math.exp(-(x - stop) / rel)); tail = stop + rel * 5;
  }
  const o = outline(buf), cut = n.cut == null ? Infinity : n.cut - n.t, ends = Math.min(tail, cut + n.rel * 5), i0 = Math.max(0, Math.round(n.t / dt)), i1 = Math.min(out.length, Math.ceil((n.t + ends) / dt)), span = Math.max(1, Math.round(dt * rate / FINE));
  for (let i = i0; i < i1; i++) {
    const x = Math.max(0, i * dt - n.t); let s = from + x * rate; if (loop && s > loop[1]) s = loop[0] + (s - loop[0]) % (loop[1] - loop[0]); const k = Math.floor(s / FINE); if (k >= o.length) break; let v = o[k]; for (let j = 1; j < span && k + j < o.length; j++) if (o[k + j] > v) v = o[k + j];
    v *= gain(x) * n.on; if (x > cut) v *= Math.exp(-(x - cut) / n.rel); out[i] += v * v;
  }
}
// A stretch of weather has no notes: it fades in, and runs on.
function drift(out, dt, line, lane, bank) {
  let t0 = 0; for (const c of line.clips.filter((c) => c.lane === lane)) { const z = bank.get('air', c.part.inst)?.[0]; if (!z) continue; const f = first(line, c), on = secAt(line, f.from); t0 = secAt(line, f.at ?? f.from); const o = outline(z.buffer), [a, b] = z.loop || [0, z.buffer.duration], i1 = Math.min(out.length, secAt(line, c.to) / dt), lv = c.part.level ?? 1; for (let i = Math.round(secAt(line, c.from) / dt); i < i1; i++) { const x = i * dt - t0; let s = 0.1 + x; if (s > b) s = a + (s - a) % (b - a); const v = o[Math.min(o.length - 1, Math.floor(s / FINE))] * lv * (1 - Math.exp(-(i * dt - on) / 0.4)); out[i] = v * v; } }
}
const needs = (line, lane, notes) => { const S = new Map(); for (const c of line.clips) if (c.lane === lane && c.part.kind === 'air') S.set(`air:${c.part.inst}`, ['air', c.part.inst]); else if (c.lane === lane && c.part.kind === 'beat') for (const d of drumsOf(c.part)) S.set(`drum:${d}`, ['drum', d]); for (const n of notes) if (n.e.inst === 'sing') S.set(`sing:${n.e.key}`, ['sing', n.e.key]); else if (!n.e.drum && n.e.inst !== 'voice') S.set(`inst:${n.e.inst}`, ['inst', n.e.inst]); return [...S.values()]; };
const print = (notes, line, lane) => { let h = 7; const f = new Float64Array(1), u = new Uint32Array(f.buffer), add = (x) => { f[0] = x || 0; h = Math.imul(h ^ u[0], 16777619) ^ u[1]; h = Math.imul(h, 2654435761); }; for (const n of notes) { add(n.t); add(n.d); add(n.e.v); add(n.e.m); add(n.on); add(n.cut ?? -1); add(n.e.tune); add(n.e.from); add(n.e.skip); add(n.e.gain ?? 1); add(n.e.ease); add(n.e.snip); const s = n.e.key || n.e.drum || n.e.inst; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); } const air = line.clips.filter((c) => c.lane === lane && c.part.kind === 'air').map((c) => `${c.from}-${c.to}@${first(line, c).at}${c.part.inst}${c.part.level}${secAt(line, c.from)}`).join(); return `${h}|${notes.length}|${air}|${secAt(line, line.end)}`; };

// Works the lanes out one at a time, stepping aside between them, and says so as each one is ready.
export class Waves {
  constructor(bank, ready) { this.bank = bank; this.ready = ready; this.lanes = new Map(); this.turn = 0; }
  get(lane) { return this.lanes.get(lane) || null; }
  clear() { this.turn++; this.lanes.clear(); }
  async of(line) {
    const mine = ++this.turn, rest = () => new Promise((r) => setTimeout(r, 0)); await rest(); if (this.turn !== mine) return; const S = pictured(line), total = secAt(line, line.end), dt = clamp(total / 150000, 0.001, 0.02);
    for (const id of [...this.lanes.keys()]) if (!S.has(id)) this.lanes.delete(id);
    const one = async (l) => {
      const notes = S.get(l.id), key = print(notes, line, l.id); if (this.lanes.get(l.id)?.key === key) return; await Promise.all(needs(line, l.id, notes).map(([k, n]) => this.bank.load(k, n))); await rest(); if (this.turn !== mine) return;
      const out = new Float32Array(Math.ceil(total / dt) + 1); let t = performance.now(); for (const n of notes) { ink(out, dt, n, this.bank); if (performance.now() - t > 6) { await rest(); if (this.turn !== mine) return; t = performance.now(); } } drift(out, dt, line, l.id, this.bank);
      let top = 0; for (let i = 0; i < out.length; i++) { out[i] = Math.sqrt(out[i]); if (out[i] > top) top = out[i]; }
      // Full height is the lane's own loudest moment, less when she has turned the sound down.
      const on = Math.max(0.1, ...line.clips.filter((c) => c.lane === l.id).map((c) => c.part.level ?? 1)), g = top > 1e-5 ? Math.min(1, 0.35 + on * 0.5) / top : 0; for (let i = 0; i < out.length; i++) out[i] *= g;
      const levels = [out]; for (let a = out; a.length > 2000;) { const b = new Float32Array(Math.ceil(a.length / 4)); for (let i = 0; i < a.length; i++) { const k = i >> 2; if (a[i] > b[k]) b[k] = a[i]; } levels.push(b); a = b; } this.lanes.set(l.id, { key, dt, levels }); this.ready(l.id);
    };
    for (const l of line.lanes) { if (this.turn !== mine) return; const pending = one(l); if (needs(line, l.id, S.get(l.id)).every(([k, n]) => this.bank.get(k, n))) await pending; }
  }
}
// The loudest moment between two times.
export function peak(w, s0, s1) { let k = 0; const want = (s1 - s0) / w.dt; while (k < w.levels.length - 1 && want >= 4 ** (k + 1)) k++; const a = w.levels[k], dt = w.dt * 4 ** k, x = s0 / dt; if (want < 1) { const i = Math.floor(x), f = x - i, p = a[i] || 0; return p + ((a[i + 1] || 0) - p) * f; } let m = 0; for (let i = Math.max(0, Math.floor(x)), e = Math.min(a.length, Math.max(i + 1, Math.round(s1 / dt))); i < e; i++) if (a[i] > m) m = a[i]; return m; }

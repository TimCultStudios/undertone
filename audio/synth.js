// Every instrument in Undertone is made here from maths, once, into sample buffers. No sample packs.
// Pure functions: the worker calls them when a sound is wanted, the tests call them in node.
import { bq, decayingPartials, drift, fadeEnds, filter, hz, lerp, level, loopable, rng, saw, TAU } from './dsp.js';
import { cook, machine, MACHINES } from './cook.js';
import { isMade, RECIPES, recipeOf } from './recipes.js';
export { rng };

function felt(m, sr) {
  const f0 = hz(m), rand = rng(m * 7 + 1), low = (m - 28) / 68;
  const dur = lerp(8.5, 2.6, low), n = Math.round(dur * sr);
  const B = 0.00018 * 2 ** (Math.max(0, m - 48) / 9) + (m < 40 ? 0.00012 : 0), parts = [];
  for (let k = 1; k <= 34; k++) {
    const f = k * f0 * Math.sqrt(1 + B * k * k);
    if (f > 7500) break;
    // Felt hammer: soft top, struck an eighth of the way along the string.
    const a = (0.12 + Math.abs(Math.sin(Math.PI * k / 8.3))) / (1 + (f / 780) ** 1.9) / k ** 0.25 * lerp(0.85, 1.15, rand());
    const t = lerp(15, 3.2, low) / (1 + (f / 1500) ** 1.05) ;
    const side = (rand() - 0.5) * 0.9;
    parts.push({ f: f * 2 ** (-0.35 / 1200), a: a * 0.72, t60: t * 0.42, pan: side, ph: 0.2 });
    parts.push({ f: f * 2 ** ((0.3 + rand() * 0.5) / 1200), a: a * 0.4, t60: t, pan: -side, ph: 0.35 });
  }
  const out = decayingPartials(n, sr, parts);
  // The key, the felt and the wood: what makes it sound like someone is there.
  const knock = [bq('lp', 420, 0.8, sr), bq('lp', 380, 0.8, sr)], wood = [bq('bp', 118, 3, sr), bq('bp', 131, 3, sr)];
  let peak = 0; for (let i = 0; i < sr * 0.2; i++) peak = Math.max(peak, Math.abs(out[0][i]));
  for (let c = 0; c < 2; c++) for (let i = 0; i < sr * 0.22; i++) {
    const t = i / sr, x = (rand() * 2 - 1);
    out[c][i] += peak * (knock[c].run(x) * Math.exp(-t * 85) * 0.5 + wood[c].run(x) * Math.exp(-t * 26) * 0.42);
  }
  return { chans: level(fadeEnds(out, sr, 3.2, 300), 0.16) };
}

function tine(m, sr) {
  const f0 = hz(m), dur = lerp(6.5, 2.4, (m - 28) / 68), n = Math.round(dur * sr), out = new Float32Array(n), rand = rng(m);
  const w = TAU * f0 / sr, wt = TAU * f0 * 6.27 / sr, wb = TAU * f0 * 17.5 / sr, tb = f0 * 17.5 < sr * 0.42 ? 0.05 : 0, hp = bq('hp', 30, 0.7, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr, e = Math.exp(-t * lerp(0.75, 2.2, (m - 28) / 68)), hit = Math.exp(-t * 9);
    const x = Math.sin(w * i) * (0.62 * e + 0.25 * hit) + Math.sin(wt * i) * 0.11 * Math.exp(-t * 13) + Math.sin(wb * i) * tb * Math.exp(-t * 34);
    // The pickup bends the wave to one side: louder is reedier, softer is rounder.
    out[i] = hp.run(x + 0.42 * x * x + 0.16 * x * x * x) + (rand() - 0.5) * 0.02 * Math.exp(-t * 90);
  }
  const L = out, R = Float32Array.from(out);
  for (let i = 0; i < n; i++) { const p = 0.2 * Math.sin(TAU * 4.6 * i / sr) * Math.min(1, i / sr * 2); L[i] *= 1 + p; R[i] *= 1 - p; }
  return { chans: level(fadeEnds([L, R], sr, 1.6, 200), 0.17) };
}

function string(m, sr, { bright, sustain, body, pos, seed, dur }) {
  const f0 = hz(m), rand = rng(m * 13 + seed), n = Math.round(dur * sr), period = sr / f0;
  const len = Math.floor(period - 0.5), frac = period - 0.5 - len, line = new Float32Array(len + 2);
  const lp = bq('lp', bright, 0.6, sr);
  let mean = 0;
  for (let i = 0; i < len; i++) { line[i] = lp.run(rand() * 2 - 1); mean += line[i]; }
  mean /= len;
  const comb = Math.max(1, Math.round(len * pos)), pick = new Float32Array(len);
  for (let i = 0; i < len; i++) pick[i] = (line[i] - mean) - (line[(i - comb + len) % len] - mean) * 0.92;
  line.set(pick);
  const damp = lerp(0.32, 0.5, Math.min(1, m / 90)), loss = 10 ** (-3 / (sustain * f0)), out = new Float32Array(n);
  let idx = 0, prev = 0, ap = 0, apx = 0; const g = (1 - frac) / (1 + frac);
  for (let i = 0; i < n; i++) {
    const x = line[idx], l = (x * (1 - damp) + prev * damp) * loss;
    prev = x;
    const y = g * l + apx - g * ap; apx = l; ap = y;
    line[idx] = y; out[i] = x;
    idx = idx + 1 === len ? 0 : idx + 1;
  }
  const filt = body.map(([f, q, db]) => bq('pk', f, q, sr, db));
  filter(out, bq('hp', Math.max(35, f0 * 0.6), 0.7, sr), ...filt);
  const L = out, R = new Float32Array(n), d = Math.round(sr * 0.0007);
  for (let i = 0; i < n; i++) R[i] = i >= d ? out[i - d] * 0.85 + out[i] * 0.15 : out[i] * 0.15;
  return { chans: level(fadeEnds([L, R], sr, 0.8, 250), 0.15) };
}
const nylon = (m, sr) => string(m, sr, { bright: 2600, sustain: lerp(4.2, 1.4, (m - 36) / 52), pos: 0.21, seed: 3, dur: lerp(5, 2.2, (m - 36) / 52), body: [[102, 4, 6], [204, 3, 5], [410, 2, 2], [2600, 1, -4]] });
const harp = (m, sr) => string(m, sr, { bright: 3600, sustain: lerp(7.5, 2, (m - 36) / 60), pos: 0.42, seed: 5, dur: lerp(6.5, 2.4, (m - 36) / 60), body: [[240, 1.4, 3], [3200, 0.9, -5]] });
const upright = (m, sr) => string(m, sr, { bright: 900, sustain: 3.4, pos: 0.3, seed: 9, dur: 3.6, body: [[62, 2.4, 4], [98, 3, 5], [210, 2, 3], [900, 1, -3]] });

const bassguitar = (m, sr) => string(m, sr, { bright: 1700, sustain: 3.8, pos: 0.16, seed: 11, dur: 3.2, body: [[84, 2, 4], [160, 2, 3], [760, 1.4, 3], [2400, 1, 1]] });
const eguitar = (m, sr) => string(m, sr, { bright: 5200, sustain: lerp(4.6, 1.8, (m - 36) / 52), pos: 0.13, seed: 13, dur: lerp(4, 2, (m - 36) / 52), body: [[180, 1.6, 2], [900, 1.2, -2], [2600, 1.4, 5], [4200, 1, 2]] });
// The same guitar into a small amp turned right up.
function overdrive(m, sr) {
  const { chans } = string(m, sr, { bright: 4200, sustain: 9, pos: 0.18, seed: 15, dur: 4, body: [[140, 1.4, -4], [820, 1.2, 4]] });
  const out = chans.map((b) => { const x = b.map((v) => Math.tanh(v * 22) * 0.6 + Math.tanh(v * 6 + 0.12) * 0.3); return filter(x, bq('hp', 90, 0.7, sr), bq('pk', 1900, 1, sr, 4), bq('lp', 4600, 0.8, sr), bq('lp', 5600, 0.7, sr)) || x; });
  return { chans: level(fadeEnds(out, sr, 0.8, 120), 0.14) };
}

function bells(m, sr) {
  const f0 = hz(m), rand = rng(m + 31), n = Math.round(4.8 * sr), parts = [];
  for (const [r, a, t] of [[1, 1, 4.6], [2.001, 0.16, 2.2], [3.98, 0.34, 1.5], [6.7, 0.05, 0.6], [9.9, 0.09, 0.42]]) for (const d of [-1, 1])
    parts.push({ f: f0 * r * 2 ** (d * 0.9 / 1200), a: a * 0.5, t60: t * lerp(1.25, 0.7, (m - 48) / 48), pan: d * (0.25 + rand() * 0.4), ph: 0 });
  return { chans: level(fadeEnds(decayingPartials(n, sr, parts), sr, 1.5, 300), 0.13) };
}

// --- bowed, blown, sung, swelling ----------------------------------------------------------------
// Band-limited saw that takes a new frequency every sample.



function section(m, sr, { players, spread, vib, body, air, dur, start, fade, seed, rms, slope }) {
  const f0 = hz(m), n = Math.round(dur * sr), L = new Float32Array(n), R = new Float32Array(n), rand = rng(m * 17 + seed);
  for (let v = 0; v < players; v++) {
    const osc = saw().seed(rand()), wob = drift(rand, sr, 1.6), amp = drift(rand, sr, 2.3), rate = lerp(vib.rate[0], vib.rate[1], rand());
    const depth = vib.depth * lerp(0.6, 1.25, rand()), det = players === 1 ? 0 : (v / (players - 1) - 0.5) * 2 * spread + (rand() - 0.5) * 2, ph = rand() * TAU;
    const pan = players === 1 ? 0 : (v / (players - 1) - 0.5) * 1.5, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (let i = 0; i < n; i++) {
      const t = i / sr, on = vib.delay ? Math.min(1, Math.max(0, (t - vib.delay) / 0.7)) : 1;
      const c = det + depth * on * Math.sin(ph + TAU * rate * t) + wob() * 4;
      const s = osc.run(f0 * (1 + c * 0.00057779) / sr) * (1 + 0.14 * amp());
      L[i] += s * gl; R[i] += s * gr;
    }
  }
  const noise = [air.map(([f, q]) => bq('bp', typeof f === 'function' ? f(f0) : f, q, sr)), air.map(([f, q]) => bq('bp', typeof f === 'function' ? f(f0) : f, q, sr))];
  const scale = players * 0.5;
  [L, R].forEach((c, ci) => { const wob = drift(rand, sr, 5); for (let i = 0; i < n; i++) { const w = rand() * 2 - 1; let x = 0; noise[ci].forEach((b, k) => { x += b.run(w) * air[k][2]; }); c[i] += x * scale * (1 + 0.4 * wob()); } });
  for (const c of [L, R]) {
    if (body.formants) {
      const bank = body.formants.map(([f, bw, g]) => [bq('bp', f, f / bw, sr), 10 ** (g / 20)]), pre = bq('lp', slope, 0.6, sr);
      for (let i = 0; i < n; i++) { const x = pre.run(c[i]); let y = 0; for (const [b, g] of bank) y += b.run(x) * g; c[i] = y + x * body.dry; }
    } else filter(c, ...body.map(([ty, f, q, g]) => bq(ty, f, q, sr, g)));
    filter(c, bq('hp', f0 * 0.55, 0.7, sr));
  }
  const out = loopable([L, R], sr, start, fade);
  level(out.chans, rms);
  return out;
}
const strings = (m, sr) => section(m, sr, { players: 9, spread: 9, vib: { rate: [4.7, 6.1], depth: 11 }, air: [[2600, 0.8, 0.05]], dur: 7, start: 2.2, fade: 1.6, seed: 1, rms: 0.13, slope: 0,
  body: [['pk', 290, 1.2, 3], ['pk', 480, 1.6, 2], ['pk', 1150, 1.1, -3], ['lp', Math.min(5200, 1300 + hz(m) * 3.2), 0.6, 0], ['lp', 6500, 0.6, 0]] });
const cello = (m, sr) => section(m, sr, { players: 1, spread: 0, vib: { rate: [5.1, 5.4], depth: 17, delay: 0.35 }, air: [[1900, 0.7, 0.09], [420, 1, 0.05]], dur: 6, start: 2.4, fade: 1.4, seed: 2, rms: 0.15, slope: 0,
  body: [['pk', 105, 2.5, 4], ['pk', 185, 2.8, 5], ['pk', 390, 2.4, 4], ['pk', 720, 2.2, -2], ['pk', 1250, 1.8, 3], ['pk', 2300, 2, 3], ['lp', 3300, 0.7, 0], ['lp', 4600, 0.6, 0]] });
const violin = (m, sr) => section(m, sr, { players: 1, spread: 0, vib: { rate: [5.5, 5.9], depth: 21, delay: 0.3 }, air: [[3200, 0.7, 0.06], [900, 1, 0.03]], dur: 6, start: 2.4, fade: 1.4, seed: 4, rms: 0.14, slope: 0,
  body: [['pk', 275, 2.6, 4], ['pk', 460, 2.6, 5], ['pk', 1000, 2, -2], ['pk', 2500, 1.6, 4], ['lp', 5200, 0.7, 0], ['lp', 7000, 0.6, 0]] });
const FORMANT = (m) => { const up = m > 59 ? 1.14 : 1; return m > 72
  ? [[430 * up, 90, 3], [880 * up, 120, -5], [2650, 220, -19], [3400, 260, -24]]
  : [[520 * up, 100, 2], [930 * up, 120, -4], [2550, 200, -17], [3300, 260, -22]]; };
const choir = (m, sr) => section(m, sr, { players: 8, spread: 13, vib: { rate: [4.3, 5.8], depth: 15 }, air: [[1700, 0.6, 0.035], [4200, 0.8, 0.02]], dur: 7.5, start: 2.4, fade: 1.8, seed: 3, rms: 0.13, slope: 1700, body: { formants: FORMANT(m), dry: 0.1 } });

function pad(m, sr) {
  const f0 = hz(m), n = Math.round(9 * sr), rand = rng(m + 91), out = [];
  for (let c = 0; c < 2; c++) {
    const b = new Float32Array(n), move = drift(rand, sr, 0.45), f1 = bq('lp', 1000, 0.7, sr), f2 = bq('lp', 1000, 0.6, sr);
    const v = [-9, -4.5, 0, 4, 8.5].map((d) => ({ o: saw().seed(rand()), d: d + (rand() - 0.5) * 2, w: drift(rand, sr, 0.8) }));
    let ph = 0;
    for (let i = 0; i < n; i++) {
      let x = 0; for (const q of v) x += q.o.run(f0 * (1 + (q.d + q.w() * 3) * 0.00057779) / sr);
      ph += TAU * f0 / sr; x = x * 0.2 + Math.sin(ph) * 0.35;
      const mv = move();
      if (i % 64 === 0) { const fc = Math.min(5200, 620 + f0 * 2.1) * 2 ** (mv * 0.55); f1.set('lp', fc, 0.75, 0, sr); f2.set('lp', fc * 1.4, 0.55, 0, sr); }
      b[i] = f2.run(f1.run(x));
    }
    out.push(b);
  }
  const l = loopable(out, sr, 2.6, 2.2); level(l.chans, 0.13); return l;
}

function glass(m, sr) {
  const f0 = hz(m), n = Math.round(8 * sr), rand = rng(m + 47), out = [new Float32Array(n), new Float32Array(n)];
  for (const [r, a] of [[1, 1], [2.003, 0.2], [2.32, 0.07], [4.25, 0.05], [3.0, 0.07]]) for (let c = 0; c < 2; c++) {
    const sh = drift(rand, sr, 1.4 + r * 0.4), wob = drift(rand, sr, 0.6); let ph = rand() * TAU;
    if (f0 * r > sr * 0.42) continue;
    for (let i = 0; i < n; i++) { ph += TAU * f0 * r * (1 + wob() * 0.0009) / sr; out[c][i] += Math.sin(ph) * a * (0.72 + 0.28 * sh()); }
  }
  const l = loopable(out, sr, 2.4, 2); level(l.chans, 0.11); return l;
}

function organ(m, sr) {
  const f0 = hz(m), n = Math.round(6 * sr), rand = rng(m + 5), bars = [[0.5, 0.55], [1, 1], [1.4983, 0.5], [2, 0.5], [2.9966, 0.22], [4, 0.16], [5.04, 0.05]];
  const out = [new Float32Array(n), new Float32Array(n)], rate = 0.8333;
  for (const [r, a] of bars) { if (f0 * r > 6500) continue; let ph = rand() * TAU; for (let c = 0; c < 2; c++) { let p = ph; for (let i = 0; i < n; i++) {
    const s = Math.sin(TAU * rate * i / sr + c * Math.PI * 0.8);
    p += TAU * f0 * r * (1 + s * 0.0011) / sr; out[c][i] += Math.sin(p) * a * (1 + s * (r > 1.9 ? 0.26 : 0.1));
  } } }
  for (const c of out) for (let i = 0; i < n; i++) { const x = c[i] * 0.42; c[i] = Math.tanh(x + 0.08 * x * x); }
  const l = loopable(out, sr, 2.4, 1.2); level(l.chans, 0.12); return l;
}

function flute(m, sr) {
  const f0 = hz(m), n = Math.round(5.5 * sr), rand = rng(m + 77), L = new Float32Array(n), R = new Float32Array(n);
  const dr = drift(rand, sr, 2), ad = drift(rand, sr, 3.1), bp = bq('bp', f0 * 1.02, 6, sr), hi = bq('bp', Math.min(5200, f0 * 3.2), 0.9, sr);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, on = Math.min(1, Math.max(0, (t - 0.3) / 0.8)), v = Math.sin(TAU * 4.9 * t);
    ph += TAU * f0 * (1 + (v * 7 * on + dr() * 4) * 0.00057779) / sr;
    const am = 1 + 0.09 * v * on + 0.1 * ad(), w = rand() * 2 - 1, puff = 1 + 2.4 * Math.exp(-t * 16);
    const x = am * (Math.sin(ph) + 0.24 * am * Math.sin(2 * ph + 0.4) + 0.11 * am * Math.sin(3 * ph) + 0.03 * Math.sin(4 * ph)) + (bp.run(w) * 0.5 + hi.run(w) * 0.09) * puff;
    L[i] = x; R[i] = x * 0.94 + hi.y1 * 0.05;
  }
  const l = loopable([L, R], sr, 2.2, 1.2); level(l.chans, 0.14); return l;
}

// A synth with a human throat: rounder than a saw, sadder than a sine. It plays her line by default.
function hum(m, sr) {
  const f0 = hz(m), n = Math.round(6 * sr), rand = rng(m + 101), out = [];
  for (let c = 0; c < 2; c++) {
    const b = new Float32Array(n), d1 = drift(rand, sr, 1.1), d2 = drift(rand, sr, 0.9); let p = rand() * 0.1, q = rand();
    const lp = bq('lp', Math.min(4200, 900 + f0 * 2.2), 0.8, sr), o = saw().seed(rand());
    for (let i = 0; i < n; i++) {
      p += f0 * (1 + (d1() * 3 - 2) * 0.00057779) / sr; q += f0 * (1 + (d2() * 3 + 3) * 0.00057779) / sr;
      const tri = 1 - 4 * Math.abs(((q % 1) + 1) % 1 - 0.5);
      b[i] = lp.run(Math.sin(TAU * p) * 0.7 + tri * 0.45 + o.run(f0 / sr) * 0.16);
    }
    out.push(b);
  }
  const l = loopable(out, sr, 2.2, 1.4); level(l.chans, 0.14); return l;
}

// --- low end -------------------------------------------------------------------------------------
function sub(m, sr) {
  const f0 = hz(m), n = Math.round(5 * sr), b = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * f0 / sr; const e = 0.72 + 0.28 * Math.exp(-t * 5); b[i] = Math.tanh(1.5 * e * (Math.sin(p) + 0.34 * Math.sin(2 * p) + 0.24 * Math.sin(3 * p) + 0.14 * Math.sin(4 * p) + 0.08 * Math.sin(5 * p) + 0.04 * Math.sin(6 * p))) * 0.8; }
  const l = loopable([b, Float32Array.from(b)], sr, 2.4, 0.8); level(l.chans, 0.2); return l;
}
function synthbass(m, sr) {
  const f0 = hz(m), n = Math.round(1.6 * sr), b = new Float32Array(n), o = saw().seed(0.1), f = bq('lp', 500, 1.6, sr), g = bq('lp', 900, 0.6, sr); let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; if (i % 32 === 0) { const c = 130 + f0 * 1.5 + 1500 * Math.exp(-t * 13); f.set('lp', c, 1.7, 0, sr); g.set('lp', c * 1.6, 0.6, 0, sr); }
    p += TAU * f0 / sr; b[i] = Math.tanh(1.6 * (g.run(f.run(o.run(f0 / sr))) * 0.8 + Math.sin(p) * 0.6)) * Math.exp(-t * 1.6);
  }
  return { chans: level(fadeEnds([b, Float32Array.from(b)], sr, 1.5, 120), 0.2) };
}

// --- drums ---------------------------------------------------------------------------------------
const mono = (b, sr, rms, inMs = 0.3, out = 20) => ({ chans: level(fadeEnds([b], sr, inMs, out), rms, 0.95, Math.round(sr * 0.06)) });
function drum(name, v, sr) {
  const rand = rng(name.length * 31 + v * 7 + name.charCodeAt(0)), N = (s) => new Float32Array(Math.round(s * sr)), noise = () => rand() * 2 - 1;
  const sweep = (b, hi, lo, bend, decay, amp = 1) => { let p = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; p += TAU * (lo + (hi - lo) * Math.exp(-t * bend)) / sr; b[i] += Math.sin(p) * Math.exp(-t * decay) * amp; } return b; };
  const metal = (b, base, decay, hpf) => { const h = bq('hp', hpf, 0.8, sr), h2 = bq('hp', hpf, 0.7, sr), r = [2, 3.01, 4.16, 5.43, 6.79, 8.21].map((x) => x * base * lerp(0.99, 1.01, rand())), p = r.map(() => rand());
    for (let i = 0; i < b.length; i++) { let x = 0; r.forEach((f, k) => { p[k] += f / sr; x += (p[k] % 1) < 0.5 ? 1 : -1; }); b[i] += h2.run(h.run(x / 6 + noise() * 0.5)) * Math.exp(-i / sr * decay); } return b; };
  switch (name) {
    case 'softkick': { const b = sweep(N(0.6), 96, 47, 32, 8.5), lp = bq('lp', 700, 0.7, sr); for (let i = 0; i < b.length; i++) b[i] = lp.run(Math.tanh(b[i] * 1.2) + noise() * 0.18 * Math.exp(-i / sr * 150)); return mono(b, sr, 0.42, 1.5, 60); }
    case 'kick': { const b = sweep(N(0.5), 175, 50, 46, 8); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.9) + noise() * 0.12 * Math.exp(-i / sr * 260); return mono(b, sr, 0.46, 0.4, 50); }
    // Small speakers play almost nothing under 150 Hz, so the beat needs a chest above that as well as the thump.
    case 'heart': { const b = sweep(N(0.5), 78, 44, 20, 10), c = sweep(N(0.5), 210, 128, 26, 17, 0.62), lp = bq('lp', 420, 0.7, sr); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(1.7 * b[i]) * 0.72 + c[i] + noise() * 0.1 * Math.exp(-i / sr * 60); filter(b, lp); return mono(b, sr, 0.4, 5, 60); }
    case 'brush': { const b = N(0.34), f = bq('bp', 2300 + v * 160, 0.5, sr), h = bq('hp', 500, 0.7, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = h.run(f.run(noise())) * (Math.exp(-t * 22) + 0.35 * Math.exp(-((t - 0.05) ** 2) / 0.0016)); } sweep(b, 220, 185, 40, 34, 0.12); return mono(b, sr, 0.2, 2, 60); }
    case 'snare': { const b = N(0.36), h = bq('hp', 1300, 0.7, sr), l = bq('lp', 8200, 0.7, sr); for (let i = 0; i < b.length; i++) b[i] = l.run(h.run(noise())) * 0.75 * Math.exp(-i / sr * 19); sweep(b, 250, 188, 60, 23, 0.55); sweep(b, 420, 334, 60, 30, 0.22); return mono(b, sr, 0.3); }
    case 'rim': { const b = N(0.12), f = bq('bp', 1720 + v * 30, 5, sr); for (let i = 0; i < b.length; i++) b[i] = f.run(i < sr * 0.0012 ? noise() * 6 : 0) + Math.sin(TAU * 480 * i / sr) * Math.exp(-i / sr * 90) * 0.18; return mono(b, sr, 0.2); }
    case 'clap': { const b = N(0.4), f = bq('bp', 1350, 1.1, sr), h = bq('hp', 700, 0.7, sr), at = [0, 0.011 + rand() * 0.002, 0.023, 0.034]; for (let i = 0; i < b.length; i++) { const t = i / sr; let e = 0; at.forEach((a, k) => { if (t >= a) e = Math.max(e, k === 3 ? Math.exp(-(t - a) * 17) : Math.exp(-(t - a) * 190)); }); b[i] = h.run(f.run(noise()) + noise() * 0.12) * e; } return mono(b, sr, 0.27); }
    case 'hat': return mono(metal(N(0.12), 205 + v * 3, 52, 6800), sr, 0.12);
    case 'openhat': return mono(metal(N(0.55), 205, 8.5, 6200), sr, 0.12, 0.3, 90);
    case 'ride': { const b = metal(N(1.5), 262, 3.2, 4200), pk = bq('bp', 3100, 7, sr); for (let i = 0; i < b.length; i++) b[i] += pk.run(i < 40 ? noise() * 3 : 0) * 0.5; return mono(b, sr, 0.08, 0.3, 300); }
    case 'shaker': { const b = N(0.16), f = bq('bp', 6100 + v * 250, 0.9, sr), h = bq('hp', 3200, 0.7, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] = h.run(f.run(noise())) * Math.min(1, t / 0.028) * Math.exp(-Math.max(0, t - 0.028) * 38); } return mono(b, sr, 0.12, 2); }
    case 'tamb': { const b = metal(N(0.3), 330, 15, 7200); return mono(b, sr, 0.11, 1, 60); }
    case 'hand': case 'handlow': { const lo = name === 'handlow' ? 98 : 172, b = N(0.55); [[1, 1, 8.5], [1.59, 0.42, 15], [2.14, 0.22, 22], [2.65, 0.1, 30]].forEach(([r, a, d]) => sweep(b, lo * r * 1.14, lo * r, 30, d, a)); const f = bq('bp', 1500, 0.8, sr); for (let i = 0; i < b.length; i++) b[i] += f.run(noise()) * 0.3 * Math.exp(-i / sr * 95); return mono(b, sr, 0.3, 0.5, 60); }
    case 'slap': { const b = N(0.2), f = bq('bp', 950, 1.4, sr); sweep(b, 330, 290, 30, 30, 0.5); for (let i = 0; i < b.length; i++) b[i] += f.run(noise()) * Math.exp(-i / sr * 60); return mono(b, sr, 0.26); }
    case 'swell': { const b = metal(N(2.6), 240, 0.0, 3600); for (let i = 0; i < b.length; i++) { const t = i / b.length; b[i] *= t ** 2.6; } return mono(b, sr, 0.1, 200, 90); }
    default: throw new Error(name);
  }
}

// --- the air around it ---------------------------------------------------------------------------
function air(name, sr) {
  const dur = 14, n = dur * sr, rand = rng(name.length * 101 + name.charCodeAt(1)), out = [new Float32Array(n), new Float32Array(n)], noise = () => rand() * 2 - 1;
  const bed = (lo, hi, amp, mod) => out.forEach((b) => { const h = bq('hp', lo, 0.6, sr), l = bq('lp', hi, 0.6, sr), l2 = bq('lp', hi, 0.6, sr); for (let i = 0; i < n; i++) b[i] += l2.run(l.run(h.run(noise()))) * amp * (mod ? mod(i / sr) : 1); });
  const drops = (rate, make) => { for (let t = 0; t < dur - 1; t += -Math.log(1 - rand()) / rate) make(t, rand() * 1.8 - 0.9); };
  const put = (t, pan, len, fn) => { const s = Math.floor(t * sr), gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < len * sr && s + i < n; i++) { const x = fn(i / sr); out[0][s + i] += x * gl; out[1][s + i] += x * gr; } };
  if (name === 'rain') { bed(500, 7000, 0.12); bed(90, 420, 0.1); drops(55, (t, p) => { const f = 1500 + rand() * 4200, a = 0.015 + rand() ** 4 * 0.2; put(t, p, 0.03, (x) => Math.sin(TAU * f * (1 + x * 9) * x) * Math.exp(-x * 230) * a); }); }
  if (name === 'ocean') { const w = (t, o) => { const p = ((t + o) % 7) / 7; return 0.12 + 0.88 * (p < 0.4 ? (p / 0.4) ** 2 : ((1 - p) / 0.6) ** 1.6); }; bed(60, 520, 0.8, (t) => w(t, 0)); bed(900, 4200, 0.24, (t) => w(t, 6.2) ** 2); }
  if (name === 'wind') out.forEach((b) => { const f = bq('bp', 400, 3, sr), g = bq('bp', 700, 1.2, sr), m = drift(rand, sr, 0.35), a = drift(rand, sr, 0.5); for (let i = 0; i < n; i++) { const mv = m(), av = a(); if (i % 64 === 0) { f.set('bp', 420 * 2 ** (mv * 0.8), 3.4, 0, sr); g.set('bp', 760 * 2 ** (mv * 0.6), 1.4, 0, sr); } const x = noise(); b[i] = (f.run(x) * 1.6 + g.run(x) * 0.5) * (0.6 + 0.4 * av); } });
  if (name === 'vinyl') { bed(900, 6500, 0.018); bed(30, 120, 0.16); drops(9, (t, p) => { const a = 0.03 + rand() ** 5 * 0.45, d = 900 + rand() * 2500; put(t, p * 0.5, 0.006, (x) => (rand() * 2 - 1) * Math.exp(-x * d) * a); }); }
  if (name === 'night') { bed(200, 1500, 0.03); [[4350, 0.03, 0.62, -0.7], [4780, 0.022, 0.81, 0.6], [3900, 0.016, 1.27, 0.1]].forEach(([f, a, gap, p]) => { for (let t = rand(); t < dur - 1; t += gap * lerp(0.94, 1.06, rand())) for (let k = 0; k < 3; k++) put(t + k * 0.052, p, 0.034, (x) => Math.sin(TAU * f * x) * Math.sin(Math.PI * x / 0.034) * a); }); }
  if (name === 'fire') { bed(40, 260, 0.5); bed(700, 3800, 0.03); drops(16, (t, p) => { const a = rand() ** 4 * 0.6, d = 160 + rand() * 500, f = bq('bp', 900 + rand() * 2600, 1.5, sr); put(t, p * 0.7, 0.03, (x) => f.run(rand() * 2 - 1) * Math.exp(-x * d) * a * 2); }); }
  if (name === 'river') { bed(260, 1900, 0.16, (t) => 0.8 + 0.2 * Math.sin(t * 1.3)); bed(1800, 6500, 0.05); drops(26, (t, p) => { const f = 320 + rand() * 1100, a = 0.03 + rand() ** 3 * 0.14; put(t, p * 0.8, 0.09, (x) => Math.sin(TAU * f * (1 + x * 5) * x) * Math.exp(-x * 42) * Math.min(1, x * 400) * a); }); }
  if (name === 'birds') { bed(300, 2200, 0.012); drops(1.5, (t, p) => { const f = 2300 + rand() * 2300, k = 1 + Math.floor(rand() * 5), a = 0.06 + rand() ** 2 * 0.22, up = rand() < 0.5 ? 1 : -1, w = 0.05 + rand() * 0.09; for (let j = 0; j < k && t + j * w * 1.5 < dur - 0.4; j++) { let ph = 0; put(t + j * w * 1.5, p, w, (x) => { const q = x / w; ph += TAU * f * (1 + up * 0.22 * (q - 0.5) + 0.03 * Math.sin(q * 26)) / sr; return Math.sin(ph) * Math.sin(Math.PI * q) ** 1.4 * a; }); } }); }
  if (name === 'thunder') { bed(30, 130, 0.16, (t) => 0.55 + 0.45 * Math.sin(t * 0.7)); for (const [t0, a, p] of [[0.6, 0.9, -0.3], [5.2, 0.55, 0.4], [9.4, 0.75, 0]]) { const l = bq('lp', 170, 0.7, sr), l2 = bq('lp', 420, 0.7, sr), m = drift(rand, sr, 5); put(t0, p, Math.min(4.2, dur - t0), (x) => (l.run(rand() * 2 - 1) * 5 + l2.run(rand() * 2 - 1) * 0.8 * Math.exp(-x * 3)) * Math.min(1, x * 9) * Math.exp(-x * 1.05) * (0.7 + 0.5 * m()) * a); } }
  if (name === 'chimes') { const notes = [1174.7, 1318.5, 1568, 1760, 2093, 2349.3]; drops(1.7, (t, p) => { const f = notes[Math.floor(rand() * 6)], a = 0.05 + rand() ** 2 * 0.2; put(t, p * 0.8, 2.6, (x) => (Math.sin(TAU * f * x) + 0.45 * Math.sin(TAU * f * 2.76 * x) * Math.exp(-x * 5) + 0.2 * Math.sin(TAU * f * 5.4 * x) * Math.exp(-x * 11)) * Math.exp(-x * 1.7) * Math.min(1, x * 900) * a); }); }
  const l = loopable(out, sr, 2.4, 2); level(l.chans, 0.07, 0.8, sr * 2); return l;
}

// --- the catalogue -------------------------------------------------------------------------------
const zones = (lo, hi, step) => { const z = []; for (let m = lo; m <= hi; m += step) z.push(m); return z; };
export const INSTRUMENTS = {
  felt: { make: felt, zones: zones(29, 97, 4), kind: 'struck' }, tine: { make: tine, zones: zones(29, 97, 4), kind: 'struck' },
  nylon: { make: nylon, zones: zones(37, 89, 4), kind: 'struck' }, harp: { make: harp, zones: zones(37, 97, 4), kind: 'struck' },
  bells: { make: bells, zones: zones(49, 97, 6), kind: 'struck' }, strings: { make: strings, zones: zones(33, 93, 4), kind: 'held' },
  cello: { make: cello, zones: zones(33, 81, 3), kind: 'held' }, choir: { make: choir, zones: zones(41, 86, 3), kind: 'held' },
  pad: { make: pad, zones: zones(33, 93, 5), kind: 'held' }, glass: { make: glass, zones: zones(45, 97, 5), kind: 'held' },
  organ: { make: organ, zones: zones(33, 93, 5), kind: 'held' }, flute: { make: flute, zones: zones(52, 94, 3), kind: 'held' },
  hum: { make: hum, zones: zones(41, 93, 4), kind: 'held' }, sub: { make: sub, zones: zones(24, 54, 5), kind: 'held' },
  bassguitar: { make: bassguitar, zones: zones(26, 58, 4), kind: 'struck' }, eguitar: { make: eguitar, zones: zones(38, 88, 5), kind: 'struck' }, overdrive: { make: overdrive, zones: zones(38, 86, 5), kind: 'struck' }, violin: { make: violin, zones: zones(54, 94, 4), kind: 'held' },
  upright: { make: upright, zones: zones(26, 56, 3), kind: 'struck' }, synthbass: { make: synthbass, zones: zones(26, 56, 3), kind: 'struck' },
};
// The recipes join the hand-built instruments, and a sound made from her words is looked up the same way.
const fromRecipe = (r) => ({ make: (m, sr) => cook(r, m, sr), zones: zones(...r.low, r.step), kind: r.held ? 'held' : 'struck', wob: r.wob });
for (const [name, r] of Object.entries(RECIPES)) INSTRUMENTS[name] = fromRecipe(r);
export const instrument = (name) => INSTRUMENTS[name] || (isMade(name) ? (INSTRUMENTS[name] = fromRecipe(recipeOf(name))) : null);
export const PLAYED = ['softkick', 'kick', 'heart', 'brush', 'snare', 'rim', 'clap', 'hat', 'openhat', 'ride', 'shaker', 'tamb', 'hand', 'handlow', 'slap', 'swell'];
export const DRUMS = [...PLAYED, ...MACHINES];
export const AIRS = ['rain', 'ocean', 'wind', 'vinyl', 'night', 'fire', 'river', 'birds', 'thunder', 'chimes'];
export const VARIANTS = 3;

export function render(kind, name, sr) {
  if (kind === 'inst') return instrument(name).zones.map((m) => ({ midi: m, ...instrument(name).make(m, sr) }));
  if (kind === 'drum' && MACHINES.includes(name)) return [machine(name, sr)];
  if (kind === 'drum') return Array.from({ length: name === 'swell' ? 1 : VARIANTS }, (_, v) => drum(name, v, sr));
  return [air(name, sr)];
}

// A room built from noise that darkens as it fades, with a few early walls. Decorrelated left and right.
export function impulse(sr, seconds, dark, pre, seed) {
  const n = Math.round((seconds + pre) * sr), rand = rng(seed), out = [];
  for (let c = 0; c < 2; c++) {
    const b = new Float32Array(n), bands = [[80, 350, 1.12], [350, 1400, 1], [1400, 5200, dark], [5200, 13000, dark * 0.5]];
    for (const [lo, hi, k] of bands) {
      const h = bq('hp', lo, 0.6, sr), l = bq('lp', hi, 0.6, sr), d = 6.91 / (seconds * k);
      for (let i = 0; i < n; i++) { const t = i / sr - pre, x = l.run(h.run(rand() * 2 - 1)); if (t > 0) b[i] += x * Math.exp(-t * d) * Math.min(1, t / (0.012 + seconds * 0.012)); }
    }
    for (let k = 0; k < 9; k++) { const at = Math.floor((pre + 0.004 + rand() * 0.055) * sr); b[at] += (rand() < 0.5 ? -1 : 1) * 0.5 * (1 - k / 12); }
    out.push(b);
  }
  let e = 0; for (const c of out) for (let i = 0; i < n; i++) e += c[i] * c[i];
  const g = 1 / Math.sqrt(e / 2); for (const c of out) for (let i = 0; i < n; i++) c[i] *= g;
  return out;
}

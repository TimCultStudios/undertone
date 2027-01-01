// The small tools every sound is built from: tuned noise, filters, levels, loops.

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;

// --- filters -------------------------------------------------------------------------------------
export class Biquad {
  constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  set(type, f, q, g, sr) {
    const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { const A = 10 ** (g / 40); b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
export const bq = (type, f, q, sr, g = 0) => new Biquad().set(type, f, q, g, sr);
export function filter(buf, ...stages) { for (let i = 0; i < buf.length; i++) { let x = buf[i]; for (const s of stages) x = s.run(x); buf[i] = x; } return buf; }

// --- finishing -----------------------------------------------------------------------------------
export function level(chans, rms, ceiling = 0.92, window = 0, sr = 48000) {
  let peak = 0, best = 0;
  const n = chans[0].length, w = Math.min(n, window || Math.round(sr * 0.4));
  let acc = 0;
  for (let i = 0; i < n; i++) {
    for (const c of chans) { const a = Math.abs(c[i]); if (a > peak) peak = a; acc += c[i] * c[i]; if (i >= w) acc -= c[i - w] * c[i - w]; }
    if (i >= w - 1 && acc > best) best = acc;
  }
  const r = Math.sqrt(best / (w * chans.length)) || 1;
  const g = Math.min(rms / r, ceiling / (peak || 1));
  for (const c of chans) for (let i = 0; i < n; i++) c[i] *= g;
  return chans;
}
export function fadeEnds(chans, sr, inMs, outMs) {
  const a = Math.max(1, Math.round(inMs * sr / 1000)), z = Math.max(1, Math.round(outMs * sr / 1000)), n = chans[0].length;
  for (const c of chans) {
    for (let i = 0; i < a && i < n; i++) c[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
    for (let i = 0; i < z && i < n; i++) c[n - 1 - i] *= i / z;
  }
  return chans;
}
// Equal-power crossfade so [loopStart, loopEnd) repeats without a seam.
export function loopable(chans, sr, startSec, fadeSec) {
  const n = chans[0].length, s = Math.round(startSec * sr), f = Math.round(fadeSec * sr), end = n - 1;
  for (const c of chans) for (let i = 0; i < f; i++) {
    const t = i / f, a = Math.cos(t * Math.PI / 2), b = Math.sin(t * Math.PI / 2);
    c[end - f + i] = c[end - f + i] * a + c[s - f + i] * b;
  }
  return { chans, loop: [s / sr, end / sr] };
}

// --- struck and plucked --------------------------------------------------------------------------
export function decayingPartials(n, sr, parts) {
  const L = new Float32Array(n), R = new Float32Array(n);
  for (const p of parts) {
    if (p.f > sr * 0.42) continue;
    const w = TAU * p.f / sr, r = Math.exp(-6.91 / (p.t60 * sr)), k = 2 * r * Math.cos(w), r2 = r * r;
    let y1 = p.a * Math.sin(p.ph || 0), y2 = p.a * Math.sin((p.ph || 0) - w) / r;
    const gl = Math.cos((p.pan + 1) * Math.PI / 4), gr = Math.sin((p.pan + 1) * Math.PI / 4);
    const stop = Math.min(n, Math.round(p.t60 * 1.6 * sr));
    for (let i = 0; i < stop; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; L[i] += y * gl; R[i] += y * gr; }
  }
  return [L, R];
}

// A saw wave with its corners rounded, so it never sounds like a cheap toy.
export const saw = () => { let p = Math.random(); return { seed(x) { p = x; return this; }, run(dt) {
  p += dt; if (p >= 1) p -= 1;
  let v = 2 * p - 1;
  if (p < dt) { const t = p / dt; v -= t + t - t * t - 1; } else if (p > 1 - dt) { const t = (p - 1) / dt; v -= t * t + t + t + 1; }
  return v;
} }; };
// Slow random drift between -1 and 1: hands and lungs are never steady.
export function drift(rand, sr, rate) { let a = rand() * 2 - 1, b = rand() * 2 - 1, i = 0; const n = Math.max(1, Math.round(sr / rate)); return () => {
  if (i >= n) { a = b; b = rand() * 2 - 1; i = 0; }
  const t = i++ / n, s = t * t * (3 - 2 * t); return a + (b - a) * s;
}; }

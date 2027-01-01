// Pitch by the McLeod method: how well does the sound line up with itself, shifted? Good at voices, honest about breath.
export class Pitch {
  constructor(sr, { size = 1024, lo = 65, hi = 1100 } = {}) { this.sr = sr; this.size = size; this.min = Math.max(2, Math.floor(sr / hi)); this.max = Math.min(size - 2, Math.ceil(sr / lo)); this.n = new Float32Array(this.max + 2); }
  // x: at least size samples. Returns { f, clear } with f = 0 when there is no pitch.
  find(x) {
    const { n, size, max, min } = this; let e = 0; for (let i = 0; i < size; i++) e += x[i] * x[i];
    if (e / size < 1e-8) return { f: 0, clear: 0 };
    let m = 2 * e;
    for (let t = 0; t <= max; t++) { let r = 0; const end = size - t; for (let i = 0; i < end; i++) r += x[i] * x[i + t]; n[t] = m > 0 ? 2 * r / m : 0; const a = x[size - 1 - t], b = x[t]; m -= a * a + b * b; }
    let t = min; while (t < max && n[t] > 0) t++; // walk off the first hill
    const peaks = []; let top = 0;
    while (t < max) { while (t < max && n[t] <= 0) t++; let p = -1, v = 0; while (t < max && n[t] > 0) { if (n[t] > v && n[t] >= n[t - 1] && n[t] >= n[t + 1]) { v = n[t]; p = t; } t++; } if (p > 0) { peaks.push([p, v]); if (v > top) top = v; } }
    const hit = peaks.find(([, v]) => v >= top * 0.88); if (!hit) return { f: 0, clear: 0 };
    const [p] = hit, a = n[p - 1], b = n[p], c = n[p + 1], d = a - 2 * b + c, sh = d ? 0.5 * (a - c) / d : 0;
    return { f: this.sr / (p + sh), clear: Math.min(1, b - 0.25 * (a - c) * sh) };
  }
}
export const toMidi = (f) => 69 + 12 * Math.log2(f / 440);

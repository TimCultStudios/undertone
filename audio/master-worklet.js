// Last thing before the speakers: a look-ahead limiter, and the tape that is always rolling.
class Master extends AudioWorkletProcessor {
  constructor(o) { super(); this.n = Math.round(sampleRate * 0.004); this.d = [new Float32Array(this.n), new Float32Array(this.n)]; this.i = 0; this.env = 0; this.g = 1; this.rel = Math.exp(-1 / (sampleRate * 0.16)); this.at = 1 - Math.exp(-1 / (this.n * 0.3)); this.tape = o.processorOptions?.tape !== false; this.k = 0; this.fresh(); this.auto = o.processorOptions?.auto !== false; this.goal = -17; this.lift = 0; this.gain = 0.7; this.pow = 0; this.age = 0; this.hx = 0; this.hy = 0; this.port.onmessage = ({ data }) => { if (data.goal != null) this.goal = data.goal; if (data.hold != null) { this.hold = data.hold; if (!data.hold) this.rest = 1.2; } if (data.again) { this.pow = 0; this.age = 0; } }; }
  // An engineer's hand on the fader: slow, gentle, and lets quiet songs stay quieter than loud ones.
  ride(L, R, n) {
    if (!L) return; let e = 0; for (let s = 0; s < n; s++) { const m = (L[s] + R[s]) * 0.5; this.hy = 0.985 * (this.hy + m - this.hx); this.hx = m; e += this.hy * this.hy; } e /= n; const dt = n / sampleRate; if (this.rest > 0) { this.rest -= dt; return; } if (e < 1e-6 || this.hold) return;
    this.age += dt; this.pow += (e - this.pow) * Math.min(1, dt / Math.min(2.4, Math.max(0.12, this.age * 0.5))); const want = Math.max(-11, Math.min(10, this.goal - 10 * Math.log10(this.pow + 1e-9))), step = (want < this.lift ? 5 : this.age < 3 ? 6 : 1) * dt; this.lift += Math.max(-step, Math.min(step, want - this.lift)); this.gain = 10 ** (this.lift / 20);
  }
  fresh() { this.out = new Int16Array(8192); this.k = 0; this.sum = 0; }
  process([x, ring], [y]) {
    // The strings that answer her voice come in beside the fader, softly capped, so they never push the song down.
    const V = ring?.[0], W = ring?.[1] || V, cap = 0.16, L = x[0], R = x[1] || x[0], yl = y[0], yr = y[1] || y[0], C = 0.89, g0 = this.gain; if (this.auto) this.ride(L, R, yl.length); else this.gain = 1; const dg = (this.gain - g0) / yl.length;
    for (let s = 0; s < yl.length; s++) {
      const q = g0 + dg * s, l = (L ? L[s] * q : 0) + (V ? cap * Math.tanh(V[s] / cap) : 0), r = (R ? R[s] * q : 0) + (W ? cap * Math.tanh(W[s] / cap) : 0), p = Math.max(Math.abs(l), Math.abs(r)); this.env = Math.max(p, this.env * this.rel);
      const want = this.env > C ? C / this.env : 1; this.g += (want - this.g) * (want < this.g ? this.at : 0.0004);
      const i = this.i, a = this.d[0][i] * this.g, b = this.d[1][i] * this.g; this.d[0][i] = l; this.d[1][i] = r; this.i = (i + 1) % this.n;
      yl[s] = Math.max(-0.97, Math.min(0.97, a)); if (y[1]) yr[s] = Math.max(-0.97, Math.min(0.97, b));
      if (this.tape) { this.out[this.k++] = yl[s] * 32767; this.out[this.k++] = yr[s] * 32767; this.sum += a * a + b * b; if (this.k === 8192) { this.port.postMessage({ pcm: this.out, rms: Math.sqrt(this.sum / 8192), t: currentTime }, [this.out.buffer]); this.fresh(); } }
    }
    return true;
  }
}
registerProcessor('master', Master);

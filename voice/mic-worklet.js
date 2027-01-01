// A quiet voice is brought up before the recogniser hears it. Her own take and the levels are left alone.
// Her voice arrives here first: pitch and loudness every 11 ms, speech-rate audio for the words, and the raw take.
import { Pitch, toMidi } from './pitch.js';
const lowpass = (n, fc) => { const h = new Float32Array(n), c = (n - 1) / 2; let s = 0; for (let i = 0; i < n; i++) { const x = i - c, w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (n - 1)); h[i] = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * w; s += h[i]; } return h.map((v) => v / s); };
class Down { constructor(k, taps) { this.k = k; this.h = lowpass(taps, 0.44 / k); this.z = new Float32Array(taps); this.i = 0; this.c = 0; } run(x, out) { for (let s = 0; s < x.length; s++) { this.z[this.i] = x[s]; this.i = (this.i + 1) % this.z.length; if (++this.c === this.k) { this.c = 0; let y = 0, j = this.i; for (let t = 0; t < this.h.length; t++) { y += this.h[t] * this.z[j]; if (++j === this.z.length) j = 0; } out(y); } } } }
class Mic extends AudioWorkletProcessor {
  constructor() { super(); const half = Math.round(sampleRate / 24000), third = Math.round(sampleRate / 16000); this.a = new Down(half, 31); this.b = new Down(third, 47); this.p = new Pitch(sampleRate / half); this.w = new Float32Array(1024); this.h = new Float32Array(256); this.hi = 0; this.sp = new Int16Array(800); this.si = 0; this.raw = new Int16Array(2048); this.ri = 0; this.hp = 0; this.px = 0; this.top = 0.03; this.up = 1; }
  process([x]) {
    const m = x[0]; if (!m) return true;
    const c = new Float32Array(m.length); for (let i = 0; i < m.length; i++) { this.hp = 0.993 * (this.hp + m[i] - this.px); this.px = m[i]; c[i] = this.hp; }
    this.a.run(c, (y) => { this.h[this.hi++] = y; if (this.hi === 256) { this.hi = 0; this.w.copyWithin(0, 256); this.w.set(this.h, 768); let e = 0; for (let i = 512; i < 1024; i++) e += this.w[i] ** 2; const v = Math.sqrt(e / 512), r = v > 0.0015 ? this.p.find(this.w) : { f: 0, clear: 0 }; this.port.postMessage({ f: { t: currentTime, v, m: r.clear > 0.8 ? toMidi(r.f) : 0, clear: r.clear } }); } });
    this.b.run(c, (y) => { const a = Math.abs(y); this.top = a > this.top ? this.top + (a - this.top) * 0.05 : Math.max(0.012, this.top * 0.99997); this.up += (Math.min(16, Math.max(1, 0.4 / this.top)) - this.up) * 0.002; this.sp[this.si++] = Math.max(-1, Math.min(1, y * this.up)) * 32767; if (this.si === 800) { this.port.postMessage({ s: this.sp }, [this.sp.buffer]); this.sp = new Int16Array(800); this.si = 0; } });
    for (let i = 0; i < c.length; i++) { this.raw[this.ri++] = Math.max(-1, Math.min(1, c[i])) * 32767; if (this.ri === 2048) { this.port.postMessage({ r: this.raw, t: currentTime + (i + 1) / sampleRate }, [this.raw.buffer]); this.raw = new Int16Array(2048); this.ri = 0; } }
    return true;
  }
}
registerProcessor('mic', Mic);

// Strings nobody plays. They are tuned to the chord and ring only as far as her voice agrees with them.
class Strings extends AudioWorkletProcessor {
  constructor() { super(); this.v = []; this.seed = 1; this.port.onmessage = ({ data }) => { if (data.tune) this.tune(data.tune); if (data.drive) data.drive.forEach((d, i) => { if (this.v[i]) this.v[i].want = d; }); }; }
  tune(ms) { this.v = ms.map((m, i) => { const old = this.v[i]; if (old && old.m === m) return old; const f = 440 * 2 ** ((m - 69) / 12), pan = (i % 2 ? 1 : -1) * (0.25 + 0.6 * i / ms.length); return { m, want: 0, at: 0, gl: Math.cos((pan + 1) * Math.PI / 4), gr: Math.sin((pan + 1) * Math.PI / 4), parts: [1, 2.001, 3.003, 4.007].filter((k) => f * k < 9000).map((k, j) => { const w = 2 * Math.PI * f * k / sampleRate, r = Math.exp(-6.9 / (sampleRate * (4.2 / (1 + j * 0.6)))); return { a: 2 * r * Math.cos(w), b: -r * r, y1: 0, y2: 0, g: Math.sin(w) * [1, 0.5, 0.3, 0.16][j] }; }) }; }); }
  process(_, [y]) {
    const l = y[0], r = y[1] || y[0];
    for (const v of this.v) for (let s = 0; s < l.length; s++) { v.at += (v.want - v.at) * 0.0006; this.seed = (this.seed * 1664525 + 1013904223) | 0; const e = v.at > 1e-5 ? (this.seed / 2147483648) * v.at : 0; let o = 0; for (const p of v.parts) { const q = e * p.g + p.a * p.y1 + p.b * p.y2; p.y2 = p.y1; p.y1 = Math.abs(q) < 1e-12 ? 0 : q; o += q; } l[s] += o * v.gl; if (y[1]) r[s] += o * v.gr; }
    return true;
  }
}
registerProcessor('strings', Strings);

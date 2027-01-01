// How she says it, compared only with how she usually sounds. A whisper and a shout of the same word are not the same song.
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export class Tone {
  constructor() { this.usual = null; }
  read(frames, words = 0) {
    const v = frames.filter((f) => f.v > 0.004), p = v.filter((f) => f.m); if (p.length < 15) return null;
    const m = mean(p.map((f) => f.m)), now = { loud: Math.log2(mean(v.map((f) => f.v)) + 1e-4), high: m, move: Math.sqrt(mean(p.map((f) => (f.m - m) ** 2))), air: 1 - p.length / v.length, pace: words / Math.max(0.4, v.length * 0.0107) }, u = this.usual; this.usual = u ? Object.fromEntries(Object.keys(now).map((k) => [k, u[k] * 0.8 + now[k] * 0.2])) : now; if (!u) return null;
    const c = (x) => Math.max(-1, Math.min(1, x)), loud = c((now.loud - u.loud) / 1.6), high = c((now.high - u.high) / 5), move = c((now.move - u.move) / 2.5), air = c((now.air - u.air) / 0.3), pace = c((now.pace - u.pace) / 2);
    return { energy: loud * 0.12 + pace * 0.07, light: high * 0.05 + move * 0.05, space: -loud * 0.06 + air * 0.06, warmth: air * 0.04, tension: high * loud > 0 ? high * loud * 0.08 : 0, full: loud * 0.06 };
  }
}

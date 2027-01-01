// Turns a recipe into one note, and makes the drum machines.
import { bq, decayingPartials, drift, fadeEnds, hz, lerp, level, loopable, rng, saw, TAU } from './dsp.js';

export function cook(R, m, sr) {
  const f0 = hz(m), n = Math.round((R.len || 1.5) * sr), rand = rng(m * 13 + 7), chans = [];
  if (R.p) {
    const c = decayingPartials(n, sr, R.p.flatMap(([r, a, d]) => (f0 * r > sr * 0.42 ? [] : [-1, 1].map((s) => ({ f: f0 * r * 2 ** (s * 0.8 / 1200), a: a / 2, t60: 6.9 / d * lerp(1.3, 0.7, (m - 40) / 56), pan: s * 0.3, ph: 0 })))));
    c.forEach((b, k) => { const h = bq('bp', Math.min(5000, f0 * 5), 1.2, sr); for (let i = 0; i < n; i++) { const t = i / sr; b[i] = b[i] * (R.trem ? 1 + R.trem[1] * Math.sin(TAU * R.trem[0] * t + k * 1.4) : 1) + (R.click && i < sr * 0.03 ? h.run(rand() * 2 - 1) * R.click * Math.exp(-t * 220) : 0); } });
    return { chans: level(fadeEnds(c, sr, 0.6, 120), R.rms, 0.92, Math.round(sr * 0.3)) };
  }
  const env = R.e || [0.002, 0, 1], wide = R.wide || 0;
  for (let c = 0; c < 2; c++) {
    // One voice when nothing is wide, so the low end stays in the middle.
    if (c && !wide) { chans.push(Float32Array.from(chans[0])); break; }
    const b = new Float32Array(n), os = [];
    for (const [w, semi, a, copies = 1, cents = 0] of R.o) for (let k = 0; k < copies; k++) {
      const u = copies > 1 ? k / (copies - 1) * 2 - 1 : 0, side = 1 - wide * 0.75 * Math.max(0, c ? -u : u), dt = drift(rand, sr, 0.8), x = f0 * 2 ** ((semi + u * cents / 100) / 12);
      if (x < sr * 0.45) os.push({ w, x, a: a / copies ** 0.6 * side, dt, s: saw().seed(rand()), s2: saw().seed(0), p: rand() });
      const o = os.at(-1); if (o && (w === 'square' || w === 'pulse')) { const p = rand(); o.s.seed(p); o.s2.seed((p + (w === 'square' ? 0.5 : 0.28)) % 1); }
    }
    const [ft, lo, hi, fd, q, follow] = R.f || [], F1 = R.f && bq(ft, Math.max(lo, 60), q, sr), F2 = R.f && ft === 'lp' && bq('lp', Math.max(lo, 60), 0.6, sr), key = (f0 / 220) ** (follow || 0), mouth = R.mouth?.map(([f, mq, g]) => [bq('bp', f, mq, sr), g]), dc = bq('hp', 22, 0.7, sr), clk = bq('hp', 1400, 0.7, sr);
    let mp = 0, sp = 0, hold = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, bend = R.bend ? R.bend[0] * Math.exp(-t * R.bend[1]) : 0, vib = R.vib ? R.vib[1] / 100 * Math.min(1, t * 1.6) * Math.sin(TAU * R.vib[0] * t) : 0, k = bend || vib ? 2 ** ((bend + vib) / 12) : 1; let x = 0, pm = 0;
      if (R.fm) { mp += TAU * f0 * R.fm[0] * k / sr; pm = Math.sin(mp) * R.fm[1] * (R.fm[2] ? Math.exp(-t * R.fm[2]) : 0.7 + 0.3 * Math.sin(TAU * 0.5 * t)) * Math.min(1, 1500 / (f0 * R.fm[0])); }
      for (const o of os) {
        const d = o.x * k * (1 + o.dt() * 0.0007) / sr;
        if (o.w === 'saw') x += o.s.run(d * (pm ? Math.max(0, 1 + pm * 0.35) : 1)) * o.a; else if (o.w === 'square' || o.w === 'pulse') x += (o.s.run(d) - o.s2.run(d)) * 0.9 * o.a; else if (o.w === 'noise') x += (rand() * 2 - 1) * o.a * 4;
        else { o.p += d; const p = o.p % 1; x += (o.w === 'tri' ? 1 - 4 * Math.abs(p - 0.5) : Math.sin(TAU * p + pm)) * o.a; }
      }
      if (R.f) { if (fd && i % 24 === 0) { const h = Math.min(sr * 0.42, Math.max(50, (lo + (hi - lo) * Math.exp(-t * fd)) * key)); F1.set(ft, h, q, 0, sr); F2 && F2.set('lp', Math.min(sr * 0.42, h * 1.7), 0.6, 0, sr); } else if (!i) { const h = Math.min(sr * 0.42, Math.max(50, lo * key)); F1.set(ft, h, q, 0, sr); F2 && F2.set('lp', Math.min(sr * 0.42, h * 1.7), 0.6, 0, sr); } x = F1.run(x); if (F2) x = F2.run(x); }
      if (mouth) { let y = 0; for (const [f, g] of mouth) y += f.run(x) * g; x = R.mix ? x * (1 - R.mix * 0.6) + y * R.mix : y * 1.4 + x * 0.12; }
      if (R.click) x += clk.run(rand() * 2 - 1) * R.click * Math.exp(-t * 240);
      x *= Math.min(1, t / env[0]) * (env[2] + (1 - env[2]) * Math.exp(-t * env[1]));
      if (R.trem) x *= 1 + R.trem[1] * Math.sin(TAU * R.trem[0] * t + c * 1.7);
      if (R.sub) { sp += TAU * f0 * k / sr; x += Math.sin(sp) * R.sub * (env[2] + (1 - env[2]) * Math.exp(-t * env[1])); }
      if (R.drive) x = Math.tanh(x * R.drive * 0.8) / Math.min(1.4, R.drive ** 0.4);
      if (R.crush) { if (i % R.crush === 0) hold = Math.round(x * 24) / 24; x = hold; }
      b[i] = dc.run(x);
    }
    chans.push(b);
  }
  if (R.held) { const len = R.len, l = loopable(chans, sr, len * 0.34, len * 0.26); level(l.chans, R.rms); return l; }
  return { chans: level(fadeEnds(chans, sr, 0.8, 90), R.rms, 0.92, Math.round(sr * 0.35)) };
}

// --- drum machines: the same hit every time, which is the point of them.
export const MACHINES = ['kick909', 'kick808', 'hardkick', 'thud', 'snare808', 'snare909', 'trapsnare', 'clap909', 'snap', 'hat909', 'openhat909', 'hat808', 'crash', 'cowbell', 'conga', 'congalow', 'tumba', 'surdo', 'tamborim', 'agogo', 'agogolow', 'tomhigh', 'tomlow', 'blip', 'zap', 'shout', 'cuica', 'logdrum', 'scratch', 'impact', 'riser', 'downer'];
export function machine(name, sr) {
  const rand = rng(name.length * 53 + name.charCodeAt(0) * 7 + name.charCodeAt(1)), N = (s) => new Float32Array(Math.round(s * sr)), noise = () => rand() * 2 - 1;
  const tone = (b, hi, lo, bend, decay, amp = 1, shape = 0) => { let p = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; p += TAU * (lo + (hi - lo) * Math.exp(-t * bend)) / sr; const s = Math.sin(p); b[i] += (shape ? Math.tanh(s * shape) : s) * Math.exp(-t * decay) * amp; } return b; };
  const hiss = (b, type, f, q, decay, amp = 1, hold = 0) => { const h = bq(type, f, q, sr), h2 = bq(type, f, q, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; b[i] += h2.run(h.run(noise())) * Math.exp(-Math.max(0, t - hold) * decay) * amp; } return b; };
  const six = (b, base, decay, hpf, amp = 1, grain = 0.25) => { const h = bq('hp', hpf, 0.9, sr), h2 = bq('hp', hpf, 0.7, sr), r = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523], p = r.map(() => rand()); for (let i = 0; i < b.length; i++) { let x = 0; r.forEach((f, k) => { p[k] += f * base / sr; x += (p[k] % 1) < 0.5 ? 1 : -1; }); b[i] += h2.run(h.run(x / 6 + noise() * grain)) * Math.exp(-i / sr * decay) * amp; } return b; };
  const drive = (b, k) => { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k); return b; }, out = (b, rms, end = 25, win = 0.06) => ({ chans: level(fadeEnds([b], sr, 0.2, end), rms, 0.96, Math.round(sr * win)) });
  switch (name) {
    case 'kick909': return out(hiss(drive(tone(N(0.42), 290, 49, 62, 7.5, 1.1), 2.1), 'hp', 2500, 0.7, 320, 0.4), 0.52, 60);
    case 'kick808': return out(drive(tone(N(1.1), 130, 45, 55, 3.2, 1), 1.7), 0.5, 200, 0.1);
    case 'hardkick': return out(drive(hiss(tone(N(0.4), 420, 52, 40, 6, 1.3), 'bp', 2200, 0.8, 160, 0.7), 7), 0.55, 60);
    case 'thud': return out(drive(tone(N(0.3), 180, 58, 70, 13, 1), 1.5), 0.46, 50);
    case 'snare808': return out(hiss(tone(tone(N(0.28), 260, 180, 60, 20, 0.7), 420, 330, 60, 26, 0.35), 'hp', 1800, 0.7, 20, 0.5), 0.3);
    case 'snare909': return out(drive(hiss(tone(N(0.32), 330, 196, 60, 17, 0.8), 'hp', 1400, 0.6, 14, 0.75), 1.5), 0.34);
    case 'trapsnare': return out(drive(hiss(hiss(tone(N(0.3), 380, 240, 70, 22, 0.8), 'hp', 2600, 0.7, 15, 0.7), 'bp', 1500, 1.4, 60, 0.9), 1.6), 0.34);
    case 'clap909': { const b = N(0.42), f = bq('bp', 1150, 1.4, sr), h = bq('hp', 600, 0.7, sr); for (let i = 0; i < b.length; i++) { const t = i / sr; let e = 0; [0, 0.0095, 0.02, 0.0305].forEach((a, k) => { if (t >= a) e = Math.max(e, Math.exp(-(t - a) * (k === 3 ? 13 : 230))); }); b[i] = h.run(f.run(noise()) * 1.5 + noise() * 0.2) * e; } return out(b, 0.3); }
    case 'snap': return out(hiss(hiss(N(0.16), 'bp', 2300, 3.2, 38, 1.4), 'hp', 5000, 0.7, 210, 0.3), 0.2);
    case 'hat909': return out(six(N(0.09), 520, 58, 7800, 1, 0.7), 0.13);
    case 'hat808': return out(six(N(0.07), 400, 70, 8200, 1, 0.1), 0.12);
    case 'openhat909': return out(six(N(0.42), 520, 8, 7000, 1, 0.7), 0.13, 80);
    case 'crash': return out(six(hiss(N(2.4), 'hp', 4200, 0.6, 2.4, 0.8), 610, 2.1, 3800, 0.8, 0.6), 0.11, 500, 0.4);
    case 'cowbell': { const b = N(0.38), f = bq('bp', 860, 1.6, sr); let p = 0, q = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; p += 562 / sr; q += 845 / sr; b[i] = f.run(((p % 1) < 0.5 ? 1 : -1) + ((q % 1) < 0.5 ? 1 : -1)) * (0.7 * Math.exp(-t * 40) + 0.4 * Math.exp(-t * 11)); } return out(b, 0.24, 60); }
    case 'conga': return out(hiss(tone(tone(N(0.32), 372, 318, 45, 13, 1), 760, 655, 45, 28, 0.3), 'bp', 1900, 1, 130, 0.4), 0.3, 50);
    case 'congalow': return out(hiss(tone(tone(N(0.4), 238, 202, 40, 10, 1), 480, 425, 45, 22, 0.28), 'bp', 1300, 1, 130, 0.35), 0.32, 60);
    case 'tumba': return out(drive(hiss(tone(tone(N(0.3), 300, 176, 34, 11, 1), 520, 390, 40, 24, 0.4), 'bp', 1500, 0.9, 70, 0.5), 1.8), 0.36, 50);
    case 'surdo': return out(drive(tone(tone(N(0.7), 104, 66, 26, 5.5, 1), 210, 150, 26, 14, 0.4), 1.5), 0.42, 90);
    case 'tamborim': return out(hiss(tone(tone(N(0.12), 720, 610, 60, 40, 0.8), 1380, 1240, 60, 55, 0.5), 'hp', 2500, 0.7, 110, 0.35), 0.22);
    case 'agogo': case 'agogolow': { const f = name === 'agogo' ? 1180 : 790; return out(tone(tone(tone(N(0.5), f, f, 1, 9, 1), f * 2.71, f * 2.71, 1, 16, 0.4), f * 5.2, f * 5.2, 1, 34, 0.18), 0.19, 90); }
    case 'tomhigh': return out(drive(tone(N(0.5), 260, 158, 24, 8, 1), 1.3), 0.36, 70);
    case 'tomlow': return out(drive(tone(N(0.6), 170, 96, 20, 7, 1), 1.3), 0.4, 80);
    case 'blip': return out(tone(N(0.09), 1320, 1320, 1, 48, 1, 1.6), 0.16);
    case 'zap': return out(tone(N(0.3), 4800, 110, 26, 9, 1, 2), 0.2, 60);
    // "Ey!" A short shout: a buzzing throat through a mouth that closes.
    case 'shout': { const b = N(0.26), s = saw().seed(0.2), s2 = saw().seed(0.6), a = bq('bp', 560, 6, sr), c = bq('bp', 1850, 8, sr), d = bq('bp', 2700, 8, sr); for (let i = 0; i < b.length; i++) { const t = i / sr, f = 235 * (1 + 0.16 * Math.sin(Math.min(1, t / 0.2) * Math.PI)); if (i % 48 === 0) { a.set('bp', 600 - 900 * t, 6, 0, sr); c.set('bp', 1750 + 1400 * t, 8, 0, sr); } const x = s.run(f / sr) + s2.run(f * 1.012 / sr) * 0.6 + noise() * 0.12; b[i] = Math.tanh((a.run(x) * 1.5 + c.run(x) + d.run(x) * 0.5) * 2.2) * Math.min(1, t / 0.012) * Math.exp(-Math.max(0, t - 0.09) * 20); } return out(b, 0.26, 40); }
    case 'cuica': { const b = N(0.34); let p = 0; for (let i = 0; i < b.length; i++) { const t = i / sr; p += TAU * (430 + 420 * Math.sin(Math.min(1, t / 0.3) * Math.PI)) / sr; b[i] = Math.tanh(1.8 * (Math.sin(p) + 0.35 * Math.sin(2 * p))) * Math.min(1, t / 0.015) * Math.exp(-t * 6); } return out(b, 0.2, 60); }
    case 'logdrum': return out(drive(tone(tone(N(0.7), 150, 74, 22, 5.5, 1), 300, 148, 30, 12, 0.45), 2.2), 0.42, 100);
    case 'scratch': { const b = N(0.22), f = bq('bp', 1200, 2, sr); for (let i = 0; i < b.length; i++) { const t = i / b.length; if (i % 32 === 0) f.set('bp', 500 + 2800 * Math.abs(Math.sin(t * Math.PI * 1.5)), 2.4, 0, sr); b[i] = f.run(noise()) * Math.sin(Math.PI * t); } return out(b, 0.2); }
    case 'impact': return out(hiss(drive(tone(N(2.4), 120, 34, 9, 2, 1.2), 1.6), 'lp', 2600, 0.6, 3.4, 0.5), 0.36, 600, 0.3);
    // Two bars that climb. The player stretches it to fit the song.
    case 'riser': { const b = N(3.75), f = bq('bp', 500, 2, sr), g = bq('hp', 300, 0.7, sr), s = saw().seed(0.3); for (let i = 0; i < b.length; i++) { const x = i / b.length; if (i % 64 === 0) f.set('bp', 350 * 2 ** (x * 4.6), 1.8, 0, sr); b[i] = g.run(f.run(noise() * 1.6 + s.run(110 * 2 ** (x * 2.4) / sr) * 0.7)) * x ** 1.7 * (1 - 0.35 * x * (Math.sin(TAU * i / sr * 128 / 60 * 2 * (x > 0.75 ? 4 : x > 0.5 ? 2 : 1)) > 0 ? 1 : 0)); } return out(b, 0.16, 30, 0.6); }
    case 'downer': { const b = N(3), f = bq('bp', 5000, 1.6, sr); for (let i = 0; i < b.length; i++) { const x = i / b.length; if (i % 64 === 0) f.set('bp', 6500 * 2 ** (-x * 4.6), 1.6, 0, sr); b[i] = f.run(noise()) * (1 - x) ** 1.4; } return out(b, 0.13, 200, 0.5); }
    default: throw new Error(name);
  }
}

// Singing, made from speech. The Mac says the words; this finds every syllable in what it said, holds the vowels for as long as
// the note lasts, leaves the consonants alone, and moves the pitch to the tune. Each period of the voice is lifted out and laid
// down again at its new spacing, which keeps the mouth the same shape while the note changes.
import { Pitch } from '../voice/pitch.js';
import { TAU, bq, drift, filter, level, rng } from './dsp.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), hz = (m) => 440 * 2 ** ((m - 69) / 12), HOP = 0.005;

// --- what was said
export function resample(x, from, to) {
  if (from === to) return Float32Array.from(x); const n = Math.floor(x.length * to / from), out = new Float32Array(n), W = 12, k = from / to, c = Math.min(1, 1 / k), T = 512, tab = new Float32Array(W * T + 2);
  for (let i = 0; i < tab.length; i++) { const u = i / T, w = u < W ? 0.5 + 0.5 * Math.cos(Math.PI * u / W) : 0, a = Math.PI * u * c; tab[i] = (u ? Math.sin(a) / a : 1) * w * c; }
  for (let i = 0; i < n; i++) { const p = i * k, j0 = Math.ceil(p - W), j1 = Math.floor(p + W); let s = 0; for (let j = Math.max(0, j0); j <= Math.min(x.length - 1, j1); j++) { const u = Math.abs(p - j) * T, q = u | 0; s += x[j] * (tab[q] + (tab[q + 1] - tab[q]) * (u - q)); } out[i] = s; } return out;
}
const smooth = (a, r) => a.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) { s += a[j]; n++; } return s / n; });
export function listen(x, sr) {
  const n = Math.floor(x.length / sr / HOP), P = new Pitch(sr, { size: 1024, lo: 62, hi: 480 }), f = new Float32Array(n), body = Float32Array.from(x), hiss = Float32Array.from(x); filter(body, bq('hp', 480, 0.7, sr), bq('lp', 2800, 0.7, sr)); filter(hiss, bq('hp', 4200, 0.7, sr));
  const pow = (s, i) => { let e = 0; const a = Math.max(0, Math.round((i * HOP - 0.008) * sr)), b = Math.min(s.length, Math.round((i * HOP + 0.008) * sr)); for (let j = a; j < b; j++) e += s[j] * s[j]; return e / Math.max(1, b - a); };
  const all = [], son = [], his = [], win = new Float32Array(1024); let top = 1e-9; for (let i = 0; i < n; i++) { all.push(pow(x, i)); son.push(pow(body, i)); his.push(pow(hiss, i)); top = Math.max(top, all[i]); }
  for (let i = 0; i < n; i++) { if (all[i] < top * 2e-4) continue; const a = Math.round(i * HOP * sr) - 512; for (let j = 0; j < 1024; j++) win[j] = x[a + j] || 0; const r = P.find(win); if (r.clear > 0.55 && his[i] < son[i] * 4) f[i] = r.f; }
  // A lone jump of an octave is a mistake, not a voice. And a single frame of voice in a hiss is not one either.
  const real = [...f].filter(Boolean).sort((a, b) => a - b), mid = real[real.length >> 1] || 150; for (let i = 0; i < n; i++) if (f[i]) { if (f[i] > mid * 1.75) f[i] /= 2; else if (f[i] < mid * 0.55) f[i] *= 2; } const g = Float32Array.from(f, (v, i) => { const w = [f[i - 2], f[i - 1], v, f[i + 1], f[i + 2]].filter(Boolean).sort((a, b) => a - b); return w.length >= 3 ? w[w.length >> 1] : 0; });
  return { n, f: g, all, son: smooth(son, 2), top, mid };
}
// The Mac sometimes runs little words together and says only where the group began. Those are taken as one long word.
const plain = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export function groups(words, said, sr) {
  const out = []; let i = 0; for (const s of said) { let left = plain(s.w), n = 0; const from = i; while (i < words.length && left) { const w = plain(words[i][0]); if (!left.startsWith(w)) break; left = left.slice(w.length); n += words[i][1]; i++; } if (i > from) out.push({ n, at: s.at / sr }); }
  const rest = words.slice(i).reduce((a, [, n]) => a + n, 0); if (rest) { if (out.length) out.at(-1).n += rest; else out.push({ n: rest, at: 0 }); } return out;
}
// Where each syllable begins, where its vowel starts and ends, and where it is over. Seconds.
export function syllabify(L, words, secs) {
  const out = [], fl = (t) => Math.round(t / HOP), quiet = L.top * 4e-4;
  words.forEach((w, i) => {
    let a = clamp(fl(w.at), 0, L.n - 2), b = clamp(i + 1 < words.length ? fl(words[i + 1].at) : L.n - 1, a + 1, L.n - 1); while (b > a + 8 && L.all[b - 1] < quiet) b--; while (a < b - 8 && L.all[a] < quiet) a++;
    const N = w.n, loud = (k) => (L.f[k] ? L.son[k] : L.son[k] * 0.08), gap = Math.max(9, Math.round((b - a) / N * 0.3)), tops = []; const order = []; for (let k = a; k < b; k++) { const v = loud(k); let peak = true; for (let j = Math.max(a, k - 4); j <= Math.min(b - 1, k + 4); j++) if (loud(j) > v) { peak = false; break; } if (peak && v > 0) order.push(k); }
    order.sort((p, q) => loud(q) - loud(p)); const floor = loud(order[0] ?? a) * 0.035; for (const k of order) { if (tops.length >= N || loud(k) < floor) break; if (tops.every((t) => Math.abs(t - k) >= gap)) tops.push(k); }
    // Fewer hills than syllables: two have run together, so share the widest stretch between them.
    while (tops.length < N) { tops.sort((p, q) => p - q); let va = a, vb = b; while (va < tops[0] && loud(va) < floor) va++; while (vb > tops.at(-1) + 1 && loud(vb - 1) < floor) vb--; const ends = [va, ...tops, vb]; let at = 0, wide = -1; for (let j = 0; j + 1 < ends.length; j++) { const d = (ends[j + 1] - ends[j]) * (j === 0 || j === ends.length - 2 ? 1 : 0.6); if (d > wide) { wide = d; at = j; } } tops.push(Math.round((ends[at] + ends[at + 1]) / 2)); if (tops.length > 1 && wide < 2) break; }
    while (tops.length < N) tops.push(b - 1); tops.sort((p, q) => p - q);
    const edges = [a]; for (let j = 1; j < N; j++) { let low = tops[j - 1], v = Infinity; for (let k = tops[j - 1]; k <= tops[j]; k++) if (loud(k) < v) { v = loud(k); low = k; } edges.push(v === Infinity || low === tops[j - 1] ? Math.round((tops[j - 1] + tops[j]) / 2) : low); } edges.push(b);
    tops.forEach((t, j) => { const lo = edges[j], hi = Math.max(lo + 2, edges[j + 1]), p = clamp(t, lo, hi - 1), need = loud(p) * 0.22; let s = p, e = p; while (s > lo && loud(s - 1) > need) s--; while (e < hi - 1 && loud(e + 1) > need * 0.8) e++; if (e - s < 6) { s = Math.max(lo, p - 4); e = Math.min(hi - 1, p + 5); } out.push({ a: lo * HOP, va: s * HOP, vb: Math.max(s + 1, e) * HOP, b: hi * HOP, loud: 0 }); });
  });
  for (const s of out) { let e = 0, n = 0; for (let k = Math.round(s.va / HOP); k <= Math.round(s.vb / HOP) && k < L.n; k++) { e += L.all[k]; n++; } s.loud = Math.sqrt(e / Math.max(1, n)); s.b = Math.min(s.b, secs); } return out;
}
// One mark for every time the vocal folds close, so each can be moved on its own.
function marksOf(x, sr, L) {
  const low = Float32Array.from(x); filter(low, bq('lp', 700, 0.6, sr)); const M = [], F = (t) => L.f[clamp(Math.round(t / sr / HOP), 0, L.n - 1)], best = (c, r) => { let p = Math.round(c), v = -Infinity; for (let j = Math.max(0, Math.round(c - r)); j <= Math.min(x.length - 1, Math.round(c + r)); j++) if (low[j] > v) { v = low[j]; p = j; } return p; };
  for (let i = 0; i < L.n; i++) { if (!L.f[i]) continue; let j = i; while (j + 1 < L.n && L.f[j + 1]) j++; const a = i * HOP * sr, b = (j + 1) * HOP * sr; let top = i; for (let k = i; k <= j; k++) if (L.son[k] > L.son[top]) top = k; const mid = best(top * HOP * sr, sr / L.f[top] * 0.55), run = [mid]; for (let p = mid; ;) { const T = sr / (F(p) || L.mid), q = best(p - T, T * 0.18); if (q < a || q >= p) break; run.unshift(q); p = q; } for (let p = mid; ;) { const T = sr / (F(p) || L.mid), q = best(p + T, T * 0.18); if (q >= b || q <= p) break; run.push(q); p = q; } M.push(...run); i = j; } return M;
}

// --- what is sung
// Output time against speech time. The vowel meets the beat, and the consonants in front of it arrive just before.
export function plot(job, S) {
  const first = []; job.words.reduce((a, [, n], i) => (first[i] = a) + n, 0); const segs = [], spb = job.spb, free = job.voice === 'spoken' || job.voice === 'whisper', notes = job.notes.map((n) => ({ ...n, s: S[first[n.w] + n.k], at: n.t * spb, len: n.d * spb })); if (job.natural) loosen(job, notes);
  if (free) { // Said, not sung: a line at a time at its own pace, hurried along only if it would run into the next.
    for (let i = 0; i < notes.length;) { let j = i; while (!notes[j].last) j++; const a = notes[i].s, z = notes[j].s, next = notes[j + 1]?.at ?? job.beats * spb, src = []; for (let k = i; k <= j; k++) { const p = src.at(-1); if (p && notes[k].s.a - p[1] < 0.02) p[1] = notes[k].s.b; else { src.push([p ? notes[k].s.a : a.a, notes[k].s.b]); } } const all = src.reduce((q, [x, y]) => q + y - x, 0) + (src.length - 1) * 0.03, sp = Math.min(1, Math.max(0.3, next - notes[i].at - 0.1) / all); let t = notes[i].at; for (const [x, y] of src) { segs.push({ o: t, e: t + (y - x) * sp, a: x, b: y, n: i, gain: 1 }); t += (y - x + 0.03) * sp; } if (z) i = j + 1; } return { segs, notes };
  }
  notes.forEach((n, i) => {
    const s = n.s, next = notes[i + 1], tied = next && next.at - (n.at + n.len) < 0.02 && !n.last, C = (q) => Math.min(0.2, q.va - q.a), K = Math.min(0.22, s.b - s.vb), T = n.at, end = tied ? next.at : Math.min(n.at + n.len, next ? next.at - C(next.s) - 0.02 : Infinity), want = K + (tied ? C(next.s) : 0), fit = Math.min(1, (end - T) * 0.6 / Math.max(1e-6, want)), g = clamp(job.mean / Math.max(1e-6, s.loud), 0.4, 2.6) * n.v;
    if (i === 0 || n.first || !(notes[i - 1] && n.at - (notes[i - 1].at + notes[i - 1].len) < 0.02)) n.lead = 1; else n.lead = notes[i - 1].fit; n.fit = fit; const c = C(s) * n.lead; if (c > 0.004) segs.push({ o: T - c, e: T, a: s.va - C(s), b: s.va, n: i, gain: g });
    const stop = end - K * fit - (tied ? C(next.s) * fit : 0), V = s.vb - s.va, D = Math.max(0.03, stop - T);
    if (D <= V * 1.15) segs.push({ o: T, e: T + D, a: s.va, b: s.vb, n: i, gain: g });
    else { const a = Math.min(0.045, V * 0.25), b = Math.min(0.1, V * 0.38); segs.push({ o: T, e: T + a, a: s.va, b: s.va + a, n: i, gain: g }, { o: T + a, e: T + D - b, a: s.va + a, b: s.vb - b, n: i, gain: g, hold: true }, { o: T + D - b, e: T + D, a: s.vb - b, b: s.vb, n: i, gain: g }); }
    if (K > 0.004) segs.push({ o: T + D, e: T + D + K * fit, a: s.vb, b: s.vb + K, n: i, gain: g, ends: !tied }); else segs.at(-1).ends = !tied;
  });
  return { segs, notes };
}
// A person is never quite on the grid, leans on some notes and lets others go, and takes the line as one breath.
function loosen(job, notes) {
  const r = rng(job.seed + 41); let i = 0; while (i < notes.length) {
    let j = i; while (j + 1 < notes.length && !notes[j].last) j++; const N = j - i + 1, peak = 0.35 + r() * 0.35;
    for (let k = i; k <= j; k++) { const q = notes[k], x = N > 1 ? (k - i) / (N - 1) : peak, late = Math.min(0.022, q.len * 0.1) * r(); q.at += late; q.len -= late; q.v = (q.v * 0.6 + 0.4) * (0.8 + 0.2 * Math.cos((x - peak) * 2.2)) * (0.94 + 0.12 * r());
      q.slide = 0.07 + r() * 0.08; q.early = 0.3 + r() * 0.3; q.scoop = k === i ? 0.5 + r() * 1.1 : r() < 0.25 ? 0.25 + r() * 0.35 : 0; q.off = (r() - 0.5) * 0.14; q.wait = 0.3 + r() * 0.3; q.deep = 0.14 + r() * 0.2; q.rate = 4.9 + r() * 0.8; q.fall = k === j ? 0.2 + r() * 0.5 : 0; }
    i = j + 1;
  }
}
// The same idea as the line below it, with every slide, shake and settle a little different from the one before.
function humanLine(notes, sr, n, rand) {
  const N = Math.ceil(n / 64), c = new Float32Array(N + 1), slow = drift(rand, sr / 64, 0.9), fine = drift(rand, sr / 64, 5), sway = drift(rand, sr / 64, 1.3), ease = (x) => { const v = clamp(x); return v * v * (3 - 2 * v); }; let i = 0, ph = 0, deep = 0;
  const start = (q) => q.at - q.slide * q.early;
  for (let k = 0; k <= N; k++) {
    const t = k * 64 / sr; while (i + 1 < notes.length && t >= start(notes[i + 1])) i++; const q = notes[i], p = notes[i - 1], from = i && !q.first ? p.m + p.off : q.m + q.off, held = t - q.at, x = (t - start(q)) / q.slide, y = from + (q.m + q.off - from) * ease(x);
    const want = q.len > 0.55 ? ease((held - q.wait) / 0.5) * q.deep * (1 + 0.35 * sway()) * (1 - 0.6 * ease((held - q.len + 0.25) / 0.25)) : 0; deep += (want - deep) * 0.02; ph += TAU * (q.rate + 0.25 * sway()) * 64 / sr;
    c[k] = y - q.scoop * (1 - ease((held + 0.04) / (0.1 + q.slide))) - q.fall * ease((held - q.len + 0.16) / 0.2) + Math.sin(ph) * deep + slow() * 0.09 + fine() * 0.05;
  }
  const m = new Float32Array(n); for (let j = 0; j < n; j++) { const k = j / 64, a = k | 0; m[j] = c[a] + (c[a + 1] - c[a]) * (k - a); } return m;
}
// A note opens, and eases off before it ends. The last one of a line is let go rather than stopped.
function swell(q, t) { const x = clamp((t - q.at) / Math.max(0.1, q.len)), left = q.at + q.len - t, go = Math.min(0.45, q.len * 0.5); return (0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, x * 1.25) ** 0.8)) * (q.last && left < go ? 0.12 + 0.88 * clamp(left / go) ** 0.8 : 1); }
// Air drawn in before a line, where there is room for it.
function inhale(c, sr, notes, rand, much) {
  const beat = c.length / sr; notes.forEach((q, i) => {
    if (!q.first) return; const p = notes[i - 1] || notes.at(-1), end = q.at - Math.min(0.2, q.s.va - q.s.a) - 0.05, room = end - (p.at + p.len - (i ? 0 : beat)) - 0.05; if (room < 0.22) return; const d = Math.min(room, 0.26 + rand() * 0.18), n = Math.round(d * sr), a = new Float32Array(n);
    for (let j = 0; j < n; j++) a[j] = rand() * 2 - 1; filter(a, bq('hp', 700, 0.7, sr), bq('pk', 1500 + rand() * 300, 1.6, sr, 9), bq('pk', 3900, 1.8, sr, 6), bq('lp', 7000, 0.7, sr)); const g = much * (0.7 + rand() * 0.5);
    for (let j = 0; j < n; j++) { const x = j / n; c[((Math.round((end - d) * sr) + j) % c.length + c.length) % c.length] += a[j] * g * Math.sin(Math.PI * x ** 1.5) ** 1.4; }
  });
}
// The line the pitch follows: a slide into each note, steady, then a slow shake once it has been held a while.
function line(notes, sr, n, o, rand) {
  const m = new Float32Array(n).fill(NaN), wob = drift(rand, sr / 64, 3), N = Math.ceil(n / 64); let last = null;
  const coarse = new Float32Array(N + 1); let i = 0; const start = (q) => q.at - (o.flat ? 0 : 0.045); let ph = 0;
  for (let k = 0; k <= N; k++) {
    const t = k * 64 / sr - o.shift; while (i + 1 < notes.length && t >= start(notes[i + 1])) i++; const q = notes[i], note = (o.part === 'h' ? q.h : q.m) + o.up, p = i && !q.first ? (o.part === 'h' ? notes[i - 1].h : notes[i - 1].m) + o.up : note - (o.flat ? 0 : 0.9), x = clamp((t - start(q)) / (o.flat ? 0.004 : 0.085)), s = x * x * (3 - 2 * x), held = t - q.at;
    const deep = o.flat ? 0 : clamp((held - 0.28) / 0.45) * 0.28 * clamp(q.len / 0.9); ph += TAU * (5.25 + 0.3 * o.rate) * 64 / sr; coarse[k] = p + (note - p) * s + Math.sin(ph) * deep + (o.flat ? 0 : wob() * 0.1) + o.cents / 100; last = coarse[k];
  }
  for (let j = 0; j < n; j++) { const k = j / 64, a = k | 0; m[j] = coarse[a] + (coarse[a + 1] - coarse[a]) * (k - a); } return m;
}
function sung(x, sr, L, M, P, job, o) {
  const n = Math.round(job.beats * job.spb * sr), out = new Float32Array(n), rand = rng(job.seed + o.seed * 13), own = o.own, tune = own ? null : o.human ? humanLine(P.notes, sr, n, rand) : line(P.notes, sr, n, o, rand), F = (s) => L.f[clamp(Math.round(s / HOP), 0, L.n - 1)], wander = drift(rand, 200, 2.2); let hint = 0;
  const near = (p) => { while (hint > 0 && M[hint] > p) hint--; while (hint + 1 < M.length && M[hint + 1] <= p) hint++; return hint; }, size = o.size;
  const grain = (c, src, r, g, w) => { const R = Math.ceil(r / (w || 1)); for (let j = -R + 1; j < R; j++) { const p = src + j * (w || 1), q = Math.floor(p); if (q < 0 || q + 1 >= x.length) continue; const fr = p - q; out[((c + j) % n + n) % n] += (x[q] + (x[q + 1] - x[q]) * fr) * (0.5 + 0.5 * Math.cos(Math.PI * j / R)) * g; } };
  let t = null, prev = null;
  for (const s of P.segs) {
    const a = s.o + o.shift, b = s.e + o.shift; if (b <= a) continue; if (t == null || a - prev > 0.004 || t > b + 0.02) t = a; prev = b; const k = (s.b - s.a) / (b - a);
    while (t < b) {
      let at = s.a + (t - a) * k; if (s.hold) at = clamp(at + wander() * (o.human ? Math.min(0.05, (s.b - s.a) * 0.4) : Math.min(0.02, (s.b - s.a) * 0.3)), s.a, s.b); const f = F(at), c = Math.round(t * sr), fade = (s.ends ? clamp((b - t) / Math.min(0.09, b - a)) : 1) * (o.human ? swell(P.notes[s.n], t) : 1);
      if (f && M.length > 1) { const p = at * sr, i = near(p), T = clamp(i + 1 < M.length ? M[i + 1] - M[i] : sr / f, sr / 500, sr / 60), to = own ? f * o.ratio : hz(tune[((c % n) + n) % n] + (o.human ? o.human(at) : 0)), step = sr / to, mix = i + 1 < M.length && M[i + 1] - M[i] < T * 1.5 ? clamp((p - M[i]) / T) : 0, g = s.gain * fade * Math.sqrt(clamp(step / T, 0.3, 1.6)); if (Math.abs(M[i] - p) < T * 2.5) { grain(c, M[i], T, g * (1 - mix), size); if (mix > 0.01) grain(c, M[i + 1], T, g * mix, size); } else grain(c, p, 0.005 * sr, g); t += step / sr * (1 + (o.flat ? 0 : (rand() - 0.5) * 0.008)); }
      else { grain(c, at * sr, 0.005 * sr, s.gain * fade); t += 0.005; }
    }
  } return out;
}
// The same mouth with no voice behind it: short slices keep the shape of the sound and lose the note.
export function breathe(x, sr, rand) {
  const N = 512, H = N / 4, w = Float32Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + 0.5) / N) ** 2), out = new Float32Array(x.length), O = Math.round(sr * 0.0045) | 0, order = 26, a = new Float64Array(order + 1), r = new Float64Array(order + 1), tmp = new Float64Array(order + 1);
  void O; const f = new Float32Array(N);
  for (let s = -N + H; s < x.length; s += H) { let e = 0; for (let i = 0; i < N; i++) { f[i] = (x[s + i] || 0) * w[i]; e += f[i] * f[i]; } if (e < 1e-9) continue; for (let k = 0; k <= order; k++) { let v = 0; for (let i = k; i < N; i++) v += f[i] * f[i - k]; r[k] = v; } r[0] *= 1.0001; a.fill(0); a[0] = 1; let err = r[0];
    for (let i = 1; i <= order; i++) { let v = r[i]; for (let j = 1; j < i; j++) v += a[j] * r[i - j]; const q = -v / err; tmp.set(a); for (let j = 1; j < i; j++) a[j] = tmp[j] + q * tmp[i - j]; a[i] = q; err *= 1 - q * q; if (err <= 0) break; }
    const g = Math.sqrt(Math.max(0, err) / N) * 1.6, y = new Float64Array(N + order); for (let i = 0; i < N; i++) { let v = (rand() + rand() + rand() - 1.5) * 2 * g; for (let j = 1; j <= order; j++) v -= a[j] * y[i - j + order]; y[i + order] = v; const q = s + i; if (q >= 0 && q < x.length) out[q] += v * w[i] * 0.5; } } return out;
}
const mixIn = (to, x, g = 1) => { for (let i = 0; i < to.length; i++) to[i] += x[i] * g; return to; };
// `said`: { sr, x, words: [{ w, at }] } as the Mac spoke it. Gives one round of the verse, ready to go round without a seam.
export function sing(job, said, sr) {
  const words = groups(job.words, said.words, said.sr), L = listen(said.x, said.sr), secs = said.x.length / said.sr, S = syllabify(L, words, secs), x = resample(said.x, said.sr, sr), M = marksOf(x, sr, L); const louds = S.map((s) => s.loud).sort((a, b) => a - b); job = { ...job, mean: louds[louds.length >> 1] || 0.1 };
  const P = plot(job, S), v = job.voice, rand = rng(job.seed + 3), male = L.mid < 150, wish = { deep: 0.86, high: 1.08, child: 1.24 }[v] || 1, size = wish * (job.male && !male ? 0.85 : !job.male && male ? 1.17 : 1), one = (o) => sung(x, sr, L, M, P, job, { size, seed: 1, up: 0, cents: 0, shift: 0, rate: 0, ratio: 1, ...o }); let chans;
  if (v === 'choir') { const A = new Float32Array(Math.round(job.beats * job.spb * sr)), B = new Float32Array(A.length); [[0, 'm', 1, 0, -0.5], [0, 'm', 1.06, 0.018, 0.5], [0, 'h', 0.97, 0.01, -0.8], [0, 'h', 1.03, 0.026, 0.8], [-12, 'm', 0.84, 0.014, -0.25], [-12, 'm', 0.88, 0.03, 0.3], [0, 'm', 0.94, 0.034, 0]].forEach(([up, part, z, shift, pan], i) => { const y = one({ up, part, size: size * z, shift, seed: i + 1, cents: (rand() - 0.5) * 22, rate: rand() * 2 - 1 }); mixIn(A, y, Math.cos((pan + 1) * Math.PI / 4)); mixIn(B, y, Math.sin((pan + 1) * Math.PI / 4)); }); chans = [A, B]; }
  else if (v === 'robot') { const y = one({ flat: true }), z = new Float32Array(y.length), d = Math.round(sr * 0.0067), e = Math.round(sr * 0.011); for (let r = 0; r < 2; r++) for (let i = 0; i < y.length; i++) { const q = (k) => (k < 0 ? k + y.length : k); z[i] = y[i] + 0.45 * z[q(i - d)] + 0.28 * y[q(i - e)]; } const t = TAU * 58 / sr; for (let i = 0; i < z.length; i++) z[i] = Math.tanh(z[i] * (0.8 + 0.2 * Math.sin(t * i)) * 2.2); chans = [z]; }
  else if (v === 'whisper') chans = [breathe(one({ own: true }), sr, rand)];
  else if (v === 'spoken' || v === 'rap') chans = [one({ own: true, ratio: v === 'rap' ? 0.94 : 1 })];
  else if (job.natural) {
    // A little of the rise and fall the words had when they were spoken stays in the tune.
    const near = Float32Array.from(L.f, (f) => (f ? 12 * Math.log2(f / L.mid) : NaN)), bend = Float32Array.from(near, (q, i) => { let s = 0, n = 0; if (q !== q) return 0; for (let j = Math.max(0, i - 24); j <= Math.min(L.n - 1, i + 24); j++) if (near[j] === near[j]) { s += near[j]; n++; } return clamp(q - s / n, -1.2, 1.2) * 0.3; }), soft = smooth(bend, 2);
    const c = one({ human: (t) => { const k = clamp(t / HOP, 0, L.n - 1.001), i = k | 0; return soft[i] + (soft[i + 1] - soft[i]) * (k - i); } }), air = breathe(c, sr, rand), e = (a) => Math.sqrt(a.reduce((s, q) => s + q * q, 0) / a.length) || 1; filter(air, bq('hp', 2400, 0.6, sr)); mixIn(c, air, 0.07 * e(c) / e(air)); inhale(c, sr, P.notes, rand, e(c) * (job.breath ? 0.26 : 0.15)); chans = [c];
  }
  else chans = [one({})];
  if (job.breath && v !== 'whisper') chans = chans.map((c) => { const air = breathe(c, sr, rand); filter(air, bq('hp', 1100, 0.6, sr)); const e = (a) => Math.sqrt(a.reduce((s, q) => s + q * q, 0) / a.length) || 1, g = job.breath * 0.75 * e(c) / e(air); return mixIn(c.map((q) => q * (1 - job.breath * 0.3)), air, g); });
  for (const c of chans) filter(c, bq('hp', job.male ? 70 : 110, 0.7, sr), ...(job.natural ? [bq('pk', 220, 0.8, sr, 1), bq('pk', 2900, 0.9, sr, 0.8)] : [bq('pk', 300, 0.9, sr, -1.5), bq('pk', 3200, 0.8, sr, 2.5)]));
  // Evened out the way a sung vocal is before it goes near a mix, then a little more of itself on the end so the join is clean.
  let env = 0; const up = Math.exp(-1 / (0.006 * sr)), down = Math.exp(-1 / (0.14 * sr)); level(chans, 0.2, 0.95, 0, sr); for (let i = 0; i < chans[0].length; i++) { let p = 0; for (const c of chans) p = Math.max(p, Math.abs(c[i])); env = p > env ? p + (env - p) * up : p + (env - p) * down; const g = env > 0.28 ? (env / 0.28) ** (job.natural ? -0.4 : -0.55) : 1; for (const c of chans) c[i] *= g; } level(chans, 0.17, 0.9, 0, sr);
  const more = Math.round(0.06 * sr); return { midi: 60, chans: chans.map((c) => { const o = new Float32Array(c.length + more); o.set(c); o.set(c.subarray(0, more), c.length); return o; }), syllables: S, plot: P };
}

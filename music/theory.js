// Chords, scales and voice leading. Pure functions.
export const mod = (n, m) => ((n % m) + m) % m;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
  6: [0, 4, 7, 9], m6: [0, 3, 7, 9], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], mmaj7: [0, 3, 7, 11],
  maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], m11: [0, 3, 7, 10, 14, 17], 13: [0, 4, 10, 14, 21],
  maj7s11: [0, 4, 7, 11, 18], '7sus': [0, 5, 7, 10], '9sus': [0, 5, 7, 10, 14], '7b9': [0, 4, 7, 10, 13], dim: [0, 3, 6], hdim: [0, 3, 6, 10], aug: [0, 4, 8],
};
export const MODES = {
  lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10],
};
const NAMES = ['C', 'D flat', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'];
const SPOKEN = { '': '', m: ' minor', 5: ' open', sus2: ' suspended', sus4: ' suspended', add9: ' add 9', madd9: ' minor add 9', 6: ' 6', m6: ' minor 6', maj7: ' major 7', m7: ' minor 7', 7: ' 7', mmaj7: ' minor major 7', maj9: ' major 9', m9: ' minor 9', 9: ' 9', m11: ' minor 11', 13: ' 13', maj7s11: ' lydian', '7sus': ' 7 suspended', '9sus': ' 9 suspended', '7b9': ' 7 flat 9', dim: ' diminished', hdim: ' half diminished', aug: ' augmented' };
export const pcName = (pc) => NAMES[mod(pc, 12)];
export const chordName = (c) => pcName(c.root) + (SPOKEN[c.q] ?? '');
export const isMinor = (mode) => ['dorian', 'aeolian', 'harmonic', 'phrygian'].includes(mode);

// "0m9 8maj7*2" -> chords as offsets from home, with their length in bars.
export const parseLine = (s) => s.split(' ').map((w) => { const [c, b] = w.split('*'), m = /^(\d+):?(.*)$/.exec(/^\d+:/.test(c) ? c : c.replace(/^(1[01]|\d)(?=\D|$)/, '$1:')); return { off: +m[1], q: m[2], bars: b ? +b : 1 }; });
export const chordPcs = (c) => [...new Set(QUALITIES[c.q].map((i) => mod(c.root + i, 12)))];

// The scale around a chord: the mode, bent wherever the chord disagrees with it.
export function scaleOver(key, mode, chord) {
  const base = MODES[mode].map((i) => mod(key + i, 12)), tones = chordPcs(chord);
  const out = new Set(tones);
  for (const p of base) if (!tones.some((t) => mod(t - p, 12) === 1 || mod(p - t, 12) === 1) || tones.includes(p) || [2, 5, 9].includes(mod(p - chord.root, 12))) out.add(p);
  return [...out].sort((a, b) => a - b);
}
export function nearestIn(pcs, m) { let best = Math.round(m), d = 99; for (let k = Math.floor(m) - 6; k <= m + 7; k++) if (pcs.includes(mod(k, 12)) && Math.abs(k - m) < d) { d = Math.abs(k - m); best = k; } return best; }

// Move each voice as little as possible, keep the low end open, keep the top line singing.
export function voice(chord, prev, { centre, count, top }) {
  let pcs = QUALITIES[chord.q].map((i) => mod(chord.root + i, 12));
  if (pcs.length > count) { const fifth = mod(chord.root + 7, 12); pcs = pcs.filter((p) => p !== fifth || pcs.length <= count); while (pcs.length > count) pcs.splice(pcs.length > 3 && pcs[0] === mod(chord.root, 12) ? 0 : pcs.length - 1, 1); }
  // An open fifth has only two notes to share out, so it never gets more than two of each.
  const own = pcs.length, want = Math.min(count, own * 2);
  while (pcs.length < want) pcs.push(pcs[pcs.length % own]);
  let best = null, cost = Infinity;
  const place = (i, notes) => {
    if (i === pcs.length) {
      const v = [...notes].sort((a, b) => a - b); let c = 0;
      for (let k = 1; k < v.length; k++) { const gap = v[k] - v[k - 1]; if (gap === 0) return; if (gap < 3 && v[k] < 58) c += 14; if (gap === 1) c += 5; if (gap < 5 && v[k - 1] < 48) c += 9; if (gap > 12) c += (gap - 12) * 1.5; }
      c += Math.abs(v.reduce((a, b) => a + b, 0) / v.length - centre) * 1.1 + Math.max(0, v[v.length - 1] - top) * 4;
      if (prev?.length) for (let k = 0; k < v.length; k++) c += Math.abs(v[k] - prev[Math.min(prev.length - 1, Math.round(k * (prev.length - 1) / Math.max(1, v.length - 1)))]) * 0.9;
      if (c < cost) { cost = c; best = v; }
      return;
    }
    for (let m = centre - 14; m <= centre + 15; m++) if (mod(m, 12) === pcs[i]) place(i + 1, [...notes, m]);
  };
  place(0, []);
  return best;
}

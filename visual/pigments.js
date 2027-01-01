// One pigment fills the room at a time. [light, warmth, energy, tension] says which feeling it belongs to.
const P = (name, ground, ink, ...at) => ({ name, ground, ink, at: at.map((v) => v / 100) });
export const PIGMENTS = [
  P('bone black', '#0b0a0a', '#ece4d6', 6, 26, 36, 90), P('ultramarine', '#1a1c84', '#f3ecda', 18, 46, 14, 56), P('prussian', '#0c2938', '#d9e6e6', 20, 16, 12, 44), P('oxblood', '#560d13', '#f7d8c4', 12, 42, 92, 88),
  P('madder', '#a3243f', '#fff1e8', 36, 78, 44, 56), P('terre verte', '#46583f', '#f5f0de', 50, 70, 12, 12), P('umber', '#48301f', '#f5e4cb', 32, 66, 24, 44), P('ochre', '#d8962a', '#1b1103', 60, 88, 30, 26),
  P('saffron', '#f4b203', '#1a1200', 90, 74, 70, 12), P('vermilion', '#ef5a2b', '#160300', 74, 58, 90, 30), P('celadon', '#abc9b3', '#11231a', 66, 56, 8, 6), P('chalk blue', '#bcd1de', '#0e1e2b', 76, 38, 32, 26), P('rose', '#f0c4b3', '#35130c', 66, 92, 18, 16), P('verdigris', '#156357', '#eefaf0', 46, 40, 22, 36),
];
export function pigment(f, now) { let best = null, d = 1e9; for (const p of PIGMENTS) { const q = (p.at[0] - f.light) ** 2 * 1.5 + (p.at[1] - f.warmth) ** 2 + (p.at[2] - f.energy) ** 2 * 0.9 + (p.at[3] - f.tension) ** 2 * 0.8 - (p === now ? 0.02 : 0); if (q < d) { d = q; best = p; } } return best; }
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

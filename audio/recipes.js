// Sounds as recipes: a handful of plain numbers that `cook` turns into notes. Every electronic sound lives here,
// and so does any sound built on the spot from her own words.
//   o: [[wave, semitones, level, copies, spread in cents]]   waves: saw square pulse tri sine noise
//   f: [type, low Hz, high Hz, how fast it falls, resonance, how far it follows the note 0..1]
//   e: [attack, decay per second, level it settles at]   fm: [ratio, depth, decay]   bend: [semitones, speed]
export const RECIPES = {
  // --- low end
  acid: { o: [['saw', 0, 1], ['square', 0, 0.25]], f: ['lp', 210, 3400, 11, 11, 0.4], e: [0.002, 2.2, 0], drive: 2.6, len: 1.2, rms: 0.17, low: [26, 58], step: 3, bass: 1 },
  reese: { o: [['saw', 0, 1, 3, 26], ['saw', -12, 0.5, 2, 14]], sub: 0.7, f: ['lp', 620, 620, 0, 1.2, 0.3], drive: 1.6, held: 1, len: 5, rms: 0.19, low: [24, 56], step: 4, bass: 1, wide: 0.5 },
  wobble: { o: [['saw', 0, 1, 3, 16], ['square', -12, 0.7]], sub: 0.8, f: ['lp', 3600, 3600, 0, 1, 0.2], drive: 2.6, held: 1, len: 4, rms: 0.19, low: [24, 56], step: 4, bass: 1, wide: 0.3, wob: 2 },
  growl: { o: [['saw', 0, 1, 2, 12], ['square', 0, 0.6]], sub: 0.6, fm: [1, 2.4, 0], mouth: [[420, 5, 1.6], [1150, 6, 1.3], [2500, 6, 0.6]], drive: 3, held: 1, len: 4, rms: 0.18, low: [26, 56], step: 4, bass: 1, wide: 0.3 },
  boom: { o: [['sine', 0, 1]], bend: [14, 38], e: [0.002, 1.5, 0], drive: 2.4, click: 0.25, len: 2.6, rms: 0.2, low: [24, 52], step: 3, bass: 1 },
  donk: { o: [['sine', 0, 1]], fm: [2, 3.2, 16], e: [0.001, 5, 0], drive: 1.5, len: 0.7, rms: 0.19, low: [28, 60], step: 4, bass: 1 },
  rubber: { o: [['pulse', 0, 1], ['saw', 0, 0.5]], sub: 0.6, f: ['lp', 160, 1500, 9, 3, 0.5], e: [0.002, 2.6, 0.12], drive: 1.5, len: 1.4, rms: 0.19, low: [26, 58], step: 4, bass: 1 },
  logbass: { o: [['sine', 0, 1], ['sine', 12, 0.12]], fm: [1, 1.6, 9], bend: [5, 34], e: [0.002, 3.4, 0], drive: 2, click: 0.3, len: 1.1, rms: 0.19, low: [26, 58], step: 4, bass: 1 },
  sawbass: { o: [['saw', 0, 1, 2, 12], ['saw', -12, 0.45]], sub: 0.5, f: ['lp', 420, 3000, 7, 2.2, 0.4], e: [0.002, 2.4, 0.25], drive: 2, len: 1.5, rms: 0.19, low: [26, 60], step: 4, bass: 1, wide: 0.2 },
  // --- stabs, keys and plucks
  housepiano: { o: [['tri', 0, 0.8, 2, 7], ['saw', 0, 0.35, 2, 9], ['sine', 12, 0.3]], f: ['lp', 900, 7800, 5, 0.7, 0.4], e: [0.001, 2.2, 0], click: 0.35, drive: 1.5, len: 2.4, rms: 0.16, low: [33, 92], step: 5 },
  houseorgan: { o: [['sine', 0, 1], ['sine', 12, 0.7], ['sine', 19, 0.35], ['sine', 24, 0.22]], fm: [1, 0.7, 7], e: [0.002, 1.1, 0.35], click: 0.5, drive: 1.6, len: 1.8, rms: 0.16, low: [33, 88], step: 6 },
  stab: { o: [['saw', 0, 1, 4, 24], ['saw', 7, 0.5, 2, 14], ['square', -12, 0.25]], f: ['lp', 420, 6200, 8, 2.2, 0.4], e: [0.002, 3.2, 0], drive: 1.8, len: 1.3, rms: 0.16, low: [36, 86], step: 5, wide: 1 },
  pluck: { o: [['saw', 0, 1, 3, 13], ['square', 0, 0.3]], f: ['lp', 360, 7600, 13, 1.8, 0.5], e: [0.001, 4.2, 0], len: 1.1, rms: 0.14, low: [40, 98], step: 6, wide: 0.8 },
  trance: { o: [['saw', 0, 1, 7, 30], ['saw', 12, 0.35, 3, 18]], f: ['lp', 700, 9500, 8, 1, 0.5], e: [0.001, 3.4, 0], len: 1.3, rms: 0.14, low: [40, 98], step: 6, wide: 1 },
  clav: { o: [['pulse', 0, 1], ['pulse', 0.07, 0.6]], f: ['lp', 700, 6500, 9, 3, 0.4], e: [0.001, 3.6, 0], click: 0.3, drive: 1.4, len: 1.2, rms: 0.15, low: [33, 84], step: 5 },
  chip: { o: [['square', 0, 1]], crush: 5, e: [0.001, 2.4, 0.2], len: 1.2, rms: 0.11, low: [40, 98], step: 7 },
  blipper: { o: [['sine', 0, 1], ['square', 12, 0.12]], fm: [2, 1.6, 22], e: [0.001, 9, 0], len: 0.6, rms: 0.14, low: [48, 98], step: 7 },
  metal: { o: [['sine', 0, 1]], fm: [3.53, 3.4, 4], e: [0.001, 2.2, 0], len: 2.6, rms: 0.12, low: [40, 96], step: 6 },
  phonk: { o: [['square', 0, 0.8], ['square', 5.85, 0.8]], f: ['bp', 900, 900, 0, 1, 0.8], e: [0.001, 5.5, 0.06], drive: 2.4, len: 1, rms: 0.15, low: [52, 92], step: 4 },
  chop: { o: [['saw', 0, 1, 3, 12], ['noise', 0, 0.03]], mouth: [[760, 7, 1.7], [1180, 9, 1.2], [2700, 9, 0.5]], f: ['lp', 3000, 7000, 7, 0.7, 0.2], bend: [-1.6, 30], e: [0.012, 2.4, 0.1], len: 0.9, rms: 0.15, low: [50, 84], step: 3, wide: 0.6 },
  // --- leads and beds
  supersaw: { o: [['saw', 0, 1, 7, 34], ['saw', 12, 0.4, 5, 26], ['square', -12, 0.18]], f: ['lp', 7600, 7600, 0, 0.7, 0.3], held: 1, len: 5, rms: 0.14, low: [36, 94], step: 5, wide: 1 },
  sawlead: { o: [['saw', 0, 1, 3, 14], ['square', 0, 0.3]], f: ['lp', 5200, 5200, 0, 1, 0.4], vib: [5.2, 9], drive: 1.6, held: 1, len: 4, rms: 0.14, low: [48, 94], step: 5, wide: 0.7 },
  squarelead: { o: [['square', 0, 1], ['pulse', 0.05, 0.6]], f: ['lp', 3600, 3600, 0, 1.2, 0.5], vib: [5.4, 11], held: 1, len: 4, rms: 0.12, low: [48, 94], step: 5, wide: 0.4 },
  hoover: { o: [['saw', 0, 1, 4, 40], ['pulse', -12, 0.8, 2, 26], ['saw', 12, 0.3, 2, 30]], f: ['lp', 4200, 4200, 0, 1.4, 0.3], vib: [4.2, 24], drive: 2, held: 1, len: 4, rms: 0.15, low: [36, 84], step: 5, wide: 1 },
  whistler: { o: [['sine', 0, 1], ['sine', 12, 0.08], ['noise', 0, 0.015]], vib: [5.8, 22], held: 1, len: 4, rms: 0.12, low: [60, 98], step: 5, wide: 0.2 },
  darkpad: { o: [['saw', 0, 1, 5, 20], ['saw', -12, 0.6, 3, 14]], f: ['lp', 680, 680, 0, 1, 0.3], trem: [0.31, 0.2], held: 1, len: 6.5, rms: 0.15, low: [30, 82], step: 6, wide: 1 },
  airpad: { o: [['tri', 0, 1, 5, 22], ['sine', 12, 0.5, 3, 16], ['noise', 0, 0.05]], f: ['lp', 4200, 4200, 0, 0.6, 0.4], trem: [0.23, 0.2], held: 1, len: 6.5, rms: 0.13, low: [38, 92], step: 6, wide: 1 },
  voxpad: { o: [['saw', 0, 1, 6, 24]], mouth: [[620, 5, 1.6], [1050, 6, 1.3], [2850, 7, 0.6]], trem: [0.4, 0.12], held: 1, len: 6, rms: 0.14, low: [40, 84], step: 5, wide: 1 },
  // --- things blown, squeezed and struck
  brass: { o: [['saw', 0, 1, 4, 13], ['square', 0, 0.12]], f: ['lp', 2300, 900, 14, 0.8, 0.5], vib: [5, 5], drive: 1.3, held: 1, len: 4, rms: 0.15, low: [36, 84], step: 4, wide: 0.8 },
  trumpet: { o: [['saw', 0, 1, 1]], f: ['lp', 3000, 1100, 16, 0.9, 0.5], mouth: [[1250, 2.4, 0.8], [2400, 3, 0.4]], mix: 0.7, vib: [5.3, 10], drive: 1.2, held: 1, len: 4, rms: 0.14, low: [50, 88], step: 4 },
  singer: { o: [['saw', 0, 1, 2, 5], ['noise', 0, 0.025]], mouth: [[390, 6, 1.8], [860, 8, 1.25], [2650, 8, 0.45], [3300, 9, 0.25]], f: ['lp', 5200, 5200, 0, 0.7, 0.3], vib: [5.3, 30], bend: [-0.6, 14], held: 1, len: 5, rms: 0.14, low: [48, 86], step: 3, wide: 0.15 },
  sax: { o: [['pulse', 0, 0.7], ['saw', 0, 0.8], ['noise', 0, 0.035]], f: ['lp', 2900, 1500, 12, 0.8, 0.4], mouth: [[620, 3, 1], [1500, 4, 0.7], [2600, 5, 0.4]], mix: 0.75, vib: [5, 14], drive: 1.7, held: 1, len: 4, rms: 0.14, low: [44, 84], step: 3 },
  clarinet: { o: [['square', 0, 1], ['noise', 0, 0.012]], f: ['lp', 1900, 1900, 0, 0.7, 0.5], vib: [4.6, 4], held: 1, len: 4, rms: 0.13, low: [48, 90], step: 4 },
  accordion: { o: [['pulse', 0, 1, 2, 16], ['saw', 12, 0.4, 2, 12]], f: ['lp', 3600, 3600, 0, 0.7, 0.3], mouth: [[900, 2, 0.6], [2100, 2.4, 0.4]], mix: 0.6, trem: [5.2, 0.12], held: 1, len: 4, rms: 0.13, low: [40, 90], step: 5, wide: 0.6 },
  marimba: { p: [[1, 1, 7], [3.93, 0.28, 18], [9.6, 0.09, 40]], click: 0.2, len: 1.4, rms: 0.16, low: [40, 96], step: 5 },
  kalimba: { p: [[1, 1, 4], [5.4, 0.16, 16], [8.9, 0.06, 30], [2, 0.08, 6]], click: 0.4, len: 2, rms: 0.14, low: [48, 96], step: 5 },
  vibes: { p: [[1, 1, 1.5], [4, 0.24, 4], [10, 0.05, 12]], trem: [5.2, 0.25], len: 4, rms: 0.13, low: [48, 94], step: 5 },
  steelpan: { p: [[1, 1, 4], [2.003, 0.6, 5], [3.01, 0.22, 8], [4.2, 0.12, 11]], bend: [0.6, 30], len: 1.8, rms: 0.14, low: [50, 94], step: 5 },
};
export const isBass = (inst) => ['sub', 'upright', 'synthbass', 'bassguitar'].includes(inst) || !!recipeOf(inst)?.bass;

// --- a sound built from her words. The name carries the words, so every part of the app can rebuild it.
const mix = (r, x) => ({ ...r, ...x });
export const TEXTURES = {
  squelchy: (r) => mix(r, { f: ['lp', 240, 3800, 10, 12, 0.4], e: [0.002, 2.4, 0], held: 0, len: 1.2, drive: 2.2 }),
  wobbly: (r) => mix(r, { f: ['lp', 3400, 3400, 0, 1.4, 0.3], wob: 2, held: 1, len: 4 }),
  buzzy: (r) => mix(r, { o: [['saw', 0, 1, 2, 9], ['pulse', 0, 0.7]], drive: 2.4, f: ['hp', 160, 160, 0, 0.7, 0.3] }),
  metallic: (r) => mix(r, { fm: [3.53, 2.6, r.held ? 0 : 3.4] }),
  glassy: (r) => mix(r, { o: [['sine', 0, 1, 2, 6], ['sine', 24.1, 0.22], ['sine', 31.2, 0.1]], f: null, drive: 0 }),
  airy: (r) => mix(r, { o: [...r.o, ['noise', 0, 0.09]], drive: 0, wide: 1 }),
  gritty: (r) => mix(r, { drive: 4, crush: 3 }),
  hollow: (r) => mix(r, { o: [['square', 0, 1, 2, 8]], f: ['bp', 700, 700, 0, 0.9, 0.7] }),
  watery: (r) => mix(r, { vib: [2.6, 26], trem: [1.7, 0.35], wide: 1 }),
  bubbly: (r) => mix(r, { o: [['sine', 0, 1]], bend: [-14, 26], e: [0.004, 7, 0], held: 0, len: 0.6, f: null, drive: 0 }),
  zappy: (r) => mix(r, { bend: [30, 24], e: [0.001, 6, 0], held: 0, len: 0.8 }),
  plucky: (r) => mix(r, { f: ['lp', 380, 7200, 12, 1.8, 0.5], e: [0.001, 4, 0], held: 0, len: 1.1 }),
  growly: (r) => mix(r, { mouth: [[430, 5, 1.6], [1150, 6, 1.3], [2400, 6, 0.6]], drive: 3, fm: [1, 2, 0] }),
  talking: (r) => mix(r, { mouth: [[700, 7, 1.7], [1150, 9, 1.2], [2700, 9, 0.5]] }),
  detuned: (r) => mix(r, { o: r.o.map(([w, s, a]) => [w, s, a, 5, 46]), wide: 1 }),
  retro: (r) => mix(r, { o: [['square', 0, 1]], crush: 5, f: null }),
  robotic: (r) => mix(r, { trem: [26, 0.8], fm: [0.5, 1.4, 0], drive: 2 }),
  fuzzy: (r) => mix(r, { drive: 6, f: ['lp', 3200, 3200, 0, 0.7, 0.3] }),
  shiny: (r) => mix(r, { o: [...r.o, ['saw', 12, 0.4, 3, 18], ['sine', 24, 0.15]], f: ['lp', 9000, 9000, 0, 0.7, 0.3], wide: 1 }),
  icy: (r) => mix(r, { o: [['tri', 0, 0.8, 3, 12], ['sine', 19, 0.25], ['sine', 28, 0.14]], fm: [7.1, 0.7, 2], wide: 1 }),
};
const BASE = {
  bass: { o: [['saw', 0, 1, 2, 10], ['square', -12, 0.4]], sub: 0.6, f: ['lp', 900, 900, 0, 1, 0.3], drive: 1.6, held: 1, len: 4, rms: 0.18, low: [24, 57], step: 4, bass: 1 },
  lead: { o: [['saw', 0, 1, 2, 10], ['square', 0, 0.3]], f: ['lp', 4800, 4800, 0, 1, 0.4], held: 1, len: 4, rms: 0.13, low: [46, 94], step: 5, wide: 0.6 },
  pad: { o: [['saw', 0, 1, 4, 18]], f: ['lp', 2400, 2400, 0, 0.8, 0.3], trem: [0.3, 0.15], held: 1, len: 6, rms: 0.14, low: [34, 90], step: 6, wide: 1 },
  stab: { o: [['saw', 0, 1, 3, 16]], f: ['lp', 500, 6000, 9, 1.8, 0.4], e: [0.001, 3.4, 0], len: 1.2, rms: 0.15, low: [38, 92], step: 6, wide: 0.8 },
};
const made = new Map();
export const isMade = (inst) => typeof inst === 'string' && inst.startsWith('made:');
export const nameMade = (base, textures) => `made:${base}:${[...new Set(textures)].slice(0, 4).join('+')}`;
export function recipeOf(inst) {
  if (!isMade(inst)) return RECIPES[inst] || null; if (made.has(inst)) return made.get(inst);
  const [, base, tex = ''] = inst.split(':'), r = tex.split('+').filter((t) => TEXTURES[t]).reduce((r, t) => TEXTURES[t](r), BASE[base] || BASE.lead);
  // Whatever the words did, a bass keeps its bottom end.
  const out = { ...r, ...(base === 'bass' ? { sub: 0.7, bass: 1 } : null) }; made.set(inst, out); return out;
}
export const labelMade = (inst) => { const [, base, tex] = inst.split(':'); return `${tex.split('+').join(', ')} ${{ lead: 'sound', stab: 'stabs' }[base] || base}`; };

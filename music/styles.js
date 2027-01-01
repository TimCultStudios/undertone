import { GENRES, GENRE_BEATS, GENRE_COMPS } from './genres.js';
// A style is a starting feel plus a way of playing. Steps are 16ths (12 in three-time): x hit, o soft, . rest.
export const STYLES = {
  ...GENRES,
  disco: { tag: 'disco', feel: { light: 0.7, energy: 0.76, pulse: 0.9, full: 0.7, warmth: 0.66, space: 0.4, grit: 0.18, tension: 0.24 }, bpm: [112, 122], comp: 'chop', bass: 'octaves', beat: 'disco', insts: { keys: 'tine', bed: 'strings', bass: 'synthbass' } },
  lofi: { tag: 'lofi', feel: { energy: 0.28, pulse: 0.5, warmth: 0.86, grit: 0.7, space: 0.3, full: 0.42 }, bpm: [70, 84], swing: 0.62, comp: 'lazy', bass: 'round', beat: 'lofi', insts: { keys: 'tine', bed: 'pad', bass: 'upright' }, air: 'vinyl' },
  jazz: { tag: 'jazz', feel: { energy: 0.44, pulse: 0.54, warmth: 0.8, space: 0.34, full: 0.44, grit: 0.24 }, bpm: [84, 124], swing: 0.66, comp: 'charleston', bass: 'walk', beat: 'jazz', insts: { keys: 'felt', bed: null, bass: 'upright' } },
  bossa: { tag: 'bossa', feel: { light: 0.64, energy: 0.42, pulse: 0.56, warmth: 0.84, space: 0.34, full: 0.4, tension: 0.22 }, bpm: [112, 128], comp: 'bossa', bass: 'bossa', beat: 'bossa', insts: { keys: 'nylon', bed: null, bass: 'upright' } },
  waltz: { tag: 'waltz', beats: 3, feel: { pulse: 0.4, energy: 0.38, warmth: 0.7, full: 0.5 }, bpm: [84, 132], comp: 'waltz', bass: 'root', beat: 'waltz', insts: { keys: 'felt', bed: 'strings', bass: 'upright' } },
  lullaby: { tag: 'lullaby', beats: 3, feel: { light: 0.7, energy: 0.08, pulse: 0.1, warmth: 0.8, tension: 0.04, full: 0.24, space: 0.44, grit: 0.08 }, bpm: [66, 84], comp: 'broken', bass: 'root', beat: 'none', insts: { keys: 'harp', bed: 'pad', bass: 'sub', lead: 'bells' } },
  folk: { tag: 'folk', feel: { energy: 0.44, pulse: 0.44, warmth: 0.9, space: 0.28, full: 0.4, grit: 0.24 }, bpm: [84, 116], comp: 'travis', bass: 'root', beat: 'folk', insts: { keys: 'nylon', bed: null, bass: 'upright' } },
  gospel: { tag: 'gospel', beats: 3, feel: { light: 0.72, energy: 0.6, pulse: 0.54, warmth: 0.86, full: 0.8, space: 0.62 }, bpm: [84, 108], comp: 'sustain', bass: 'walk', beat: 'gospel', insts: { keys: 'organ', bed: 'choir', bass: 'upright' } },
  soul: { tag: 'soul', feel: { energy: 0.46, pulse: 0.6, warmth: 0.88, full: 0.54, grit: 0.34, space: 0.3 }, bpm: [72, 98], swing: 0.56, comp: 'lazy', bass: 'round', beat: 'soul', insts: { keys: 'tine', bed: 'strings', bass: 'upright' } },
  dub: { tag: 'lofi', feel: { energy: 0.4, pulse: 0.7, space: 0.88, warmth: 0.7, grit: 0.44, full: 0.36 }, bpm: [68, 78], comp: 'skank', bass: 'dub', beat: 'dub', insts: { keys: 'organ', bed: null, bass: 'sub' }, echo: 0.6 },
  triphop: { tag: 'soul', feel: { light: 0.16, energy: 0.38, pulse: 0.66, grit: 0.66, space: 0.6, tension: 0.6, full: 0.5 }, bpm: [74, 90], swing: 0.57, comp: 'lazy', bass: 'dub', beat: 'triphop', insts: { keys: 'tine', bed: 'strings', bass: 'sub' }, air: 'vinyl' },
  cinematic: { tag: 'film', feel: { energy: 0.62, space: 0.94, full: 0.88, tension: 0.56, pulse: 0.3 }, bpm: [64, 92], comp: 'pulse', bass: 'root', beat: 'cinematic', insts: { keys: 'felt', bed: 'strings', bass: 'sub', lead: 'cello' } },
  ambient: { tag: 'ambient', feel: { energy: 0.06, pulse: 0.02, space: 0.96, full: 0.46, tension: 0.16 }, bpm: [54, 66], comp: 'bloom', bass: 'drone', beat: 'none', insts: { keys: 'glass', bed: 'pad', bass: 'sub' } },
  ballad: { tag: 'soul', feel: { energy: 0.24, pulse: 0.18, warmth: 0.8, space: 0.56, full: 0.4 }, bpm: [60, 74], comp: 'broken', bass: 'root', beat: 'soft', insts: { keys: 'felt', bed: 'strings', bass: 'upright' } },
};
export const BEATS = {
  ...GENRE_BEATS,
  none: {},
  heart: { heart: 'xo..xo..xo..xo..' },
  soft: { softkick: 'x.........o.....', brush: '....o.......x...', shaker: 'o.o.o.o.o.o.o.o.' },
  groove: { softkick: 'x.....o...x.....', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.oo' },
  drive: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'o.o.o.o.o.o.o.oo', openhat: '..o...x...o...x.' },
  disco: { kick: 'x...x...x...x...', clap: '....x.......x...', snare: '....o.......o...', hat: 'x.o.x.o.x.o.x.o.', openhat: '..x...x...x...x.', tamb: 'o.o.x.o.o.o.x.o.' },
  lofi: { softkick: 'x.....ox..x.....', brush: '....x.......x..o', hat: 'x.o.x.oox.o.x.o.' },
  jazz: { ride: 'x...x.o.x...x.o.', brush: '....o.......o...', softkick: 'o.........o.....', hat: '....x.......x...' },
  bossa: { softkick: 'x..xx..xx..xx..x', rim: 'x..o..x...x..o..', shaker: 'x.o.x.o.x.o.x.o.' },
  waltz: { softkick: 'x...........', brush: '....o...o...', tamb: '........o...' },
  gospel: { softkick: 'x.......o...', clap: '....x...x...', tamb: 'x.o.x.o.x.o.' },
  folk: { handlow: 'x.......x.o.....', hand: '....o..o....o..o', slap: '....x.......x...', shaker: 'x.o.x.o.x.o.x.o.' },
  soul: { softkick: 'x..o......xo....', snare: '....x..o.o..x...', hat: 'x.x.x.xxx.x.x.x.' },
  dub: { kick: '........x.......', rim: '........x.....o.', hat: 'o.x.o.x.o.x.o.x.' },
  triphop: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.o.x.oxx.o.x.o.' },
  cinematic: { heart: 'x.....x.........', handlow: 'x.......o.o.....' },
};
// Which 16ths the chords are struck on, how long each rings (in beats), and how.
export const COMPS = {
  ...Object.fromEntries(Object.entries(GENRE_COMPS).map(([k, alts]) => [k, { alts }])),
  sustain: { hits: [[0, 4, 1]] }, bloom: { hits: [[0, 4, 0.8]], roll: 0.35 }, broken: { arp: 'x.o.o.o.x.o.o.o.' }, pulse: { hits: [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 0.42, s % 8 ? 0.62 : 0.9]) },
  chop: { hits: [[2, 0.2, 0.8], [3, 0.12, 0.5], [6, 0.2, 0.9], [10, 0.2, 0.8], [11, 0.12, 0.5], [14, 0.22, 0.9]] },
  lazy: { hits: [[0, 1.7, 0.8], [7, 0.8, 0.5], [10, 1.4, 0.62]], late: 0.018 }, charleston: { hits: [[0, 1.1, 0.75], [6, 0.7, 0.66], [13, 0.5, 0.4]] }, bossa: { hits: [[0, 0.5, 0.8], [3, 0.6, 0.6], [6, 0.8, 0.7], [10, 0.6, 0.66], [13, 0.6, 0.6]] },
  waltz: { hits: [[4, 0.8, 0.55], [8, 0.8, 0.5]], low: true }, travis: { arp: 'x.oxo.oox.oxo.oo' }, skank: { hits: [[4, 0.2, 0.9], [12, 0.2, 0.9]] },
};

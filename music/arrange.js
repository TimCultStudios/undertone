// A song is a list of parts. It starts empty, and nothing is ever added that she did not ask for.
// Pure: the same state always gives the same plan.
import { stepsSaid } from '../feel/timing.js';
import { START } from '../feel/feelings.js';
import { pick } from './progressions.js';
import { BEATS, STYLES } from './styles.js';
import { isBass, isMade, labelMade, recipeOf } from '../audio/recipes.js';
import { clamp, lerp, mod } from './theory.js';
import { voiceOf } from './vocal.js';

export const INST_LABEL = { felt: 'felt piano', tine: 'electric piano', nylon: 'guitar', harp: 'harp', bells: 'music box', strings: 'strings', cello: 'cello', choir: 'choir', pad: 'warm synth', glass: 'glass', organ: 'organ', flute: 'flute', hum: 'soft synth', sub: 'deep bass', upright: 'double bass', synthbass: 'synth bass',
  bassguitar: 'bass guitar', eguitar: 'electric guitar', overdrive: 'distorted guitar', violin: 'violin', acid: 'acid bass', reese: 'growling bass', wobble: 'wobble bass', growl: 'talking bass', boom: '808 bass', donk: 'donk bass', rubber: 'rubber bass', sawbass: 'saw bass', logbass: 'log drum bass',
  housepiano: 'house piano', houseorgan: 'house organ', stab: 'synth stabs', pluck: 'plucked synth', trance: 'trance synth', clav: 'clavinet', chip: 'video game synth', blipper: 'blips', metal: 'metal bells', phonk: 'phonk cowbell', chop: 'vocal chops',
  supersaw: 'big saw synth', sawlead: 'saw lead', squarelead: 'square lead', hoover: 'hoover', whistler: 'whistle', darkpad: 'dark pad', airpad: 'airy pad', voxpad: 'voice pad', brass: 'brass', trumpet: 'trumpet', singer: 'wordless singer', sax: 'saxophone', clarinet: 'clarinet', accordion: 'accordion', marimba: 'marimba', kalimba: 'thumb piano', vibes: 'vibraphone', steelpan: 'steel drums', rain: 'rain', ocean: 'ocean', wind: 'wind', vinyl: 'vinyl crackle', night: 'crickets', fire: 'fire', river: 'river', birds: 'birds', thunder: 'thunder', chimes: 'wind chimes' };
// How each instrument plays when she names it and nothing more, and the middle of where it sounds like itself.
export const NATURE = {
  felt: { play: 'broken', at: 60, low: 33, high: 92 }, tine: { play: 'chords', at: 59, low: 36, high: 88 }, nylon: { play: 'broken', at: 57, low: 40, high: 82 }, harp: { play: 'broken', at: 65, low: 40, high: 94 },
  bells: { play: 'sparse', at: 80, low: 56, high: 96 }, strings: { play: 'long', at: 61, low: 38, high: 90 }, cello: { play: 'line', at: 52, low: 36, high: 72 }, choir: { play: 'long', at: 62, low: 43, high: 82 },
  pad: { play: 'long', at: 58, low: 36, high: 88 }, glass: { play: 'long', at: 68, low: 46, high: 94 }, organ: { play: 'long', at: 58, low: 36, high: 86 }, flute: { play: 'line', at: 74, low: 58, high: 91 },
  hum: { play: 'line', at: 67, low: 45, high: 88 }, sub: { play: 'low', at: 36, low: 26, high: 50 }, upright: { play: 'low', at: 38, low: 28, high: 55 }, synthbass: { play: 'low', at: 37, low: 28, high: 55 },
  bassguitar: { play: 'low', at: 38, low: 28, high: 57 }, eguitar: { play: 'broken', at: 58, low: 40, high: 86 }, overdrive: { play: 'chords', at: 50, low: 40, high: 84 }, violin: { play: 'line', at: 74, low: 55, high: 93 },
  ...Object.fromEntries(['acid', 'reese', 'wobble', 'growl', 'boom', 'donk', 'rubber', 'logbass', 'sawbass'].map((k) => [k, { play: 'low', at: 37, low: 28, high: 54 }])),
  housepiano: { play: 'chords', at: 62, low: 36, high: 90 }, houseorgan: { play: 'chords', at: 60, low: 36, high: 86 }, stab: { play: 'chords', at: 60, low: 38, high: 84 }, pluck: { play: 'broken', at: 68, low: 42, high: 96 }, trance: { play: 'broken', at: 71, low: 42, high: 96 }, clav: { play: 'chords', at: 56, low: 36, high: 82 },
  chip: { play: 'hook', at: 74, low: 42, high: 96 }, blipper: { play: 'hook', at: 77, low: 50, high: 97 }, metal: { play: 'sparse', at: 74, low: 42, high: 94 }, phonk: { play: 'hook', at: 70, low: 54, high: 91 }, chop: { play: 'hook', at: 68, low: 52, high: 83 },
  supersaw: { play: 'chords', at: 64, low: 38, high: 92 }, sawlead: { play: 'hook', at: 72, low: 50, high: 93 }, squarelead: { play: 'hook', at: 70, low: 50, high: 93 }, hoover: { play: 'hook', at: 62, low: 38, high: 83 }, whistler: { play: 'line', at: 80, low: 62, high: 97 },
  darkpad: { play: 'long', at: 54, low: 34, high: 81 }, airpad: { play: 'long', at: 66, low: 40, high: 91 }, voxpad: { play: 'long', at: 62, low: 42, high: 83 }, brass: { play: 'chords', at: 60, low: 38, high: 83 }, trumpet: { play: 'line', at: 70, low: 52, high: 87 }, singer: { play: 'line', at: 66, low: 50, high: 84 }, sax: { play: 'line', at: 63, low: 46, high: 83 }, clarinet: { play: 'line', at: 68, low: 50, high: 89 }, accordion: { play: 'chords', at: 64, low: 42, high: 89 },
  marimba: { play: 'broken', at: 66, low: 42, high: 95 }, kalimba: { play: 'broken', at: 72, low: 50, high: 95 }, vibes: { play: 'sparse', at: 69, low: 50, high: 93 }, steelpan: { play: 'broken', at: 72, low: 52, high: 93 },
};
const MADE = { bass: { play: 'low', at: 37, low: 28, high: 54 }, lead: { play: 'hook', at: 69, low: 48, high: 93 }, pad: { play: 'long', at: 60, low: 36, high: 89 }, stab: { play: 'chords', at: 62, low: 40, high: 91 } };
export const natureOf = (inst) => NATURE[inst] || (isMade(inst) ? MADE[inst.split(':')[1]] || MADE.lead : null);
export const instLabel = (inst) => INST_LABEL[inst] || (isMade(inst) ? labelMade(inst) : inst);
const HELD = new Set(['strings', 'cello', 'violin', 'choir', 'pad', 'glass', 'organ', 'flute', 'hum', 'sub']), SOLO = new Set(['cello', 'violin', 'flute', 'hum', 'trumpet', 'sax', 'singer', 'clarinet', 'whistler', 'squarelead', 'sawlead', 'hoover', 'chip', 'blipper', 'phonk', 'chop']);
export const held = (inst) => HELD.has(inst) || !!recipeOf(inst)?.held;
export const solo = (inst) => SOLO.has(inst) || isBass(inst) || (isMade(inst) && inst.startsWith('made:lead'));
// One drum on its own, played the plain way.
export const DRUM_PATTERNS = {
  heart: BEATS.heart, kick: { kick: 'x.......x.......' }, softkick: { softkick: 'x.......x.......' }, floor: { kick: 'x...x...x...x...' }, snare: { snare: '....x.......x...' }, clap: { clap: '....x.......x...' }, rim: { rim: '....x.......x...' }, hat: { hat: 'x.o.x.o.x.o.x.o.' },
  shaker: { shaker: 'x.o.x.o.x.o.x.o.' }, tamb: { tamb: '....x.......x...' }, brush: { brush: 'o...x...o...x...' }, ride: { ride: 'x...x.o.x...x.o.' }, hand: { handlow: 'x.......x.......', hand: '......o.....o...' }, slow: { handlow: 'x...............' }, cymbal: { swell: 'x...............' }, tick: { rim: 'o...o...o...o...' },
  kick909: { kick909: 'x...x...x...x...' }, kick808: { kick808: ['x.....x...x.....', 'x.....x....x..x.'] }, hardkick: { hardkick: 'x...x...x...x...' }, thud: { thud: 'x...x...x...x...' }, snare808: { snare808: '....x.......x...' }, snare909: { snare909: '....x.......x...' }, trapsnare: { trapsnare: '........x.......' }, clap909: { clap909: '....x.......x...' }, snap: { snap: '....x.......x...' },
  hat909: { hat909: 'x.o.x.o.x.o.x.oo' }, openhat909: { openhat909: '..x...x...x...x.' }, hat808: { hat808: ['x.x.x.xxx.x.xrx.', 'x.x.xtx.x.x.x.rr'] }, crash: { crash: ['x...............', '................', '................', '................'] }, cowbell: { cowbell: ['x..x..x...x.x...', 'x..x..x...x..x..'] },
  conga: { conga: ['...x..xo...x..xo', '...x..xo...x.xx.'], congalow: ['x.........x.....', 'x.......x.......'] }, tumba: { tumba: ['x..x..x.....x...', 'x..x..x...x.x.o.'] }, surdo: { surdo: 'o.......x.......' }, tamborim: { tamborim: ['x.x.xx.x.x.xx.x.', 'x.x.xx.x.x.xx.xx'] }, agogo: { agogo: ['x..x....x.x.....', 'x..x....x...x...'], agogolow: ['......x.......x.', '......x...x.....'] },
  tom: { tomhigh: ['............x.x.', '..........x.....'], tomlow: ['x.....x.......x.', 'x.....x.....x.x.'] }, blip: { blip: ['x..x..x..x..x.x.', '..x..x.x..x..x..'] }, zap: { zap: ['......x.........', '..............x.'] }, shout: { shout: ['....x...........', '....x.......x...'] }, cuica: { cuica: ['..x..x....x.x...', '..x..x..x...x.x.'] }, logdrum: { logdrum: ['...x..xx..x...x.', '..xx.....x...x..'] }, scratch: { scratch: ['............x.xx', '......x.x.......'] },
  impact: { impact: ['x...............', '................', '................', '................'] }, riser: { riser: ['................', '................', 'x...............', '................'] }, downer: { downer: ['x...............', '................', '................', '................'] },
};
// The long ones are stretched to fit the bars they fill, so a rise always lands on the next downbeat.
export const FILLS = { riser: 8, downer: 4 };
export const DRUM_LABEL = { heart: 'heartbeat', kick: 'kick drum', softkick: 'soft kick', floor: 'steady kick', snare: 'snare', clap: 'claps', rim: 'wood tap', hat: 'hi-hat', shaker: 'shaker', tamb: 'tambourine', brush: 'brushes', ride: 'ride cymbal', hand: 'hand drum', slow: 'big slow drum', cymbal: 'cymbal swell', tick: 'ticking',
  kick909: 'club kick', kick808: '808 kick', hardkick: 'distorted kick', thud: 'deep kick', snare808: '808 snare', snare909: 'club snare', trapsnare: 'trap snare', clap909: 'club clap', snap: 'finger snaps', hat909: 'club hi-hat', openhat909: 'open hi-hat', hat808: 'trap hi-hats', crash: 'crash cymbal', cowbell: 'cowbell', conga: 'congas', tumba: 'baile drums', surdo: 'surdo drum', tamborim: 'tamborim', agogo: 'agogo bells', tom: 'toms', blip: 'electronic blips', zap: 'laser zaps', shout: 'shouts', cuica: 'cuica', logdrum: 'log drum', scratch: 'record scratches', impact: 'big hit', riser: 'riser', downer: 'falling sweep' };

export const fresh = (seed = 1) => ({ parts: [], count: 0, last: null, feel: { ...START }, key: mod(seed * 5 + 2, 12), mode: null, chords: null, bpm: null, speed: 1, beats: 4, swing: null, style: null, harmony: null, seed, turn: 0, lift: 0 });
export const tonal = (p) => p.kind === 'inst' || p.kind === 'hum' || p.kind === 'vocal';
export const audible = (s) => s.parts.filter((p) => !p.off);
export const labelOf = (p) => p.kind === 'hum' ? 'your line' : p.kind === 'vocal' ? voiceOf(p).label : p.kind === 'beat' ? DRUM_LABEL[p.inst] || (p.inst === 'soft' || p.inst === 'groove' || p.inst === 'drive' ? 'drums' : `${p.inst} beat`) : instLabel(p.inst);

// How it is played, when she asked for something particular.
export const ways = (p) => [p.steps && stepsSaid(p.steps), p.comp === 'arp' && 'arpeggiated', p.spin && 'spinning speaker'].filter(Boolean);

// The part's job, which decides where it sits in the room.
function job(p) {
  if (p.kind === 'vocal') return 'voice';
  if (p.kind !== 'inst') return p.kind === 'hum' ? (p.voice === 'bass' ? 'bass' : 'lead') : p.kind;
  if (p.play === 'low' || isBass(p.inst)) return 'bass';
  return { line: 'lead', hook: 'lead', sparse: 'spark', long: 'bed', drone: 'bed', swell: 'bed', tremble: 'bed' }[p.play] || 'keys';
}

// The pace a song has before anything sets it: its feeling, and a little of its own character. Taken once, when the first sound arrives.
export const natural = (s) => { const g = STYLES[s.style], u = mod(s.seed * 0.618, 1); return Math.round(g ? lerp(g.bpm[0], g.bpm[1], u) : 52 + s.feel.energy * 36 + s.feel.pulse * 30 + u * 16); };

export function arrange(s) {
  const f = s.feel, g = STYLES[s.style], bpm = clamp((s.bpm ?? natural(s)) * s.speed, 40, 180), line = s.chords ? null : pick(f, STYLES[s.harmony], s.seed + s.turn * 101, null);
  const mode = s.mode || line?.mode || (f.light > 0.5 ? 'major' : 'aeolian');
  const chords = (s.chords || line.chords).map((c) => ({ root: mod(c.root ?? s.key + c.off, 12), q: thin(c.q, f, !!s.chords), bars: c.bars || 1 }));
  const seen = {}, parts = s.parts.map((p) => {
    const n = natureOf(p.inst), role = job(p), nth = seen[role] = (seen[role] ?? -1) + 1, loud = (p.loud || 0) + s.lift * 0.25;
    return {
      ...p, role, nth, on: p.off ? 0 : (p.level ?? 1) * 10 ** (clamp(loud, -1.6, 1.4) * 9 / 20), touch: clamp((p.touch ?? lerp(0.42, 0.76, f.energy)) + (p.loud || 0) * 0.14 + s.lift * 0.12, 0.16, 1),
      at: n ? Math.round(clamp(n.at + (p.high || 0) * (n.high - n.low) * 0.34 + (p.play === 'line' && n.play === 'long' ? 8 : 0), n.low + 5, n.high - 7)) : 60,
      bright: clamp((p.bright || 0) + (f.light - 0.5) * 0.5 - (f.warmth - 0.55) * 0.3, -1, 1), far: clamp((p.far || 0) + (f.space - 0.55) * 0.5, -1, 1), pace: p.pace || 0, seed: s.seed * 31 + (p.sow ?? p.n) * 7 + (p.turn || 0) * 1009,
    };
  });
  return { feel: f, bpm: Math.round(bpm * 10) / 10, beats: s.beats, key: s.key, mode, chords, bars: chords.reduce((a, c) => a + c.bars, 0), parts, swing: s.swing ?? g?.swing ?? 0.5, style: g ? s.style : null, pump: g?.pump || 0, club: !!g?.club, echo: 0.1 + f.space * 0.16, seed: s.seed, lift: s.lift, line: line?.line || 'yours' };
}
// A plain feeling wants plain chords; an aching or rich one can hold the extra colours.
function thin(q, f, hers) {
  if (hers || f.tension + f.full > 0.5) return q;
  return { m9: 'madd9', maj9: 'add9', m11: 'madd9', maj7: 'add9', m7: 'm', 13: '9', '9sus': 'sus4', '7b9': '7' }[q] ?? q;
}

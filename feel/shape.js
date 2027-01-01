// Going deeper on one sound: what can be changed about it, in plain words, and what she means when she says it out loud.
import { act } from './follow.js';
import { arrange, labelOf, natureOf, DRUM_LABEL, DRUM_PATTERNS, FILLS, INST_LABEL, NATURE, instLabel } from '../music/arrange.js';
import { BEATS } from '../music/styles.js';
import { isBass } from '../audio/recipes.js';
import { drumsOf, writePart } from '../music/compose.js';
import { perform } from './parts.js';
import { clamp, lerp } from '../music/theory.js';

const all = ['inst', 'beat', 'air', 'vocal', 'hum'], notes = ['inst'], most = ['inst', 'beat', 'vocal', 'hum'];
// Every slider: the field it sets, the word at each end, its range, where it rests, and which kinds of sound it means anything for.
// `mix` ones change what is already sounding. The rest change the notes, so they wait until she lets go.
export const SLIDERS = [
  { k: 'level', ends: ['Quieter', 'Louder'], min: 0.15, max: 1.8, rest: 1, kinds: all, mix: true },
  { k: 'bright', ends: ['Darker', 'Brighter'], min: -1, max: 1, rest: 0, kinds: all, mix: true },
  { k: 'far', ends: ['Closer', 'Further'], min: -1, max: 1, rest: 0, kinds: all, mix: true },
  { k: 'side', ends: ['Left', 'Right'], min: -1, max: 1, rest: 0, kinds: all, mix: true },
  { k: 'echo', ends: ['No echo', 'Echo'], min: -1, max: 1, rest: 0, kinds: most, mix: true },
  { k: 'drive', ends: ['Clean', 'Rough'], min: 0, max: 1, rest: 0, kinds: most, mix: true },
  { k: 'high', ends: ['Lower', 'Higher'], min: -1, max: 1, rest: 0, kinds: ['inst', 'hum'] },
  { k: 'pitch', ends: ['Lower', 'Higher'], min: -1, max: 1, rest: 0, kinds: ['beat'] },
  { k: 'touch', ends: ['Gentler', 'Harder'], min: 0.2, max: 1, rest: null, kinds: ['inst', 'beat'] },
  { k: 'length', ends: ['Shorter', 'Longer'], min: -1, max: 1, rest: 0, kinds: notes },
  { k: 'ease', ends: ['Sharp start', 'Fades in'], min: -1, max: 1, rest: 0, kinds: notes },
];
const fill = (p) => p.kind === 'beat' && !!FILLS[p.inst];
export const slidersFor = (p) => SLIDERS.filter((s) => s.kinds.includes(p.kind) && !(fill(p) && ['pitch', 'touch'].includes(s.k))).map((s) => (s.k === 'echo' && (p.kind === 'beat' || isBass(p.inst)) ? { ...s, ends: ['Dry', 'Echo'], min: 0 } : s));
// Where a slider sits. How hard something is played follows the mood until she sets it herself.
export const valueOf = (s, p, state) => p[s.k] ?? s.rest ?? (s.k === 'touch' ? lerp(0.42, 0.76, state.feel.energy) : 0);

export const kit = (p) => (p.kind === 'beat' && !DRUM_LABEL[p.inst] ? drumsOf(p) : []);
export const drumName = (d) => DRUM_LABEL[d] || { tomlow: 'low tom', tomhigh: 'high tom', tommid: 'middle tom' }[d] || d;

const WAYS = [['long', 'Long notes', { play: 'long' }], ['chords', 'Chords', { play: 'chords' }], ['pulse', 'Pulsing', { play: 'pulse' }], ['broken', 'Rippling', { play: 'broken' }], ['arp', 'Arpeggiated', { play: 'broken', comp: 'arp' }], ['line', 'A tune', { play: 'line' }], ['hook', 'A riff', { play: 'hook' }], ['sparse', 'A few notes', { play: 'sparse' }], ['swell', 'Swelling', { play: 'swell' }]];
const LOWS = [['low', 'Bassline', { play: 'low' }], ['walk', 'Walking', { play: 'low', comp: 'walk' }], ['octaves', 'Bouncing', { play: 'low', comp: 'octaves' }], ['long', 'Long notes', { play: 'long' }], ['pulse', 'Pulsing', { play: 'pulse' }], ['arp', 'Arpeggiated', { play: 'broken', comp: 'arp' }]];
// A sound named for the way it played takes its plain name once it plays another way.
const PLAYED = /\b(?:arp\w*|rippl\w*|long|held|puls\w*|walk\w*|bounc\w*|octave\w*|chords?|riff\w*|swell\w*|trembl\w*|melod\w*|tune|notes?|strum\w*|pick\w*|slow|fast)\b/i;
export const waysFor = (p) => (p.kind !== 'inst' ? [] : (isBass(p.inst) ? LOWS : WAYS).map(([k, name, set]) => ({ k, name, set: { comp: null, steps: null, ...set, ...(PLAYED.test(p.words || '') && { words: labelOf(p) }) } })));
export const wayOf = (p) => (p.steps ? null : (p.play === 'low' && ['walk', 'octaves'].includes(p.comp)) || (p.play === 'broken' && p.comp === 'arp') ? p.comp : p.play);

// The notes a sound would play, so a button that would change nothing is never offered.
const score = (state, p) => { const plan = arrange({ ...state, parts: state.parts.map((x) => (x.id === p.id ? { ...p, off: false } : x)) }), q = plan.parts.find((x) => x.id === p.id), out = []; for (let b = 0; b < 8; b++) for (const e of writePart(plan, q, b)) out.push(`${b}:${Math.round(e.t * 4)}:${e.m}:${e.drum || ''}`); return out.sort().join(); };
export const another = (state, p) => { if (p.kind !== 'inst' || p.melody) return null; const now = score(state, p); for (let i = 1; i <= 6; i++) { const turn = (p.turn || 0) + i; if (score(state, { ...p, turn }) !== now) return { turn }; } return null; };
export const paces = (state, p) => { if (p.kind !== 'inst' && p.kind !== 'beat') return []; const s = [-1, 0, 1].map((pace) => score(state, { ...p, pace })), L = [[-1, 'Slower'], [0, 'Normal'], [1, 'Quicker']]; return new Set(s).size < 2 ? [] : L.filter((_, i) => i === 1 || s[i] !== s[1]).map(([pace, name]) => ({ pace, name })); };

// Other sounds of the same kind it could be.
const cap = (s) => s[0].toUpperCase() + s.slice(1), named = (L) => L.map(([value, n]) => ({ value, name: cap(n) })).sort((a, b) => a.name.localeCompare(b.name));
const INSTS = Object.keys(INST_LABEL).filter((k) => NATURE[k]), AIR = Object.keys(INST_LABEL).filter((k) => !NATURE[k]), KITS = [...new Set([...Object.keys(DRUM_PATTERNS), ...Object.keys(BEATS)])].filter((k) => !DRUM_LABEL[k]);
export function soundsFor(p) {
  const L = p.kind === 'inst' ? named(INSTS.filter((k) => isBass(k) === isBass(p.inst)).map((k) => [k, instLabel(k)])) : p.kind === 'air' ? named(AIR.map((k) => [k, instLabel(k)])) : p.kind === 'beat' ? (DRUM_LABEL[p.inst] ? named(Object.entries(DRUM_LABEL)) : named(KITS.map((k) => [k, { soft: 'soft drums', groove: 'steady drums', drive: 'driving drums' }[k] || labelOf({ kind: 'beat', inst: k })]))) : [];
  return L.length && !L.some((x) => x.value === p.inst) ? [{ value: p.inst, name: cap(labelOf(p)) }, ...L] : L;
}
export function swapped(state, p, inst) {
  if (inst === p.inst) return p; const name = labelOf({ ...p, inst }), r = perform({ ...state, parts: [p], last: p.id }, [{ op: 'swap', kind: p.kind, inst, name, plain: name, words: name, match: [p.id], set: {}, by: {} }]).state.parts[0];
  return { ...r, inst, play: p.kind === 'inst' ? r.play || natureOf(inst)?.play : r.play, mix: undefined };
}

// --- said out loud while it is open
const PASS = /^(?:go back|undo|undo that|stop|pause|play|stop the music|play the (?:song|music)|keep this|export|(?:open|close|show|hide) the (?:timeline|dictionary))$/, CLOSE = /^(?:please )?(?:close|hide|shut|exit|done|i'm done|finished)(?: (?:it|this|that|the))?(?: ?(?:edit|editor|panel|sound))*$/;
const ALONE = /\b(?:on its own|by itself|solo(?: it| this| that)?|isolate (?:it|this|that)|hear (?:it|this|that) alone)\b/, BACK = /^(?:please )?(?:put|change|set) (?:it|this|that) back\b|^reset\b|^(?:back )?how it was\b/, AGAIN = /\b(?:another|different|new|change the|try another) (?:pattern|version|variation|melody|tune|riff|one)\b/;
const TURN = [
  ['length', /\b(?:shorter|snipp\w+|staccato|choppier|tighter)\b/, -1], ['length', /\blonger\b|\bring out\b|\blet (?:it|them) ring\b/, 1],
  ['ease', /\b(?:sharper|snappier|punchier|quicker|harder|faster) (?:start|attack)\b|\b(?:snappier|punchier)\b/, -1], ['ease', /\bfad(?:e|es|ing) in\b|\b(?:softer|slower|gentler|smoother) (?:start|attack)\b|\bease in\b/, 1],
  ['drive', /\b(?:cleaner|clean|less (?:rough|dirty|gritty|distort\w*|crunch\w*|fuzz\w*))\b/, -1], ['drive', /\b(?:rougher|rough|dirtier|dirty|grittier|gritty|distort\w*|crunch\w*|fuzz\w*)\b/, 1],
  ['echo', /\b(?:less|no|without|remove the|take (?:off|out) the) echo\b|\b(?:drier|dryer|dry)\b/, -1], ['echo', /\becho\w*\b/, 1],
];
const SIDE = /\b(?:to|on|towards?) the (?:\w+ )?(left|right)\b|\b(?:hard|far|pan\w*|more|further|slightly|a bit) (left|right)\b|^(left|right)$/, much = (t) => (/\b(?:bit|slightly|little|touch|tad)\b/.test(t) ? 0.2 : /\b(?:much|lot|way|really|very|heaps|hard|far|all the way|super)\b/.test(t) ? 0.8 : 0.4);
const snap = (v, s) => clamp(Math.round(v * 100) / 100, s.min, s.max);
// Gives back { part } with the change made, { cmd }, or null when it was meant for the song.
export function heard(text, state, p) {
  const t = text.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!t || PASS.test(t)) return null; if (CLOSE.test(t)) return { cmd: 'close' }; if (BACK.test(t)) return { cmd: 'back' }; if (AGAIN.test(t) && !/^(?:add|play)\b/.test(t)) return { cmd: 'again' };
  const k = much(t), has = (key) => slidersFor(p).find((s) => s.k === key), by = (key, v) => { const s = has(key); return s && { part: { ...p, [key]: snap(valueOf(s, p, state) + v, s) } }; };
  // One drum of a kit: "quieter hats", "no clap", "turn the snare up".
  const ds = kit(p).filter((x) => drumName(x).toLowerCase().split(/[\s-]+/).filter((w) => !['club', 'big', 'soft', 'steady', 'open', 'deep', 'drum', 'drums', 'trap', 'distorted'].includes(w)).some((w) => new RegExp(`\\b${w.replace(/s$/, '')}s?\\b`).test(t)));
  const d = ds[0]; if (d && !/^add\b/.test(t)) { const was = p.mix?.[d] ?? 1, v = /\b(?:no|without|remove|mute|lose|drop|cut|take (?:out|away|off)|get rid of)\b/.test(t) ? 0 : /\b(?:quieter|softer|down|less|lower)\b/.test(t) ? was - k : /\b(?:louder|up|more|harder)\b/.test(t) ? was + k : /\b(?:back|unmute|normal)\b/.test(t) ? 1 : null; if (v != null) return { part: { ...p, mix: { ...p.mix, ...Object.fromEntries(ds.map((x) => [x, clamp(Math.round(v * 100) / 100, 0, 1.6)])) } }, did: `${cap(drumName(d))} ${v <= 0 ? 'out' : v < was ? 'quieter' : 'louder'}` }; }
  const solo = { ...state, parts: [{ ...p, off: false }], last: p.id }, r = act(text, solo); if (ALONE.test(t) && (!r.cmd || r.cmd === 'alone')) return { cmd: 'alone' };
  if (r.cmd || r.state.parts.length !== 1 || r.missing || (r.hows.length && r.hows.every((h) => h === 'again'))) return null;
  const s = t.match(SIDE), side = s && (s[1] || s[2] || s[3]); if (side) return by('side', (side === 'left' ? -1 : 1) * Math.max(0.3, k)); if (/\b(?:in|to|back to) the (?:middle|centre|center)\b/.test(t)) return { part: { ...p, side: 0 } };
  for (const [key, re, way] of TURN) if (re.test(t) && has(key) && !r.hows.includes('swap')) return by(key, way * k);
  const q = r.state.parts[0]; if (q.id === p.id && JSON.stringify({ ...q, off: p.off }) !== JSON.stringify(p)) return { part: { ...q, off: p.off } };
  // A feeling said about one sound moves that sound, and leaves the mood of the song where it is.
  const a = solo.feel, b = r.state.feel, dl = (b.light - a.light) * 1.3 - (b.warmth - a.warmth) * 0.9, df = (b.space - a.space) * 1.6, de = (b.energy - a.energy) * 1.2, pace = Math.sign((r.state.speed || 1) * (r.state.bpm || 1) - (state.speed || 1) * (state.bpm || 1));
  if (pace && Math.abs(de) < 0.01 && ['inst', 'beat'].includes(p.kind)) return { part: { ...p, pace: clamp((p.pace || 0) + pace, -1, 1) } }; if (Math.abs(dl) + Math.abs(df) + Math.abs(de) < 0.03) return null;
  return { part: { ...p, bright: clamp((p.bright || 0) + dl, -1, 1), far: clamp((p.far || 0) + df, -1, 1), ...(['inst', 'beat'].includes(p.kind) ? { touch: clamp(valueOf({ k: 'touch' }, p, state) + de, 0.2, 1) } : { level: clamp((p.level ?? 1) + de, 0.15, 1.8) }) } };
}
// What changed, for the line of words on screen.
export function told(a, b) {
  if (a.inst !== b.inst) return `Now ${labelOf(b)}`; if (wayOf(a) !== wayOf(b)) { const w = waysFor(b).find((x) => x.k === wayOf(b)); if (w) return w.name; } for (const s of [...SLIDERS].reverse()) { const d = (b[s.k] ?? s.rest ?? 0) - (a[s.k] ?? s.rest ?? 0); if (Math.abs(d) < 0.02) continue; const w = { side: ['More to the left', 'More to the right'], echo: ['Less echo', 'More echo'], drive: ['Cleaner', 'Rougher'], length: ['Shorter notes', 'Longer notes'], ease: ['A sharper start', 'Fades in more'], far: ['Closer', 'Further away'] }[s.k] || s.ends; return w[d > 0 ? 1 : 0]; }
  if ((a.pace || 0) !== (b.pace || 0)) return (b.pace || 0) > (a.pace || 0) ? 'Quicker' : 'Slower'; if ((a.loud || 0) !== (b.loud || 0)) return (b.loud || 0) > (a.loud || 0) ? 'Louder' : 'Quieter'; return 'Changed';
}

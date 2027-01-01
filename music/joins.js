// What happens to the notes when one stretch of music gives way to the next. The engine plays by these rules and the
// pictures of sound on the timeline are drawn by them, so what is seen is what is heard.
import { chordAt, composeBar } from './compose.js';
import { tonal } from './arrange.js';
import { scoreOf } from './vocal.js';

export const on = (plan) => plan.parts.filter((p) => p.on > 0.001);
export const keyOf = (p) => JSON.stringify([p.chords, p.key, p.mode]);
// What a part is made of. If any of it changes, the notes already sounding give way to the new ones.
const make = (p) => JSON.stringify([p.kind, p.inst, p.play, p.comp, p.at, p.pace, p.steps, p.voiced, p.on > 0.001, p.turn || 0]);
// Which parts start their notes again. `moved`: the harmony or the count is different. `tune(p, old)`: so is the melody.
export function redone(old, plan, moved, tune) { const before = new Map(old ? old.parts.map((p) => [p.id, p]) : []); return new Set(on(plan).filter((p) => { const o = before.get(p.id); return !o || make(o) !== make(p) || (moved && tonal(p)) || tune(p, o) || (p.kind === 'vocal' && scoreOf(old, o).key !== scoreOf(plan, p).key); }).map((p) => p.id)); }
// Long notes that would already be sounding come in where they are. `m` is the bar of the pattern, `b` the beat it starts on.
export function carried(view, m, b, cut, redo) {
  const out = [], head = new Map(view.parts.map((p) => [p.id, p.head])), bring = (e, s, k) => {
    // A block that opens part of the way up a riser comes in at that height. Nothing from before the block was there is brought along.
    if (e.fit) { const h = head.get(e.part); if (h != null && m - k + (s - b + k * view.beats) / view.beats >= h - 0.01 && redo.has(e.part) && s < cut - 0.03 && s + e.d > cut + 0.05) out.push({ ...e, b: cut, d: s + e.d - cut, skip: cut - s, full: e.d }); return; }
    if (k > back) return;
    if (e.inst === 'sing') { if (redo.has(e.part) && s < cut - 0.03 && s + e.d > cut + 0.05) out.push({ ...e, b: cut, d: s + e.d - cut, from: e.from + cut - s }); return; } if (redo.has(e.part) && !e.drum && s < cut - 0.03 && s + e.d > cut + 0.4) out.push({ ...e, b: cut + ((s % 0.1) + 0.1) % 0.1 * 0.3, d: s + e.d - cut, swell: e.swell && Math.min(e.swell, 0.3), own: null, curve: null, slice: null, inst: e.inst === 'voice' ? null : e.inst }); };
  const back = Math.min(chordAt(view, m).into, m), far = view.parts.some((p) => p.head != null && redo.has(p.id) && p.kind === 'beat') ? Math.ceil(8 / view.beats) : 0; for (let k = Math.max(back, far); k > 0; k--) for (const e of composeBar(view, m - k)) bring(e, b - k * view.beats + e.t, k);
  for (const e of composeBar(view, m)) if (e.role !== 'spark') bring(e, b + e.t, 0); return out;
}
// How a note lets go when its part leaves, or is played another way.
export const letGo = (role, gone) => (gone ? 0.12 : role === 'bed' ? 0.42 : role === 'bass' ? 0.07 : 0.2);
// The plan as a timeline plays it: each part counted from where its own block is counted from, over the chords of the song.
export const placed = (plan, origin, at) => ({ ...plan, parts: plan.parts.map((p) => { const a = at[p.id]; return a ? { ...p, lag: origin - a.at, head: a.head - origin, ...(p.melody ? { melody: { ...p.melody, from: 0 } } : {}) } : p; }) });
// The plan with each tune counted from where it comes in.
export const counted = (plan, origin, from) => ({ ...plan, parts: plan.parts.map((p) => (p.melody ? { ...p, melody: { ...p.melody, from: from(p) - origin } } : p)) });

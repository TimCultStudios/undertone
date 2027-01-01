// A session laid out over time: one lane for each part, and a clip for every stretch in which it sounded one way.
// Pure. Places are counted in bars and always fall on a beat, so anything moved still lands in time. The chords and the song itself turn on whole bars.
import { FILLS, arrange, labelOf, natural, tonal, ways } from './arrange.js';
import { keyOf, on } from './joins.js';
import { clamp, mod } from './theory.js';
import { enters } from './vocal.js';

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), songOf = ({ parts, count, last, gone, ...song }) => song, tidy = ({ off, ...p }) => ({ ...p, off: false });
// Who sits where in the mix goes by who came first, so a block sounds the same whichever row it is on.
const bySeat = (a, b) => (a.sow ?? a.n ?? 0) - (b.sow ?? b.n ?? 0), byTime = (a, b) => a.from - b.from, grow = (line) => ({ ...line, end: Math.max(1, ...line.clips.map((c) => Math.ceil(c.to - 1e-6))) });
// The same place is always the same number, whichever way it was reached. 420 divides evenly by every count of beats up to seven.
const neat = (x) => Math.round(x * 420) / 420;
let made = 0; const uid = () => `c${Date.now().toString(36)}${(made++).toString(36)}`;
// The same tempo throughout unless she changed it. A song that never had one takes the one it was playing at.
const paced = (s) => ({ ...s, bpm: s.bpm ?? natural(s) });

export function fromHistory(events, seconds, about = {}) {
  const E = events.filter((e, i) => i === events.length - 1 || events[i + 1].t > e.t + 1e-3), at = []; let b = 0;
  E.forEach((e, i) => { if (i) { const p = E[i - 1].state; b += (e.t - E[i - 1].t) * arrange(p).bpm / 60 / p.beats; } at.push(Math.round(b)); });
  const tail = E.at(-1), end = tail ? Math.max(at.at(-1) + 1, Math.round(b + Math.max(0, seconds - tail.t) * arrange(tail.state).bpm / 60 / tail.state.beats)) : 1, songs = [], lanes = [], clips = [];
  E.forEach((e, i) => {
    const to = at[i + 1] ?? end; if (to <= at[i]) return; const song = songOf(paced(e.state)); if (!songs.length || !same(songs.at(-1).song, song)) songs.push({ at: at[i], song });
    for (const p of e.state.parts) { if (p.off) continue; if (!lanes.some((l) => l.id === p.id)) lanes.push({ id: p.id, off: false }); const was = clips.findLast((c) => c.lane === p.id); if (was && was.to === at[i] && same(was.part, tidy(p))) was.to = to; else clips.push({ id: uid(), lane: p.id, from: at[i], to, part: tidy(p) }); }
  });
  if (songs.length) songs[0].at = 0; return settle(grow({ v: 1, ...about, songs, lanes, clips, last: null }));
}
const songAt = (line, bar) => (line.songs.findLast((s) => s.at <= bar) || line.songs[0]).song;
export const beatsAt = (line, bar) => songAt(line, bar).beats || 4;
// The nearest beat.
export const snap = (line, bar) => { bar = Math.max(0, bar); const n = Math.floor(bar + 1e-6), B = beatsAt(line, n); return neat(n + Math.round((bar - n) * B) / B); };
// How far something at `from` really goes when it is pushed by `by`, and a block carried that far with all it holds.
const far = (line, from, by) => neat(snap(line, from + by) - from), slid = (c, d) => ({ ...c, from: neat(c.from + d), to: neat(c.to + d), at: neat(c.at + d), head: neat(c.head + d) });
export function stateAt(line, bar) {
  const parts = line.lanes.flatMap((l) => { const c = line.clips.find((x) => x.lane === l.id && x.from <= bar && x.to > bar); return c ? [{ ...c.part, off: l.off }] : []; });
  return { ...songAt(line, bar), parts: parts.sort(bySeat), count: Math.max(0, ...line.clips.map((c) => c.part.n || 0)), last: parts.some((p) => p.id === line.last) ? line.last : parts.at(-1)?.id ?? null };
}
// Every block carries its own count: `at` is the bar its sound is counted from, and `head` the first bar it was ever heard in.
// Moving a block takes both along, and trimming one leaves both alone, so what is inside it never changes: an edge only
// uncovers it or covers it up. The chords belong to the song, not to a block. `roots` says where they are counted from:
// from bar `at` on, they count from bar `from`. None of it moves because something else did.
const edges = (line) => [...new Set([0, ...line.songs.map((s) => s.at), ...line.clips.flatMap((c) => [c.from, c.to]), ...(line.roots || []).map((r) => r.at)])].filter((b) => b < line.end).sort((a, b) => a - b);
const rootAt = (line, bar) => line.roots.findLast((r) => r.at <= bar)?.from ?? 0;
// A piece that was played live, or kept before blocks had counts of their own, gets them from how it was heard.
export function settle(line) {
  if (line.roots) return line; let origin = 0, old = null; const O = edges(line).map((bar) => { const plan = arrange(stateAt(line, bar)); if (old && (keyOf(old) !== keyOf(plan) || old.beats !== plan.beats || enters(old, plan) || (on(plan).some(tonal) && !on(old).some(tonal)))) origin = bar; old = plan; return { at: bar, from: origin }; });
  // One that ran on while the count began again keeps the count it spent the longest under.
  const most = (c) => { const n = new Map(); O.forEach((o, i) => { const bars = Math.min(c.to, O[i + 1]?.at ?? line.end) - Math.max(c.from, o.at); if (bars > 0) n.set(o.from, (n.get(o.from) || 0) + bars); }); let best = 0, top = 0; for (const [k, v] of n) if (v > top) { top = v; best = k; } return best; };
  return { ...line, roots: O.filter((o, i) => !i || o.from !== O[i - 1].from), clips: line.clips.map((c) => ({ ...c, at: c.part.kind === 'air' ? c.from : c.part.melody ? tunes(line, c.from)[c.lane] : most(c), head: c.from })) };
}
// Every place where the sound changes, with what to play from there and where everything in it is counted from.
const laid = new WeakMap();
export function points(line) {
  let P = laid.get(line); if (P) return P; const L = settle(line);
  P = edges(L).map((bar) => ({ bar, beat: beatAt(L, bar), sec: secAt(L, bar), plan: arrange(stateAt(L, bar)), origin: rootAt(L, bar), at: counts(L, bar) })); laid.set(line, P); return P;
}
function counts(line, bar) { const o = {}; for (const c of line.clips) if (c.from <= bar && c.to > bar) { o[c.lane] = { at: c.at, head: c.head }; if (c.part.kind === 'air') { const f = first(line, c); o[c.lane] = { at: f.at, head: f.head, sec: secAt(line, f.at) }; } } return o; }
// Weather runs straight on through blocks that touch, so it is counted from the first of them.
export const first = (line, c) => { for (let p; (p = line.clips.find((x) => x.lane === c.lane && x.to === c.from && x.part.inst === c.part.inst)); ) c = p; return c; };
// Where each tune came in: the start of the unbroken run of blocks that carry it.
function tunes(line, bar) {
  const from = {}; for (const c of line.clips) { if (!c.part.melody || c.from > bar || c.to <= bar) continue; let f = c; for (let p; (p = line.clips.find((x) => x.lane === c.lane && x.to === f.from)) && same(p.part.melody?.notes, c.part.melody.notes); ) f = p; from[c.lane] = f.from; } return from;
}
// What is playing in a bar, and its place.
export const placeAt = (line, bar) => { bar = clamp(bar, 0, line.end - 1e-3); const n = Math.floor(bar + 1e-6), p = points(line).findLast((x) => x.bar <= bar + 1e-6); return { plan: p.plan, place: { n, origin: p.origin, at: p.at, sec: secAt(line, n) } }; };

const maps = new WeakMap();
function map(line) {
  let m = maps.get(line.songs); if (m) return m; m = []; for (const s of line.songs) { const p = m.at(-1), n = s.at - (p?.bar ?? 0), beats = s.song.beats, spb = 60 / arrange({ ...s.song, parts: [] }).bpm; m.push({ bar: s.at, beat: p ? p.beat + n * p.beats : 0, sec: p ? p.sec + n * p.beats * p.spb : 0, beats, spb }); }
  maps.set(line.songs, m); return m;
}
export const beatAt = (line, bar) => { const s = map(line).findLast((x) => x.bar <= bar) || map(line)[0]; return s.beat + (bar - s.bar) * s.beats; };
export const secAt = (line, bar) => { const s = map(line).findLast((x) => x.bar <= bar) || map(line)[0]; return s.sec + (bar - s.bar) * s.beats * s.spb; };
export const barOf = (line, beat) => { const s = map(line).findLast((x) => x.beat <= beat) || map(line)[0]; return s.bar + (beat - s.beat) / s.beats; };
export const barAtSec = (line, sec) => { const s = map(line).findLast((x) => x.sec <= sec) || map(line)[0]; return s.bar + (sec - s.sec) / s.spb / s.beats; };

// --- hands on the clips. Each returns a new line.
// Whatever is put down covers what was there.
function lay(clips, clip) {
  const out = []; for (const c of clips) { if (c.id === clip.id) continue; if (c.lane !== clip.lane || c.to <= clip.from || c.from >= clip.to) { out.push(c); continue; } if (c.from < clip.from) out.push({ ...c, to: clip.from }); if (c.to > clip.to) out.push({ ...c, id: c.from < clip.from ? uid() : c.id, from: clip.to }); }
  return [...out, clip].sort(byTime);
}
const of = (line, id) => line.clips.find((c) => c.id === id), put = (line, clip) => grow({ ...line, clips: lay(line.clips, clip) });
export function move(line, id, by) { const c = of(line, id); if (!c) return line; const d = far(line, c.from, by); return d ? put(line, slid(c, d)) : line; }
// Up or down as well: onto a row that is there and has room, or onto a new one put after the row named (null is the very top).
export const room = (line, id, lane, by = 0) => { const c = of(line, id), n = slid(c, far(line, c.from, by)); return !line.clips.some((x) => x.lane === lane && x.id !== id && x.from < n.to && x.to > n.from); };
export function shift(line, id, by, to) {
  const c = of(line, id); if (!c || !to || to.lane === c.lane) return move(line, id, by); const d = far(line, c.from, by), i = line.lanes.findIndex((l) => l.id === c.lane), from = line.lanes[i], alone = !line.clips.some((x) => x.lane === c.lane && x.id !== id); let lanes = line.lanes, lane = to.lane, part = c.part;
  if (lane && !(lanes.some((l) => l.id === lane) && room(line, id, lane, by))) return line;
  if (!lane) {
    const k = to.after == null ? 0 : lanes.findIndex((l) => l.id === to.after) + 1; if (alone) { const rest = lanes.filter((l) => l !== from), n = k > i ? k - 1 : k; return move(n === i ? line : { ...line, lanes: [...rest.slice(0, n), from, ...rest.slice(n)] }, id, by); }
    const n = Math.max(0, ...line.clips.map((x) => x.part.n || 0)) + 1; lane = `p${n}`; part = { ...part, n, sow: part.sow ?? part.n }; lanes = [...lanes.slice(0, k), { id: lane, off: from.off }, ...lanes.slice(k)];
  }
  const clips = [...line.clips.filter((x) => x !== c), { ...slid(c, d), lane, part: { ...part, id: lane } }].sort(byTime);
  return grow({ ...line, lanes: lanes.filter((l) => clips.some((x) => x.lane === l.id)), clips, last: line.last === c.lane && alone ? lane : line.last });
}
export function trim(line, id, side, bar) { const c = of(line, id); if (!c) return line; bar = snap(line, bar); const beat = 1 / beatsAt(line, side === 'from' ? c.to - 0.01 : c.from), n = side === 'from' ? { ...c, from: clamp(bar, 0, neat(c.to - beat)) } : { ...c, to: Math.max(neat(c.from + beat), bar) }; return n.from === c.from && n.to === c.to ? line : put(line, { ...n, head: Math.min(c.head, n.from) }); }
export function split(line, id, bar) { const c = of(line, id); bar = snap(line, bar); return !c || bar <= c.from || bar >= c.to ? line : { ...line, clips: [...line.clips.filter((x) => x !== c), { ...c, to: bar }, { ...c, id: uid(), from: bar }].sort(byTime) }; }
export function repeat(line, id) { const c = of(line, id); const d = c && c.to - c.from; return c ? put(line, { ...slid(c, d), id: uid() }) : line; }
export function drop(line, id) { const clips = line.clips.filter((c) => c.id !== id), lanes = line.lanes.filter((l) => clips.some((c) => c.lane === l.id)); return grow({ ...line, clips, lanes }); }
// Several blocks at once. They keep their places next to each other, whatever is done with them.
export const dropAll = (line, ids) => [...ids].reduce((l, id) => drop(l, id), line);
export function moveAll(line, ids, by) {
  const M = line.clips.filter((c) => ids.has(c.id)), d = M.length ? far(line, Math.min(...M.map((c) => c.from)), by) : 0; if (!d) return line;
  return grow({ ...line, clips: M.reduce((out, c) => lay(out, slid(c, d)), line.clips.filter((c) => !ids.has(c.id))) });
}
// What was copied, and putting it down from a bar. Each block goes in its own row where there is room, and in a new row under it where there is not,
// so nothing already there is covered. `fresh` always makes new rows, for copying whole rows.
export const copy = (line, ids) => { const clips = line.clips.filter((c) => ids.has(c.id)); return clips.length ? { clips, lanes: line.lanes.filter((l) => clips.some((c) => c.lane === l.id)), from: Math.min(...clips.map((c) => c.from)), to: Math.max(...clips.map((c) => c.to)) } : null; };
export function paste(line, set, bar, fresh = false) {
  const d = neat(snap(line, bar) - set.from), lanes = [...line.lanes], clips = [...line.clips], ids = new Set(); let n = Math.max(0, ...line.clips.map((c) => c.part.n || 0));
  for (const l of set.lanes) {
    const own = set.clips.filter((c) => c.lane === l.id), i = lanes.findIndex((x) => x.id === l.id), fits = !fresh && i >= 0 && line.clips.some((c) => c.lane === l.id && c.part.kind === own[0].part.kind) && !own.some((c) => line.clips.some((x) => x.lane === l.id && x.from < neat(c.to + d) && x.to > neat(c.from + d))); let lane = l.id, num = null;
    if (!fits) { num = ++n; lane = `p${num}`; lanes.splice(i < 0 ? lanes.length : i + 1, 0, { id: lane, off: l.off }); }
    for (const c of own) { const id = uid(); ids.add(id); clips.push({ ...slid(c, d), id, lane, part: fits ? c.part : { ...c.part, id: lane, n: num, sow: c.part.sow ?? c.part.n } }); }
  }
  return { line: grow({ ...line, lanes, clips: clips.sort(byTime) }), ids };
}
export const dropLane = (line, lane) => grow({ ...line, clips: line.clips.filter((c) => c.lane !== lane), lanes: line.lanes.filter((l) => l.id !== lane) });
export const mute = (line, lane, off) => ({ ...line, lanes: line.lanes.map((l) => (l.id === lane ? { ...l, off } : l)) });
export const level = (line, lane, v) => ({ ...line, clips: line.clips.map((c) => (c.lane === lane ? { ...c, part: { ...c.part, level: v } } : c)) });

// One sound changed on its own: a single block of it, or every block in its row. Where blocks sit, and everything else, stays put.
export const edit = (line, lane, clip, patch) => ({ ...line, clips: line.clips.map((c) => (c.lane === lane && (!clip || c.id === clip) ? { ...c, part: { ...c.part, ...(typeof patch === 'function' ? patch(c) : patch), id: c.part.id, n: c.part.n } } : c)) });

// Something said, hummed or changed at a place on the timeline: only the difference goes in, and only from there on.
export function splice(line, bar, was, next) {
  bar = snap(line, bar); line = settle(line); const whole = Math.floor(bar); let out = line; const song = songOf(paced(next)), A = arrange(was), Z = arrange(next);
  // New chords are counted from here, and whatever comes after them keeps the count it had. The first thing with a note in it starts on the first chord.
  const turn = keyOf(A) !== keyOf(Z) || A.beats !== Z.beats, then = turn && line.songs.find((s) => s.at > whole)?.at; if (turn || (!line.clips.some((c) => tonal(c.part)) && on(Z).some(tonal))) { const now = [{ at: whole, from: whole }]; if (then) now.push({ at: then, from: rootAt(line, then) }); out = { ...out, roots: [...line.roots.filter((r) => !now.some((n) => n.at === r.at)), ...now].sort((a, b) => a.at - b.at) }; }
  // New words start at the first one and a riser starts to rise where it is put. A new pattern falls in with the count of the song.
  const count = (q) => ({ at: q.kind === 'vocal' || q.kind === 'air' || q.melody ? bar : q.inst === 'riser' ? bar - 2 : rootAt(out, bar), head: bar }), anew = (p, q) => !p || p.kind !== q.kind || p.lyric !== q.lyric || (FILLS[q.inst] && p.inst !== q.inst) || !same(p.melody?.notes, q.melody?.notes);
  const fit = (q, fresh) => (q.kind === 'vocal' && fresh ? { ...tidy(q), into: mod(whole - rootAt(out, bar), Z.bars) } : tidy(q));
  if (!same(songOf(paced(was)), song)) { const songs = out.songs.filter((s) => s.at !== whole); out = { ...out, songs: [...songs, { at: whole, song }].sort((a, b) => a.at - b.at) }; if (whole > 0 && !out.songs.some((s) => s.at === 0)) out.songs[0] = { ...out.songs[0], at: 0 }; }
  const before = new Map(was.parts.map((p) => [p.id, p])), after = new Map(next.parts.map((p) => [p.id, p])), here = (id) => out.clips.find((c) => c.lane === id && c.from <= bar && c.to > bar);
  for (const [id, p] of before) { const q = after.get(id); if (q && !(q.off && !p.off)) continue; const c = here(id); if (c) { out = c.from < bar ? { ...out, clips: out.clips.map((x) => (x === c ? { ...c, to: bar } : x)) } : drop(out, c.id); } }
  for (const [id, q] of after) {
    const p = before.get(id); if (q.off) continue; if (p?.off) out = mute(out, id, false); if (p && same(tidy(p), tidy(q))) continue; const c = here(id);
    if (!out.lanes.some((l) => l.id === id)) out = { ...out, lanes: [...out.lanes, { id, off: false }] };
    const fresh = anew(c?.part, q), own = fresh ? count(q) : {}, part = fit(q, fresh); if (c) out = put(out, c.from === bar ? { ...c, ...own, part } : { ...c, ...own, id: uid(), from: bar, part });
    else { const then = out.clips.find((x) => x.lane === id && x.from > bar); out = put(out, { id: uid(), lane: id, from: bar, to: then?.from ?? (out.end - bar >= 2 && out.clips.length ? out.end : bar + 8), ...own, part }); }
  }
  return grow({ ...out, lanes: out.lanes.filter((l) => out.clips.some((c) => c.lane === l.id)), last: next.last ?? null });
}

// --- from the timeline to playing live, and back again
// Live is one sound from every row, each the way its last block has it.
export function resume(line) {
  const parts = line.lanes.map((l) => ({ ...line.clips.findLast((c) => c.lane === l.id).part, off: l.off })).sort(bySeat);
  return { ...songAt(line, line.end - 1), parts, count: Math.max(0, ...line.clips.map((c) => c.part.n || 0)), last: parts.some((p) => p.id === line.last) ? line.last : parts.at(-1)?.id ?? null };
}
// What she did live since then, put onto the arrangement she left. Blocks stay where they are. Something new gets a row of its own from `bar`.
export function carry(line, was, next, bar) {
  if (was === next) return line; let out = settle(line); const keys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'off' && !same(a[k], b[k])), patch = (o, ks, v) => { const n = { ...o }; for (const k of ks) n[k] = v[k]; return n; };
  const a = songOf(was), b = songOf(next), ks = keys(a, b), live = out.songs.findLast((s) => s.at < out.end) || out.songs[0]; if (ks.length) out = { ...out, songs: out.songs.map((s) => ({ ...s, song: patch(s.song, ks.filter((k) => s === live || same(s.song[k], a[k])), b) })) };
  for (const p of was.parts) {
    const q = next.parts.find((x) => x.id === p.id); if (!q) { out = dropLane(out, p.id); continue; } if (!!p.off !== !!q.off) out = mute(out, p.id, !!q.off); const k = keys(p, q);
    if (k.length) out = { ...out, clips: out.clips.map((c) => (c.lane === p.id && c.part.kind === p.kind && c.part.inst === p.inst && c.part.lyric === p.lyric ? { ...c, part: patch(c.part, k, q) } : c)) };
  }
  for (const q of next.parts) {
    if (was.parts.some((p) => p.id === q.id)) continue; const at = out.end - bar < 4 ? 0 : bar, now = stateAt(out, at); out = splice(out, at, now, { ...now, parts: [...now.parts, { ...q, off: false }], last: q.id }); if (q.off) out = mute(out, q.id, true);
  }
  return { ...out, last: next.last ?? null };
}

// --- how fast it goes
const tempo = (song) => arrange({ ...song, parts: [] }).bpm;
export const tempoAt = (line, bar) => tempo(songAt(line, bar));
// A new speed for the whole stretch around this place that shares one now. The bars stay put, so the piece gets shorter or longer.
export function pace(line, bar, bpm) {
  bpm = clamp(Math.round(bpm), ...SPEEDS); const S = line.songs, i = Math.max(0, S.findLastIndex((s) => s.at <= bar)), now = tempo(S[i].song); if (now === bpm) return line; let a = i, b = i; while (a > 0 && tempo(S[a - 1].song) === now) a--; while (b < S.length - 1 && tempo(S[b + 1].song) === now) b++;
  return { ...line, songs: S.map((s, k) => (k < a || k > b ? s : { ...s, song: { ...s.song, bpm, speed: 1, paced: true } })) };
}
export const SPEEDS = [40, 180];

// --- plain words for what is on it
export const nameOf = (p) => { const s = p.words || labelOf(p); return s[0].toUpperCase() + s.slice(1); };
export function changed(a, b) {
  const d = (k) => (b[k] || 0) - (a[k] || 0); if (b.kind === 'vocal') { if (a.lyric !== b.lyric) return 'new words'; if (a.voice !== b.voice || a.male !== b.male) return labelOf(b); if (a.accent !== b.accent && b.accent) return `${b.accent} accent`; } if (a.inst !== b.inst || a.words !== b.words && !b.words?.includes(a.words)) return nameOf(b); if (!same(a.steps, b.steps) || a.comp !== b.comp || !!a.spin !== !!b.spin) return ways(b)[0] || 'played differently';
  if (Math.abs(d('far')) > 0.05) return d('far') > 0 ? 'more echo' : 'closer'; if (Math.abs(d('bright')) > 0.05) return d('bright') > 0 ? 'brighter' : 'darker'; if (Math.abs(d('loud') + (b.level ?? 1) - (a.level ?? 1)) > 0.05) return d('loud') + (b.level ?? 1) - (a.level ?? 1) > 0 ? 'louder' : 'softer'; if (d('high')) return d('high') > 0 ? 'higher' : 'lower'; if (d('pace')) return d('pace') > 0 ? 'faster' : 'slower';
  for (const [k, less, more] of [['length', 'shorter notes', 'longer notes'], ['drive', 'cleaner', 'rougher'], ['echo', 'drier', 'more echo'], ['ease', 'sharper start', 'fades in'], ['side', 'to the left', 'to the right'], ['pitch', 'lower', 'higher']]) if (Math.abs(d(k)) > 0.05) return d(k) > 0 ? more : less; if (d('turn')) return 'another pattern'; return 'changed';
}
export const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const titleOf = (line) => { const t = [...new Set(line.lanes.map((l) => line.clips.find((c) => c.lane === l.id)?.part).filter(Boolean).map((p) => p.words || labelOf(p)))].slice(0, 3).join(', ').replace(/[^\p{L}\p{N}', -]+/gu, '').trim().slice(0, 48); return t ? t[0].toUpperCase() + t.slice(1) : 'Untitled'; };

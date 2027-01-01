// Every note on a timeline, by lane, in seconds: what the engine will play, worked out without playing it.
import { composeBar } from './compose.js';
import { carried, letGo, on, placed, redone } from './joins.js';
import { beatAt, barOf, points, secAt } from './timeline.js';

// Each note: `t` when it starts, `d` how long it is held, `e` what it is, `on` how loud its part is, `cut` when it is made to let go.
export function score(line) {
  const P = points(line), lanes = new Map(line.lanes.map((l) => [l.id, []])), live = new Map(); let old = null, was = null;
  const sec = (beat) => secAt(line, barOf(line, beat));
  P.forEach((p, i) => {
    const end = P[i + 1]?.bar ?? line.end, upto = P[i + 1]?.beat ?? Infinity, n0 = Math.floor(p.bar), view = placed(p.plan, p.origin, p.at), B = p.plan.beats, spb = 60 / p.plan.bpm, loud = new Map(on(p.plan).map((x) => [x.id, x]));
    const redo = redone(old, p.plan, !was || was.origin !== p.origin, (x) => was.at[x.id]?.at !== p.at[x.id]?.at);
    for (const [id, notes] of live) { const gone = !loud.has(id); if (!gone && !redo.has(id)) continue; live.set(id, notes.filter((n) => { if (n.e.drum && !n.e.fit && !gone) return true; if (n.cut == null) { n.cut = p.sec; n.rel = letGo(n.e.role, gone); } return false; })); }
    const put = (e, beat) => { const part = loud.get(e.part); if (!part || !e.inst) return; const n = { t: sec(beat), d: e.d * spb, e, on: part.on, feel: p.plan.feel, take: e.slice ? part.melody.take : null, cut: null, rel: 0 }; lanes.get(e.part)?.push(n); if (!live.has(e.part)) live.set(e.part, []); live.get(e.part).push(n); };
    for (const e of carried(view, n0 - p.origin, beatAt(line, n0), p.beat, i ? redo : new Set())) put(e, e.b);
    for (let bar = n0; bar < end; bar++) { const b = beatAt(line, bar); for (const e of composeBar(view, bar - p.origin)) { if (b + e.t < p.beat - 0.03 || b + e.t >= upto - 0.03) continue; put(e, b + e.t); } for (const [id, notes] of live) if (notes.length > 24) live.set(id, notes.filter((n) => n.t + n.d + 3 > p.sec + (bar - p.bar) * B * spb)); }
    old = p.plan; was = p;
  });
  const stop = secAt(line, line.end); for (const notes of live.values()) for (const n of notes) if (n.cut == null) { n.cut = stop; n.rel = 0.12; } return lanes;
}
// Muted lanes still have a picture: what they would play if they were not.
export function pictured(line) { const S = score(line); if (!line.lanes.some((l) => l.off)) return S; const all = score({ ...line, lanes: line.lanes.map((l) => ({ ...l, off: false })) }); for (const l of line.lanes) if (l.off) S.set(l.id, all.get(l.id)); return S; }

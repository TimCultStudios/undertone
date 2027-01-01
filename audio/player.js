// Plays a timeline through the live engine, and writes one out as a recording.
import { barOf, beatAt, placeAt, points, secAt, stateAt } from '../music/timeline.js';
import { arrange } from '../music/arrange.js';
import { Engine } from './engine.js';

const sound = (plan, place) => JSON.stringify([plan, place.origin, Object.entries(place.at).map(([k, a]) => [k, a.at])]);
export class Player {
  constructor(engine, done) { this.engine = engine; this.done = done; this.timer = null; this.line = null; }
  get on() { return this.timer != null; }
  // Where the music is, in bars.
  get bar() { const e = this.engine; return Math.max(this.from, Math.min(this.line.end, barOf(this.line, this.off + e.beatAt(e.ctx.currentTime)))); }
  async play(line, bar) {
    const mine = this.wish = {}; this.line = line; this.from = bar = Math.floor(bar >= line.end ? 0 : bar); const all = points(line), { plan: first, place } = placeAt(line, bar);
    await Promise.all([first, ...all.slice(0, 3).map((p) => p.plan)].map((p) => this.engine.ensure(p))); all.slice(3).forEach((p) => this.engine.ensure(p.plan, false)); if (this.wish !== mine) return false;
    if (this.engine.playing) this.engine.stop(); this.off = beatAt(line, bar); this.engine.start(first, undefined, place); this.now = sound(first, place); this.queue = all.filter((p) => p.bar > bar); clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 20); return true;
  }
  tick() {
    const e = this.engine; if (!e.playing) return this.halt(); const n = this.queue[0], t = e.ctx.currentTime;
    if (n && e.timeAt(n.beat - this.off) - t < 0.32) { if (e.ready(n.plan)) { this.queue.shift(); this.turn(n, Math.max(n.beat - this.off, e.nextGrid())); } else e.ensure(n.plan); }
    if (!n && e.timeAt(beatAt(this.line, this.line.end) - this.off) <= t) { this.halt(); this.done(); }
  }
  turn(p, at) { const place = { n: p.bar, origin: p.origin, at: p.at, sec: p.sec }; this.now = sound(p.plan, place); this.engine.change(p.plan, { at, place: { ...place, b: p.beat - this.off } }); }
  // The line changed under it: carry on from here with the new one, and only touch what is different.
  async swap(line) {
    const bar = this.on ? this.bar : 0; this.line = line; if (!this.on) return; const e = this.engine; this.off = beatAt(line, bar) - e.beatAt(e.ctx.currentTime); this.queue = points(line).filter((p) => p.bar > bar);
    const next = placeAt(line, bar); if (sound(next.plan, next.place) === this.now) return; await e.ensure(next.plan); if (!this.on || this.line !== line || !e.playing) return;
    const at = e.nextGrid(), { plan, place } = placeAt(line, barOf(line, this.off + at)); if (!e.ready(plan)) return; this.queue = this.queue.filter((p) => p.bar > place.n); this.now = sound(plan, place); e.change(plan, { at, place: { ...place, b: beatAt(line, place.n) - this.off } });
  }
  halt() { this.wish = null; clearInterval(this.timer); this.timer = null; this.engine.stop(); }
}

// Nothing holds a sound down when it is on its own, so they are all written at the same lower level: a hard kick keeps its peak, and the balance stays.
const ROOM = 0.5;
// One sound on its own, as long as the whole piece. Only the stretch it plays in is worked out, with a bar before it to settle and time after it to ring; the rest is silence.
export async function stem(line, bank, lane, tell = () => {}) {
  const mine = line.clips.filter((c) => c.lane === lane), a = Math.max(0, Math.min(...mine.map((c) => c.from)) - 1), b = Math.min(line.end, Math.max(...mine.map((c) => c.to)));
  const got = await render(line, bank, tell, { id: lane, a, b }); if (!got) return null; const n = Math.ceil((secAt(line, line.end) + 3.5) * bank.sr), at = Math.floor(secAt(line, a) * bank.sr), all = [0, 1].map((c) => { const x = new Float32Array(n), y = got.getChannelData(c), m = Math.min(y.length, n - at); for (let i = 0; i < m; i++) x[at + i] = y[i] * ROOM; return x; });
  return { sampleRate: bank.sr, getChannelData: (c) => all[c] };
}
// The whole line, rendered faster than it plays. `tell` hears how far along it is, from 0 to 1.
// If it answers false she has stopped it: nothing more is played, and there is nothing to hand back.
// Given one sound as `only`, just that one is heard, from bar `a` to bar `b`, at the level and in the place it has in the whole.
export async function render(line, bank, tell = () => {}, only = null) {
  const a = only?.a ?? 0, b = only?.b ?? line.end, off = beatAt(line, a), from = secAt(line, a), head = placeAt(line, a), P = [{ ...points(line)[0], ...(a ? { plan: head.plan, bar: a, beat: off, sec: from } : {}) }, ...points(line).filter((p) => p.bar > a && p.bar < b)], len = secAt(line, b) - from, tail = only && b < line.end ? 8 : 3.5, ctx = new OfflineAudioContext(2, Math.ceil((len + tail) * bank.sr), bank.sr), e = new Engine(ctx, bank, { offline: true, auto: !only }); e.stem = only?.id; await e.init(); for (const p of P) await e.ensure(p.plan);
  const at = (x) => ({ n: x.bar, b: x.beat - off, origin: x.origin, at: x.at, sec: x.sec }), last = { ...P.at(-1), bar: b, beat: beatAt(line, b), sec: from + len, plan: arrange({ ...stateAt(line, b - 1), parts: [] }) }, turns = [...P.slice(1), last], when = (x) => x.sec - from, early = 0.25, marks = []; let wrong = null, done = 0, quit, quits = false; const gone = new Promise((r) => { quit = r; });
  // Written a second at a time, as it is when it plays live. A whole piece handed over at once is more than the Mac will carry.
  for (let t = 1; t < len + tail - 0.1; t++) marks.push(t); for (const x of turns) marks.push(Math.max(0.02, when(x) - early)); marks.sort((a, b) => a - b); const stops = marks.filter((t, i) => !i || t - marks[i - 1] > 0.006);
  const ahead = (t) => Math.min((stops.find((x) => x > t + 0.006) ?? len + tail) + 0.2, turns[done] ? when(turns[done]) - 0.06 : len + tail);
  e.start(P[0].plan, 0.05 + (from * bank.sr % 1) / bank.sr, a ? head.place : at(P[0])); await new Promise((r) => setTimeout(r, 0)); e.tick(ahead(0));
  for (const t of stops) ctx.suspend(t).then(() => { try { if (quits) return ctx.resume(); while (turns[done] && when(turns[done]) - early <= t + 0.007) { const x = turns[done++]; e.change(x.plan, { at: x.beat - off, place: at(x) }); } e.tick(ahead(t)); if (tell(t / (len + tail)) === false) { quits = true; e.stop(); quit(null); } } catch (x) { wrong ||= x; } ctx.resume(); }, (x) => { wrong ||= x; });
  const buf = await Promise.race([ctx.startRendering(), gone]); if (wrong) throw wrong; return buf;
}
export function toInt16(buf, peak = 0.97) { const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2); let top = peak; for (let i = 0; i < L.length; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); const g = 32767 * peak / top; for (let i = 0; i < L.length; i++) { out[i * 2] = L[i] * g; out[i * 2 + 1] = R[i] * g; } return out; }

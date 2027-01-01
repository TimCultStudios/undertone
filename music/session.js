// Keeps the story of a piece as it is made: what changed, and how far into the music. Time stands still while nothing is playing.
import { carry, fromHistory, resume, settle, titleOf } from './timeline.js';

const pad = (n) => String(n).padStart(2, '0');
export const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${Math.random().toString(36).slice(2, 5)}`;
const feelOnly = (a, b) => { const k = (s) => JSON.stringify({ ...s, feel: 0, gone: 0 }); return k(a) === k(b); };
export class Story {
  // `kept` is an arrangement to carry on from, live: the same session, with whatever comes next put onto it at `bar`.
  constructor(now, kept = null, bar = 0) { this.now = now; this.id = kept?.id || stamp(); this.made = kept?.made || new Date().toISOString(); this.title = kept?.named ? kept.title : null; this.events = []; this.base = 0; this.since = null; this.kept = kept && { line: kept, from: resume(kept), bar }; if (kept) this.add(this.kept.from); }
  get seconds() { return this.base + (this.since == null ? 0 : Math.max(0, this.now() - this.since)); }
  run(on) { if (on && this.since == null) this.since = this.now(); else if (!on && this.since != null) { this.base = this.seconds; this.since = null; } }
  add(state) {
    const t = this.seconds, l = this.events.at(-1); if (l && l.state === state) return; if (!l && !state.parts.length) return;
    // A drag is one change, however long the hand is down.
    if (l && ((t - l.w < 1.5 && feelOnly(l.state, state)) || t - l.t < 0.05)) { l.state = state; l.w = t; return; } this.events.push({ t, w: t, state });
  }
  // Straight back out again, as if it never happened. Anything that had time to be part of the music stays in the story.
  back(n, state) { const cut = this.events[n]; if (n > 0 && cut && this.seconds - cut.t < 20) this.events.length = n; this.add(state); }
  get worth() { return !!this.kept || this.events.length > 0 && this.seconds > 6; }
  line() {
    const k = this.kept, now = this.events.at(-1)?.state; if (k && now) { if (k.now !== now) { k.now = now; k.out = carry(k.line, k.from, now, k.bar); } const l = k.out; return now === k.from && !this.title === !l.named && (!this.title || this.title === l.title) ? l : { ...l, named: !!this.title, title: this.title || titleOf(l) }; }
    const l = fromHistory(this.events, this.seconds, { id: this.id, made: this.made, title: this.title }); return { ...l, named: !!this.title, title: this.title || titleOf(l) };
  }
}

// --- to a file and back. Melodies are written once however many clips use them, and sung ones carry their sound beside them.
export function pack(line) {
  const tunes = [], takes = new Map(), clips = line.clips.map((c) => { const m = c.part.melody; if (!m) return c; let i = tunes.indexOf(m); if (i < 0) i = tunes.push(m) - 1; return { ...c, part: { ...c.part, melody: i } }; });
  const melodies = tunes.map((m, i) => { if (!m.take) return m; const name = m.take.name ||= `take${Date.now().toString(36)}${i}`; takes.set(name, m.take.buffer); return { ...m, take: { t0: m.take.t0, name, sr: m.take.buffer.sampleRate } }; });
  return { text: JSON.stringify({ ...line, clips, melodies }), takes };
}
export function unpack(text, takes, buffer) {
  const { melodies = [], ...line } = JSON.parse(text); if (line.v !== 1 || !Array.isArray(line.clips) || !line.songs?.length) throw new Error('This session can’t be read');
  const tunes = melodies.map((m) => { const k = m.take && takes[m.take.name]; return m.take ? { ...m, take: k ? { t0: m.take.t0, name: m.take.name, buffer: buffer(k, m.take.sr) } : null } : m; });
  return settle({ ...line, clips: line.clips.map((c) => (typeof c.part.melody === 'number' ? { ...c, part: { ...c.part, melody: tunes[c.part.melody] } } : c)) });
}

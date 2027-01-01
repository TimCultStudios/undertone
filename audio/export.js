// Getting a piece out of the app: the whole thing as one file, or every sound as a file of its own that lines up in another music app.
import { render, stem } from './player.js';
import { nameOf, tempoAt } from '../music/timeline.js';

// 24 bits, so a quiet sound on its own keeps all its detail.
export function wav24(buf) {
  const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length * 6, all = new Uint8Array(44 + n), h = new DataView(all.buffer), s = (o, t) => [...t].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))), sr = buf.sampleRate;
  s(0, 'RIFF'); h.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, sr, true); h.setUint32(28, sr * 6, true); h.setUint16(32, 6, true); h.setUint16(34, 24, true); s(36, 'data'); h.setUint32(40, n, true);
  for (let i = 0, k = 44; i < L.length; i++) for (const c of [L, R]) { const v = Math.round(Math.max(-1, Math.min(1, c[i])) * 8388607); all[k++] = v & 255; all[k++] = (v >> 8) & 255; all[k++] = (v >> 16) & 255; }
  return all;
}
// The sounds that would get a file, in the order of the rows. A muted one is left out, as it is from the whole song.
export const sounds = (line) => line.lanes.filter((l) => !l.off && line.clips.some((c) => c.lane === l.id)).map((l, i) => ({ id: l.id, name: `${String(i + 1).padStart(2, '0')} ${nameOf(line.clips.filter((c) => c.lane === l.id).at(-1).part)}` }));
// Her other app has to be set to the same speed for the bars to line up, so the folder says what it is.
export const folderOf = (line) => { const all = new Set(line.songs.map((s) => Math.round(tempoAt(line, s.at)))); return `${line.title} sounds${all.size === 1 ? ` (${[...all][0]} BPM)` : ''}`; };
// `put(name, bytes)` writes one file, `tell` hears how far along it is, and `stopped` says she has changed her mind.
export async function send(line, kind, bank, { put, tell = () => {}, stopped = () => false }) {
  if (kind !== 'sounds') { const b = await render(line, bank, (p) => { if (stopped()) return false; tell(p); }); if (stopped()) return 0; await put(null, wav24(b)); return 1; }
  // Three at a time: quicker, and the Mac still has room to play.
  const all = sounds(line), far = new Map(), left = [...all]; let n = 0; const each = async () => { for (let s; (s = left.shift()) && !stopped();) { const b = await stem(line, bank, s.id, (p) => { if (stopped()) return false; far.set(s.id, p); tell([...far.values()].reduce((a, v) => a + v, 0) / all.length); }); if (stopped()) return; await put(s.name, wav24(b)); far.set(s.id, 1); n++; } };
  const ends = await Promise.allSettled([each(), each(), each()]), bad = ends.find((e) => e.reason); if (bad) throw bad.reason; return n;
}

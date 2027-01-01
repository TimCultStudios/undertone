import { Bank } from './audio/bank.js';
import { Engine, renderOffline } from './audio/engine.js';
import { Tape } from './audio/tape.js';
import { ASKS, AXES, RULES, fromReading, nearestFeeling } from './feel/feelings.js';
import { apply } from './feel/lexicon.js';
import { HINTS, PART_ASKS, PART_RULES, SOUND_WORDS, fromPart, perform, shown, suits, understand } from './feel/parts.js';
import { asked as forSound, act, clearest, clauses, isolated } from './feel/follow.js';
import { sing, vocal } from './feel/singer.js';
import { scoreOf } from './music/vocal.js';
import { FILLS, arrange, audible, fresh, labelOf, tonal, ways } from './music/arrange.js';
import { clamp, mod } from './music/theory.js';
import { Story, pack, unpack } from './music/session.js';
import { Waves } from './audio/wave.js';
import { clock, copy, drop, dropAll, dropLane, edit, level, move, moveAll, mute, nameOf, pace, paste, secAt, resume, shift, snap, splice, split, stateAt, tempoAt, titleOf, trim } from './music/timeline.js';
import { Player, render, toInt16 } from './audio/player.js';
import { wavOf } from './audio/tape.js';
import { folderOf, send, sounds } from './audio/export.js';
import { Board } from './visual/board.js';
import { Book } from './visual/book.js';
import { Vocals } from './visual/vocals.js';
import { Shape } from './visual/shape.js';
import { Pace } from './visual/pace.js';
import { Plate } from './visual/plate.js';
import { pigment, rgb } from './visual/pigments.js';
import { Mic } from './voice/mic.js';
import { isSung, makeSong, toNotes } from './voice/tune.js';
import { Words } from './voice/words.js';

const $ = (id) => document.getElementById(id), native = window.undertone || null, calm = matchMedia('(prefers-reduced-motion: reduce)');
const app = window.app = { state: fresh(1 + Math.floor(Math.random() * 900)), past: [], steps: [], tl: null, log: [], listening: false, ear: null, kept: [] };
let ctx, bank, engine, plate, mic, tape, player, board, book, vox, shape, colour = null, u = null, asked = 0;
const waiting = new Map(), said = new Map(), cap = (s) => s && s[0].toUpperCase() + s.slice(1), later = (ms) => new Promise((r) => setTimeout(r, ms));

// --- what the words on screen say
function say(heard, did, mood) { heard = native.words(heard); did = native.words(did); if (heard != null) $('heard').textContent = heard; if (did != null) $('did').textContent = did; $('note').dataset.mood = mood || ''; $('find').hidden = true; }
const list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
function paint(now) { const p = pigment(app.state.feel, colour); if (p === colour && !now) return; colour = p; const r = document.documentElement.style; r.setProperty('--ground', p.ground); r.setProperty('--ink', p.ink); plate?.colour(rgb(p.ground), rgb(p.ink), now); board?.dirty(); document.querySelector('meta[name=theme-color]').content = p.ground; }

// --- some sounds on their own. A way of listening: it is never part of the piece, and a recording of the whole piece has everything in it.
const calls = (id) => { const p = app.tl ? app.tl.line.clips.filter((c) => c.lane === id).at(-1)?.part : app.state.parts.find((x) => x.id === id); return p ? p.words || labelOf(p) : ''; };
function alone(ids, quiet) { const was = engine?.only.size; if (!engine || (!was && !ids.length)) return; engine.alone(ids); shape?.solo(); app.tl ? board.draw(app.tl.line) : rows(); if (!quiet) say(null, ids.length ? `Only ${list(ids.map(calls))}${engine.playing ? '' : ', when it plays'}` : 'Everything is back'); }
const flip = (id) => { const now = engine.only; alone(now.has(id) ? [...now].filter((x) => x !== id) : [...now, id]); };
// A sound that is taken out or muted cannot be the only one. A new one joins in, or she would add it and hear nothing.
function keepAlone(parts, was) { if (!engine?.only.size) return; const ids = [...engine.only].filter((id) => parts.some((p) => p.id === id && !p.off)); if (ids.length) ids.push(...parts.filter((p) => !p.off && !was.some((q) => q.id === p.id)).map((p) => p.id)); engine.only = new Set(ids); if (!ids.length) say(null, 'Everything is back'); }

// --- changing the song
const remember = () => { if (app.tl) { app.tl.past.push(app.tl.line); if (app.tl.past.length > 100) app.tl.past.shift(); } else { app.past.push(app.state); app.steps.push({ story: app.story, n: app.story.events.length }); if (app.past.length > 60) { app.past.shift(); app.steps.shift(); } } $('undo').disabled = false; };
function to(state, { start = true } = {}) {
  if (!app.tl) keepAlone(state.parts, app.state.parts);
  if (app.tl) return onto(state, start); app.state = state; app.story.add(state); paint(); const plan = app.plan = arrange(state); let when = 0; rows();
  // Silence until she asks for something, and silence again when nothing is left.
  if (!audible(state).length) { app.due = false; engine?.stop(); body(); return 0; }
  // A first sound can still be loading when she does the next thing, so the wish to play is kept until it does.
  if (engine && (engine.playing || start || app.due)) { app.due = !engine.playing; const go = () => { if (app.plan !== plan || (!engine.playing && !app.due)) return 0; app.due = false; const t = engine.change(plan); body(); return t; }; if (!engine.playing && !app.played) { tape.mark(); app.played = true; } if (engine.ready(plan)) when = go(); else { const wait = setTimeout(() => { if (app.plan === plan) say(null, 'Making that sound'); }, 900), was = () => $('did').textContent; let kept = null; setTimeout(() => { kept = was(); }, 0); engine.ensure(plan).then(() => { clearTimeout(wait); if (app.plan === plan && was() === 'Making that sound' && kept) say(null, kept); go(); }); when = -1; } }
  return when;
}
function body() { const tl = app.tl, some = tl ? tl.line.clips.length > 0 : app.state.parts.length > 0; if (!tl) app.story.run(!!engine?.playing); document.body.dataset.playing = engine?.playing ? 'yes' : 'no'; document.body.dataset.blank = some ? 'no' : 'yes'; $('play').setAttribute('aria-label', engine?.playing ? 'Pause' : 'Play'); $('play').disabled = !some; $('keep').disabled = tl ? !some || !!tl.busy : !app.played; $('send').disabled = !native || (!app.sending && !(tl ? some : app.story.events.length)); $('undo').disabled = !(tl || app).past.length; $('time').disabled = !app.story.events.length; const p = app.state.parts.find((x) => x.id === app.state.last) || app.state.parts.at(-1); book?.about(p ? labelOf(p) : ''); vox?.about(tl ? tl.line.clips.filter((c) => c.lane === vox.id).sort((a, b) => (b.id === board.pick) - (a.id === board.pick)).map((c) => ({ ...c.part, id: c.lane })).slice(0, 1) : app.state.parts); shape?.draw(); }
function undo() { if (app.tl) { const l = app.tl.past.pop(); if (!l) return say(null, 'Nothing to go back to'); asked++; lay(l); return say('Went back', ''); } const s = app.past.pop(), step = app.steps.pop(); if (!s) return say(null, 'Nothing to go back to'); const was = engine.playing; asked++; if (step.story !== app.story) { app.story.run(false); store(app.story); app.story = step.story; } app.story.back(step.n, s); to(s, { start: was || !audible(app.state).length }); body(); say(s.parts.length ? 'Went back' : 'Blank again', s.parts.length ? `${cap(list(s.parts.map(labelOf)))}` : 'Describe a sound to begin'); }
function stop() { if (!engine.playing && !app.due) return say(null, 'Nothing is playing'); app.due = false; if (app.tl) { app.tl.at = Math.floor(player.on ? player.bar : app.tl.at); player.halt(); } engine.stop(); body(); say('Paused', 'Say “play”, or describe another sound'); }
function play() { if (app.tl) return run(app.tl.at); if (!app.state.parts.length) return say('Nothing here yet', 'Describe a sound to begin'); if (!audible(app.state).length) return say(null, 'Every sound is muted'); to(app.state); say('Playing', cap(list(audible(app.state).map(labelOf)))); }
async function keep() {
  if (app.tl) return record();   if (!app.played || tape.seconds < 1.5) return say(null, 'Nothing to keep yet'); const wav = tape.wav(), title = cap((app.state.parts.slice(0, 3).map((p) => p.words || labelOf(p)).join(', ') || nearestFeeling(app.state.feel)).replace(/[^\p{L}\p{N}', -]+/gu, '').trim().slice(0, 48)) || 'Untitled', secs = Math.round(tape.seconds);
  try { const file = native ? await native.keep(title, wav) : null; app.kept.unshift({ title, secs, file: file?.path, url: URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })) }); if (!native) { const a = document.createElement('a'); a.href = app.kept[0].url; a.download = `${title}.wav`; a.click(); } store(app.story); say(null, `Kept the last ${secs < 60 ? `${secs} seconds` : `${Math.floor(secs / 60)} min ${secs % 60} s`} as “${title}”`); kept(); } catch (e) { say(null, `Couldn’t save it: ${e.message}. The tape is still rolling, so try again.`, 'warn'); }
}
function renew() { if (app.tl) shut(); if (app.state.parts.length) remember(); asked++; app.played = false; app.story.run(false); store(app.story); app.story = new Story(() => ctx.currentTime); to(fresh(1 + Math.floor(Math.random() * 900))); say('Blank again', 'Describe a sound to begin'); }

// --- sessions: everything made is written down as it goes, and opens again on a timeline
const disk = native?.sessions, wrote = new Map(), bytes = (b) => { const f = b.getChannelData(0); return new Uint8Array(f.buffer, f.byteOffset, f.byteLength); };
// From a story still being made, or from a timeline. The last one is written as the window closes, so it cannot wait.
function store(x, closing) {
  if (!disk || (x instanceof Story && !x.worth)) return; const l = x instanceof Story ? x.line() : x, { text, takes } = pack({ ...l, secs: Math.round(secAt(l, l.end)) }); if (wrote.get(l.id) === text) return;
  const sung = [...takes].filter(([n]) => !wrote.has(n)).map(([n, b]) => disk.take(l.id, n, bytes(b)).then(() => wrote.set(n, 1))); if (closing) return disk.last(l.id, text);
  return Promise.all(sung).then(() => disk.save(l.id, text)).then(() => { wrote.set(l.id, text); }).catch((e) => { console.error(e); say(null, `Couldn’t save this session: ${e.message}`, 'warn'); });
}
const saveNow = (closing) => store(app.tl ? app.tl.line : app.story, closing);
// Where the next thing said will land: the place the music had reached when she began to say it.
const L = () => app.tl.line, spot = () => { const t = app.tl; return t ? within(t.line, player.on ? Math.round(player.bar) : snap(t.line, t.at)) : null; }, within = (l, bar) => (bar < l.end ? Math.max(0, bar) : l.end - 1);
function aim(bar) { const t = app.tl; if (!t || bar == null) return; t.to = within(t.line, bar); app.state = stateAt(t.line, t.to); app.plan = arrange(app.state); }
function lay(l) { const t = app.tl; keepAlone(l.lanes, t.line.lanes); t.line = l.named ? l : { ...l, title: titleOf(l) }; t.dirty = true; t.at = within(l, t.at); app.state = stateAt(t.line, within(l, t.to ?? t.at)); app.plan = arrange(app.state); if (!l.named) $('title').value = t.line.title; board.draw(t.line); if (player.on) { if (l.clips.length) player.swap(t.line); else player.halt(); } else board.show(t.at); body(); clearTimeout(t.soon); t.soon = setTimeout(() => store(t.line), 700); }
function onto(state, start) { const t = app.tl, at = t.to ?? t.at, l = splice(t.line, at, stateAt(t.line, at), state), c = l.clips.find((x) => x.lane === state.last && x.from <= at && x.to > at); if (c) board.pick = c.id; lay(l); if (c) document.querySelector(`[data-clip='${c.id}']`)?.closest('.lane').scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (start && !player.on && l.clips.length) run(at); return 0; }
const hand = (l) => { if (!l || l === app.tl.line) return; remember(); app.tl.to = null; lay(l); };
async function run(bar) { const t = app.tl; if (!t.line.clips.length) return say('Nothing here yet', 'Describe a sound to begin'); ctx.resume(); const wait = setTimeout(() => say(null, 'Getting the sounds ready'), 600); const ok = await player.play(t.line, bar); clearTimeout(wait); if (ok && app.tl === t) { body(); if ($('did').textContent === 'Getting the sounds ready') say(null, ''); } else if (ok) player.halt(); }
function seek(bar) { const t = app.tl; t.at = bar; t.to = null; board.show(bar); if (!player.on) return; clearTimeout(t.jump); t.jump = setTimeout(() => app.tl === t && player.on && run(bar), 140); }
// --- copying on the timeline. Blocks go down after themselves, rows go down underneath themselves, and nothing already there is covered.
const several = (n, r) => (r ? `${r} row${r === 1 ? '' : 's'}` : `${n} block${n === 1 ? '' : 's'}`), chosen = (n, r) => { if (n) say(`${cap(several(n, r))} chosen`, '⌘D duplicates, ⌘C copies and ⌘V puts them at the play line'); };
function lands(set, bar, fresh, word) { const r = paste(L(), set, bar, fresh), had = new Set(L().lanes.map((l) => l.id)), rows = fresh ? r.line.lanes.filter((l) => !had.has(l.id)).map((l) => l.id) : []; board.picks = r.ids; board.whole = new Set(rows); hand(r.line); if (rows.length === 1 && shape?.open) deepen(rows[0]); say(`${cap(several(set.clips.length, rows.length))} ${word}`, rows.length ? `In ${rows.length === 1 ? 'a new row' : 'new rows'} underneath` : ''); document.querySelector(`[data-clip='${[...r.ids][0]}']`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
const none = () => say(null, 'Click a block first. Hold shift to choose more');
const KEYS = {
  a: () => { if (L().clips.length) board.several(L().clips.map((c) => c.id)); }, d: () => { const s = copy(L(), board.picks), rows = board.whole.size > 0; if (!s) return none(); lands(s, rows ? s.from : s.to, rows, 'duplicated'); },
  c: () => { const s = copy(L(), board.picks); if (!s) return none(); app.clip = { ...s, rows: board.whole.size }; say(`${cap(several(s.clips.length, board.whole.size))} copied`, 'Move the play line, then press ⌘V'); },
  x: () => { const n = board.picks.size; if (!n) return none(); KEYS.c(); const r = board.whole.size; hand(dropAll(L(), board.picks)); say(`${cap(several(n, r))} cut`, 'Move the play line, then press ⌘V'); },
  // Pressed again without moving the play line, the next copy follows the last one.
  v: () => { const s = app.clip, t = app.tl; if (!s) return say(null, 'Nothing copied yet'); const at = spot(), bar = !player.on && s.put === at && s.id === t.line.id ? s.next : at; lands(s, bar, false, 'pasted'); Object.assign(s, { put: at, id: t.line.id, next: bar + s.to - s.from }); },
};
// The whole piece, start to finish, as a recording.
async function record() {
  const t = app.tl; if (t.busy || !t.line.clips.length) return; t.busy = true; body(); say('Making the recording', 'Starting'); const title = t.line.title, secs = Math.round(secAt(t.line, t.line.end));
  try { const buf = await render(t.line, bank, (p) => app.tl === t && $('heard').textContent === 'Making the recording' && say(null, `${Math.round(p * 100)}% done`)), wav = wavOf(toInt16(buf), buf.sampleRate), f = native ? await native.keep(title, wav) : null; app.kept.unshift({ title, secs, file: f?.path, url: URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })) }); say('Recording kept', `The whole piece, ${clock(secs)}, as “${title}”. It’s under Saved`); } catch (e) { console.error(e); say('The recording didn’t finish', `${e.message}. The session is safe, so try again`, 'warn'); } finally { t.busy = false; body(); }
}
// --- export: out of the app, to wherever she wants it. She can go on playing while it is made.
const song = () => { if (app.tl) return app.tl.line; app.story.run(false); const l = app.story.line(); body(); return l; };
function exporting() {
  if (app.sending) { app.sending.off = true; return say(null, 'Stopping the export'); } if (!(app.tl ? app.tl.line.clips.length : app.story.events.length)) return say(null, 'Nothing to export yet. Describe a sound first');
  const n = sounds(song()).length; if (!n) return say(null, 'Every sound is muted'); $('exportCount').textContent = `${n === 1 ? 'One WAV' : `${n} WAVs`} that line up in GarageBand, Logic or Ableton`; ship('song');
}
async function ship(kind) {
  $('export').close(); const line = song(), job = { off: false }; let to = null, last = 0; if (app.sending) return; app.sending = job;
  try {
    to = await native.send.where(kind, kind === 'sounds' ? folderOf(line) : line.title); if (!to) return; $('send').textContent = 'Stop export'; say('Exporting', 'Starting');
    const n = await send(line, kind, bank, { put: (name, wav) => native.send.put(to.id, name, wav), stopped: () => job.off, tell: (p) => { const now = performance.now(); if (job.off || now - last < 250 || $('heard').textContent !== 'Exporting') return; last = now; say(null, `${Math.round(p * 100)}% done`); } });
    if (job.off) return say('Export stopped', n ? `${n} finished ${n === 1 ? 'sound is' : 'sounds are'} in “${to.name}”` : 'Nothing was saved'); app.sent = to.id; say('Exported', `${kind === 'sounds' ? `${n} ${n === 1 ? 'sound' : 'sounds'} in the folder ` : ''}“${to.name}”`); $('find').hidden = false;
  } catch (e) { console.error(e); say('The export didn’t finish', `${e.message}. The session is safe, so try again`, 'warn'); } finally { app.sending = null; $('send').textContent = 'Export'; body(); }
}
function unfold(l, mine) {
  deepen(null);
  if (app.tl) shut(true); else { engine.stop(); app.due = false; body(); alone([], true); store(app.story); } app.live = { state: app.state, mine: mine || l.id === app.story.id }; asked++;
  app.tl = { line: l, past: [], at: 0, to: null }; document.body.dataset.view = 'time'; $('board').hidden = false; $('title').value = l.title; board.zoom = 1; board.pick = null; board.at = 0; board.draw(l); board.scale(1); $('lanes').scrollTo(0, 0); aim(0); app.tl.to = null; body(); $('piece').hidden = true; if (!$('panel').hidden) drawer(false); paint();
  say(l.title, l.rebuilt ? 'Rebuilt from what you said. Slider, mute and remove clicks weren’t written down, so it may differ' : 'Drag a block to move it, up or down for another row, or its ends to trim. Shift-click to choose several. Hold space to add or change something from the line'); $('play').focus({ preventScroll: true });
}
const timeline = () => { if (app.tl) return; if (!app.story.events.length) return say(null, 'Nothing to lay out yet. Describe a sound first'); app.story.run(false); unfold(app.story.line(), true); };
async function reopen(id) { if (app.tl?.line.id === id) return drawer(false); if (!app.tl && id === app.story.id) return timeline(); try { const f = await disk.open(id), l = unpack(f.text, f.takes, (k, sr) => { const d = new Float32Array(k.slice().buffer), b = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: sr }); b.copyToChannel(d, 0); return b; }); unfold({ ...l, id }, false); } catch (e) { console.error(e); say(null, `Couldn’t open that session: ${e.message}`, 'warn'); } }
// Back to playing live, with everything that is on the timeline: one sound from every row. The arrangement stays in the session, and what she
// does next goes onto it. Going back once more after opening an older session returns to what was playing before.
function shut(moving) {
  const t = app.tl; if (!t) return; deepen(null); player.halt(); alone([], true); clearTimeout(t.soon); clearTimeout(t.jump); store(t.line); app.tl = null; board.waves.clear(); app.state = app.live.state; const mine = app.live.mine, own = () => { app.story.run(false); app.story = new Story(() => ctx.currentTime, t.line.clips.length ? t.line : null, Math.round(t.at)); app.state = resume(t.line); };
  if (mine && t.dirty) { own(); app.past = []; app.steps = []; } else if (!mine && !moving) { if (app.state.parts.length || app.story.events.length) remember(); own(); } if (moving) return;
  app.plan = arrange(app.state); app.story.add(app.state); delete document.body.dataset.view; $('board').hidden = true; rows(); body(); paint(); say(app.state.parts.length ? 'Back to playing live' : 'Describe a sound', app.state.parts.length ? 'Everything on the timeline came with you' : 'The session is saved'); $('time').focus({ preventScroll: true });
}

// --- words, heard or typed: each sound she describes is one part, and nothing arrives that she did not ask for
const CHAT = /^(?:hello|hi|hey|testing|test|what|why|who|when|where|did|do you|does|are you|is this|is it|should|sorry)\b|can you hear me/;
const all = () => { if (engine.only.size) return alone([]); if (app.tl) { remember(); return lay({ ...app.tl.line, lanes: app.tl.line.lanes.map((l) => ({ ...l, off: false })) }); } remember(); to({ ...app.state, parts: app.state.parts.map((p) => ({ ...p, off: false })) }); say('Everything back in', cap(list(app.state.parts.map(labelOf)))); };
const ask = (set, text) => new Promise((yes) => { if (!app.ear?.llm) return yes(null); const id = ++asked, done = (r) => { clearTimeout(t); waiting.delete(id); yes(id === asked ? r : undefined); }, t = setTimeout(() => done(null), 6000); waiting.set(id, done); native.ear.ask({ id, text, set }); });
const told = (r) => { const names = list(r.said), one = r.hows.length === 1 ? r.hows[0] : new Set(r.hows).size === 1 ? r.hows[0] : 'mixed'; return one === 'again' ? `${cap(labelOf(r.state.parts.find((p) => p.id === r.touched[0])))} is already here. Say “another” for a second one` : one === 'add' ? `Added ${names}` : one === 'change' ? `Changed ${names}` : one === 'swap' ? `Now ${/^(?:strings|chimes)/.test(names) || r.said.length > 1 || /s$/.test(names) ? '' : /^[aeio]/.test(names) ? 'an ' : 'a '}${names}` : cap(names); };
// Everything said in one hold is one step: one change to the song, and one press of Go back.
function put(r, first) {
  const again = r.hows.length > 0 && r.hows.every((h) => h === 'again'), song = r.hows.every((h) => h === 'song'); if (!again && first) remember(); to(r.state, song ? { start: engine.playing } : undefined); body(); mark(r.touched);
  const p = r.state.parts.find((x) => x.id === r.touched.at(-1)); if (p && !again) plate.say(labelOf(p), 1500); app.fresh = r.added; return !again;
}
const DO = { export: () => exporting(), alone: (ids) => { const some = ids.filter((id) => !(app.tl ? app.tl.line.lanes : app.state.parts).find((x) => x.id === id)?.off); if (!some.length) return say(null, 'That one is muted'); alone(some); }, undo, keep, stop, new: renew, play, all, timeline, book: () => leaf(true), unbook: () => leaf(false), words: unsung, live: () => (app.tl ? shut() : say(null, 'The timeline isn’t open')), bars: () => measured('bars'), minutes: () => measured('minutes') };
function measured(v) { board.measure(v); say(null, app.tl ? `Showing ${v}` : `The timeline will show ${v}`); }
function unsung() { say(null, 'Sung words are only in the Mac app. Hum a line, or describe another sound'); }
async function settle(text, sure = true) { if (vocal(text, app.state)) return unsung();
  const now = app.state, note = { text, n: clauses(text, now).length }, news = [], lost = [], more = []; let rest = text, first = true, praise = 0, early = false, missing = null, ran = false; app.log.push(note);
  for (let k = 0; k < 8 && rest; k++) {
    const r = act(rest, app.state, { added: app.fresh || [] }); if (r.said.length || r.touched.length) { if (put(r, first)) first = false; news.push(told(r)); }
    praise += r.praise; early ||= r.early; missing ||= r.missing; more.push(...r.more); lost.push(...r.lost); rest = r.rest; (note.how ||= []).push(...r.hows); if (r.cmd) { note.cmd = r.cmd; ran = true; if (['undo', 'new'].includes(r.cmd)) { first = true; app.fresh = []; news.length = 0; } await DO[r.cmd]?.(r.ids, r.voice); }
  }
  const wait = [...new Set(more)], after = wait.length && (news.length || !ran) ? `One sound at a time. Say “add ${wait[0]}” next` : ''; if (after) { note.more = wait; news.push(after); }
  if (news.length) say(null, news.join('. '));
  const odd = lost.filter((l) => l.unknown.length || l.felt.length); if (odd.length) { note.lost = odd.map((l) => l.lost); const bad = []; for (const l of odd) if (!(sure && !CHAT.test(l.lost.toLowerCase()) && forSound(l.lost) && await puzzle(l, note, news, first))) bad.push(l.lost); else first = false; if (bad.length && (news.length || ran)) say(null, `${news.length ? `${news.join('. ')}. ` : ''}I didn’t follow “${bad.join('”, “')}”`); else if (bad.length) say(null, CHAT.test(bad[0].toLowerCase()) ? 'I can hear you. Describe a sound, like “a soft low cello”' : sure && forSound(bad[0]) ? 'I don’t have a sound for that yet. Try naming one, like cello, drum or rain' : 'I didn’t catch that. Hold space and say it again'); return; }
  if (news.length || ran) { if (missing && news.length) say(null, `${news.join('. ')}. There’s no ${missing} here`); return; }
  if (missing) return say(null, missing === 'that' ? 'Nothing to change yet. Describe a sound first' : `There’s no ${missing} here`); if (early) return say(null, 'Describe a sound first, then I can change how it moves');
  say(null, praise && now.parts.length ? 'Glad you like it. Nothing changed' : 'I can hear you. Describe a sound, like “a soft low cello”');
}
// Words the app has no sound for: the Mac's own model has a go at what she meant. True when it found something.
async function puzzle(l, note, news, first) {
  const some = app.state.parts.length > 0, steer = l.steer && some, lay = (op, what) => { const r = perform(app.state, [op]); if (!r.touched.length) return false; const out = { state: r.state, said: r.said, touched: r.touched, hows: [op.op || 'add'], added: r.state.parts.filter((x) => !app.state.parts.includes(x)).map((x) => x.id) }; put(out, first); news.push(told(out)); say(null, news.join('. ')); return true; };
  say(null, 'Finding that sound'); plate.say([...l.unknown].sort((a, b) => b.length - a.length)[0] || l.lost, 1800);
  const answer = await ask(steer ? 'feel' : 'part', l.lost); if (answer === undefined) return true; note.model = answer;
  const bend = (x) => { const { state, said: s } = apply(app.state, x); if (first) remember(); to(state, { start: engine.playing }); body(); news.push(cap(list(s.slice(0, 3))) || 'Changed'); say(null, news.join('. ')); return true; };
  if (steer) { const f = answer && fromReading(answer); if (f) return bend([{ kind: 'toward', feel: f, amount: 0.8, name: 'that', said: nearestFeeling(f) }]); } else { const op = answer && fromPart(answer, l.lost); if (op) return lay(op); }
  if (l.felt.length) return some ? bend(l.felt) : lay({ ...suits(apply(app.state, l.felt).state.feel, {}), words: l.lost }); return false;
}
// One request at a time, in the order they were said, however quickly they come.
let line = Promise.resolve(); const next = (f) => (line = line.then(f).catch((e) => { console.error(e); say(null, 'Something went wrong with that one. Try it again', 'warn'); }));
function type(text) { text = text.trim(); if (!text) return; const at = spot(); return next(() => { aim(at); const did = shape.open ? shape.said(text) : null; say(`“${text}”`, did ?? ''); return did == null ? settle(text) : null; }); }

// --- her voice
// She holds the space bar and talks. It listens from just before the press until just after she lets go, and a pause in the middle is only a pause.
const means = (t) => { const r = understand(t, app.state); return r.ops.length > 0 || r.commands.length > 0 || r.intents.length > 0 || !!isolated(t, app.state) || !!vocal(t, app.state); };
// Words that make sense are words, however slowly they are drawn out.
const singing = (f, t) => !vox.open && isSung(f, t ? t.split(' ').length + (means(t) ? 3 : 0) : 0), HOW = 'Hold space and say what you want to hear';
const quieter = (to) => { if (u && u.to !== to) { u.to = to; if (u.playing || engine.playing || to === 1) engine.speak(to < 1, to); } };
function begin() {
  const at = spot(); aim(at); u = mic.talk(); Object.assign(u, { at, id: app.uid, words: new Words(), plan: app.plan, playing: engine.playing, clock: engine.playing && { ...engine.clock }, bar: engine.playing && engine.bar, to: 1 }); u.words.clear(app.uid); said.set(app.uid, u); app.now = u; u.over = new Promise((r) => { u.ended = r; });
  quieter(0.06); document.body.dataset.voice = 'on'; app.pre.forEach((s) => native?.ear.audio(s)); app.pre = []; say('I’m listening', 'Let go when you’re done');
}
const lit = (on, text) => { document.body.dataset.listening = on ? 'yes' : 'no'; $('listen').setAttribute('aria-pressed', String(on)); $('listenText').textContent = text; if (!on) $('listen').style.setProperty('--lv', 0); };
const IDLE = native.words('Hold space to talk');
async function press() {
  if (app.held || !engine) return; app.held = true; hush(); ctx.resume(); clearInterval(app.tail); lit(true, mic?.open ? 'Listening' : 'Opening mic'); if (u) return;
  if (!mic?.open) { say(null, 'Opening the microphone'); if (!(await warm())) { app.held = app.latched = false; return lit(false, IDLE); } if (!app.held) { lit(false, IDLE); return say(null, `The microphone is ready. ${HOW}`); } lit(true, 'Listening'); }
  begin();
}
function release() {
  if (!app.held) return; app.held = app.latched = false; if (!u) return; lit(false, IDLE); const t = performance.now(); clearInterval(app.tail);
  // People let go on the last word. Stay with her until it is finished.
  app.tail = setInterval(() => { if (app.held) return; const gone = performance.now() - t; if (gone > 900 || (gone > 280 && ctx.currentTime - u.last > 0.22)) { clearInterval(app.tail); finish(); } }, 30);
}
function finish() {
  const x = mic?.done() || u; if (!u) return; quieter(1); u = null; engine.resonate(0, 0); plate.voice(0, 0); document.body.dataset.voice = 'off';
  if (app.ear?.speech) { native.ear.end(x.id); app.uid = x.id + 1; clearTimeout(app.deaf); app.deaf = setTimeout(restart, 7000, x.id); } else x.ended();
  if (x.n || x.words.text) say(null, 'One moment'); next(() => take(x));
}
function heard(m) { const x = said.get(m.u); if (!x || !x.words.add(m) || !x.words.text || x !== app.now) return; if (singing(x.frames.slice(-220), x.words.text)) return; if (x === u) quieter(0.02); say(`“${shown(x.words.text)}”`, x === u ? 'Listening. Let go when you’re done' : 'One moment'); }
// If the part that reads words ever goes silent, start it again instead of leaving her talking to nobody.
function restart(id) { app.log.push({ restart: id }); app.ear = null; native.ear.start(HINTS); }
async function take(x) {
  await Promise.race([x.over, later(6500)]); said.delete(x.id); aim(x.at); const words = x.words, readings = words.text ? words.readings() : [], text = words.text, best = text && clearest(readings, app.state), sung = x.n > 0 && singing(x.frames, best);
  if (sung) { const n = toNotes(x.frames); if (n.length >= 2) return hum(n, x); if (n.length === 1 && n[0].d > 0.6) return hold(n[0]); }
  if (text && shape.open) { aim(x.at); const did = shape.said(shown(best)); if (did != null) { native?.note?.({ heard: best, readings: words.all(), sure: words.sure(), long: +x.long.toFixed(1), top: +x.top.toFixed(3) }); return say(`“${shown(best)}”`, did); } }
  if (text && vox.open) { const did = vox.said(shown(text), best, app.state); if (did != null) { native?.note?.({ heard: text, readings: words.all(), sure: words.sure(), long: +x.long.toFixed(1), top: +x.top.toFixed(3) }); return did && say(`“${shown(text)}”`, did); } }
  if (text) { if (x === app.now) say(`“${shown(best)}”`, ''); native?.note?.({ heard: best, readings: words.all(), sure: words.sure(), long: +x.long.toFixed(1), top: +x.top.toFixed(3) }); return settle(best, words.sure()); }
  app.log.push({ missed: +x.long.toFixed(2), top: x.top }); if (x.long < 0.5) return say(null, 'Keep holding space while you talk, then let go');
  // Nothing at all: the chosen microphone may be shut inside a closed lid.
  if (x.top < 0.0004) { if (mic?.own) { mic.plain = true; mic.stop(); await warm(); return say(null, 'That microphone was silent, so I’ve moved to the other one. Hold space and try again', 'warn'); } return say(null, 'No sound is coming from the microphone. Check which one this page is using, next to its address', 'warn'); }
  if (x.n < 6) return say(null, x.top < 0.004 ? 'I can barely hear you. Come closer, or turn the microphone up' : 'I didn’t hear anything. Hold space and say it again', 'warn');
  say(null, native.blocked ? 'Allow the microphone for this page, next to its address, or type it' : app.ear && !app.ear.speech ? 'I can hear you, but this browser can’t turn speech into words. Try Chrome or Safari, or type it' : !app.ear ? 'I can hear you, but the part that reads words is still starting. Try again in a moment' : 'I heard you, but couldn’t make out the words. Hold space and say it again, a little closer', 'warn');
}
// A hum is one part too: her own line, and nothing around it. It keeps to the music if there is any.
function hum(notes, mine) {
  const P = audible(app.state), p = mine.plan, timed = mine.playing && P.some((x) => x.kind === 'beat' || tonal(x)), keyed = P.some(tonal), now = timed ? { ...(keyed && { key: p.key, minor: !['major', 'lydian', 'mixolydian'].includes(p.mode) }), bpm: p.bpm } : null; let at = null; const late = (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.012;
  if (timed) { const c = mine.clock; at = mod(c.b + (notes[0].t - late - c.t) / c.spb - (mine.bar.was ?? 0), p.beats); }
  const s = makeSong(notes, { feel: app.state.feel, now, beats: p?.beats || 4, at }), same = keyed && s.key === p.key, take = mic.clip(mine.t0 - 0.12, mine.frames[mine.frames.length - 1].t + 0.15), melody = { ...s.melody, notes: s.melody.notes.map((n) => ({ ...n, slice: { at: n.at, len: n.len } })), voiced: true, take };
  const n = app.state.count + 1, low = notes.map((x) => x.m).sort((a, b) => a - b)[notes.length >> 1] < 47, part = { id: `p${n}`, n, kind: 'hum', inst: 'hum', play: 'line', comp: null, high: 0, loud: 0, bright: 0, far: 0, pace: 0, level: 1, off: false, words: 'the line you hummed', melody, voiced: true };
  const st = { ...app.state, parts: [...app.state.parts, part], count: n, last: part.id }; if (!keyed) Object.assign(st, { key: s.key, mode: s.mode, chords: s.chords }); if (!timed) { st.bpm = s.bpm; st.speed = 1; }
  // Sung down low, it is a bassline, and a bass plays it.
  if (low) { const r = perform(st, [{ op: 'swap', kind: 'inst', inst: 'synthbass', plain: 'bass', name: 'bassline', words: 'the bassline you hummed', match: [part.id], set: {}, by: {} }]); remember(); to(r.state); body(); mark([part.id]); app.log.push({ hum: notes.length, low, key: s.key, bpm: s.bpm }); return say('The bassline you hummed', 'Added, on a bass'); }
  remember(); to(st); body(); setTimeout(saveNow, 400); mark([part.id]); say('The line you hummed', keyed ? 'Added, in with the rest' : 'Added. Say “play that on a cello” to change its voice'); app.log.push({ hum: notes.length, key: s.key, bpm: s.bpm, same, at });
}
// One long note becomes one long note underneath everything.
function hold(note) {
  const keyed = audible(app.state).some(tonal), n = app.state.count + 1, part = { id: `p${n}`, n, kind: 'inst', inst: 'hum', play: 'drone', comp: null, high: clamp((note.m - 57) / 14, -1, 1), loud: 0, bright: 0, far: 0, pace: 0, level: 1, off: false, words: 'the note you held' };
  remember(); to({ ...app.state, parts: [...app.state.parts, part], count: n, last: part.id, ...(keyed ? null : { key: mod(Math.round(note.m), 12), chords: null, mode: null }) }); body(); mark([part.id]); say('The note you held', 'Added underneath');
}

// Open and waiting, so nothing is lost to a slow start. It only listens while she holds.
function warm() {
  if (mic?.open) return Promise.resolve(true); return app.opening ||= (async () => {
    try {
      if (native && !(await native.micAllowed())) throw Object.assign(new Error(), { name: 'NotAllowedError' }); app.uid ??= 0; app.pre = [];
      const was = mic?.plain, m = new (native.touch ? native.Hear : Mic)(ctx, { full: () => { say(null, 'That’s a long one. Working through it'); app.held = app.latched = false; lit(false, IDLE); finish(); }, lost: () => { mic.stop(); if (u) release(); if (document.hasFocus()) warm(); }, speech: (s) => { if (u) native?.ear.audio(s); else { app.pre.push(s); if (app.pre.length > 8) app.pre.shift(); } }, level: (f, loud) => {
        if (!u) return; const lv = Math.min(1, Math.sqrt(f.v) * 2.6).toFixed(2); if (lv !== app.meter) { app.meter = lv; $('listen').style.setProperty('--lv', lv); } const near = u.frames.slice(-220), tune = !u.words.text && u.n > 20 && singing(near); quieter(u.words.text ? 0.02 : tune ? 0.6 : 0.06);
        const sung = engine.playing && loud && f.clear > 0.84 && tune && audible(app.state).some(tonal); engine.resonate(sung ? f.m : 0, sung ? Math.min(1, f.v * 9) : 0); plate.voice(loud ? f.m : 0, f.v); } });
      m.plain = was; await m.start(); mic = m; $('fix').hidden = true; return true;
    } catch (e) { const no = e.name === 'NotAllowedError'; say(no ? 'I can’t hear you yet' : 'No microphone found', no ? 'Allow the microphone for this page, next to its address, or type what you want to hear' : 'Plug one in and hold space again, or type what you want to hear', 'warn'); $('fix').hidden = !(no && native); return false; } finally { app.opening = null; }
  })();
}
// The microphone is let go a minute after she moves to something else.
const away = () => { release(); clearTimeout(app.cool); app.cool = setTimeout(() => { if (!u && !document.hasFocus()) mic?.stop(); }, 60000); }, back = async () => { clearTimeout(app.cool); if (!mic?.open && (!native || await native.micReady())) warm(); };

// --- the sounds in the piece, in her words, and the takes she kept
const ICON = { alone: '<path d="M5 16v-3.5a7 7 0 0 1 14 0V16"/><path d="M5 14.5h2.5v5H6.5A1.5 1.5 0 0 1 5 18zM19 14.5h-2.5v5h1A1.5 1.5 0 0 0 19 18z"/>', on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>', off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>' }, svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function rows() {
  const act = document.activeElement?.dataset?.k, ul = $('parts'), P = app.state.parts, set = (id, x, o) => { remember(); to({ ...app.state, parts: app.state.parts.map((p) => (p.id === id ? { ...p, ...x } : p)) }, o); body(); };
  ul.replaceChildren(...P.map((p) => {
    const li = document.createElement('li'), name = [labelOf(p), ...ways(p).filter((w) => !(p.words || '').includes(w))].join(', '), said = p.words || name; li.dataset.id = p.id; const lone = engine?.only, mine = lone?.has(p.id); li.className = p.off ? 'off' : lone?.size && !mine ? 'hush' : '';
    li.innerHTML = `<div><button class="words" data-k="e${p.id}" title="Edit this sound"><b></b></button><span></span></div><input type="range" data-k="l${p.id}" min="0.15" max="1.8" step="0.05" value="${p.level ?? 1}" ${p.off ? 'disabled' : ''}><button class="icon" data-k="s${p.id}" aria-pressed="${!!mine}" title="Hear it on its own" ${p.off ? 'disabled' : ''}>${svg(ICON.alone)}</button><button class="icon" data-k="m${p.id}" aria-pressed="${!p.off}">${svg(p.off ? ICON.off : ICON.on)}</button><button class="icon" data-k="x${p.id}">${svg('<path d="m7 7 10 10m0-10L7 17"/>')}</button>`;
    li.querySelector('b').textContent = cap(said); li.querySelector('span').textContent = p.off ? 'muted' : said.includes(name) || p.kind === 'hum' ? '' : name; const [w, range, solo, mute, out] = li.querySelectorAll('[data-k]'); w.onclick = () => deepen(p.id); w.setAttribute('aria-label', `Edit ${said}`); range.setAttribute('aria-label', `${said}, level`); solo.setAttribute('aria-label', `Hear only ${said}`); solo.onclick = () => flip(p.id); mute.setAttribute('aria-label', `${p.off ? 'Unmute' : 'Mute'} ${said}`); out.setAttribute('aria-label', `Remove ${said}`);
    mute.onclick = () => { const p1 = app.state.parts.find((x) => x.id === p.id); set(p.id, { off: !p1.off }, { start: p1.off || engine.playing }); }; out.onclick = () => { remember(); to({ ...app.state, gone: [p], parts: app.state.parts.filter((x) => x.id !== p.id), last: app.state.last === p.id ? app.state.parts.filter((x) => x.id !== p.id).at(-1)?.id ?? null : app.state.last }, { start: engine.playing }); body(); say(null, `${cap(said)} removed`); };
    range.onpointerdown = remember; range.oninput = () => { app.state = { ...app.state, parts: app.state.parts.map((x) => (x.id === p.id ? { ...x, level: +range.value } : x)) }; app.plan = arrange(app.state); const q = engine.plan?.parts.find((x) => x.id === p.id); if (q) { q.on = app.plan.parts.find((x) => x.id === p.id).on; engine.mixTo(engine.plan); } }; range.onchange = () => app.story.add(app.state); return li;
  })); $('piece').hidden = !P.length; if (act) ul.querySelector(`[data-k=${act}]`)?.focus();
}
function mark(ids) { for (const id of ids) { const li = document.querySelector(`#parts li[data-id=${id}]`); if (!li) continue; li.classList.add('new'); li.scrollIntoView({ block: 'nearest' }); } }
function kept() {
  $('keptNone').hidden = !!app.kept.length; $('kept').replaceChildren(...app.kept.map((k) => { const li = document.createElement('li'); li.innerHTML = `<button class="icon" aria-label="Play">${svg('<path d="M8 5.5v13l10-6.5z"/>')}</button><div><b></b><span></span></div>${k.file ? '<button class="quiet">Download</button>' : ''}`; li.querySelector('b').textContent = k.title; li.querySelector('span').textContent = `${Math.floor(k.secs / 60)}:${String(k.secs % 60).padStart(2, '0')}`; li.querySelector('.icon').onclick = () => { if (app.player) { app.player.pause(); if (app.player.src === k.url) { app.player = null; return; } } if (engine.playing) stop(); app.player = new Audio(k.url); app.player.play(); }; const q = li.querySelector('.quiet'); if (q) q.onclick = () => native.show(k.file); return li; }));
}
// Every session, newest first. The one on screen is marked, and cannot be thrown away from under her.
async function sessions() {
  if (!disk) return; await saveNow(); const L = await disk.list(), here = app.tl ? app.tl.line.id : app.story.id; $('sessionsNone').hidden = L.length > 0;
  $('sessions').replaceChildren(...L.map((x) => { const li = document.createElement('li'), d = new Date(x.made), day = d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }), b = document.createElement('button'), t = document.createElement('b'), i = document.createElement('span'); b.className = 'open'; b.dataset.id = x.id; t.textContent = x.title; i.textContent = `${day}, ${d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })} · ${clock(x.secs || 0)} · ${x.sounds} sound${x.sounds === 1 ? '' : 's'}${x.id === here ? ' · open now' : ''}`; b.append(t, i); b.onclick = () => (app.tl?.line.id === x.id ? drawer(false) : reopen(x.id)); li.append(b);
    if (x.id !== here) { const o = document.createElement('button'); o.className = 'icon'; o.innerHTML = svg('<path d="M5 7.5h14M10 7V5h4v2M7 7.5l.8 11.5h8.4L17 7.5M10.5 11v5M13.5 11v5"/>'); o.setAttribute('aria-label', `Delete ${x.title}`); o.onclick = async () => { if (!o.sure) { o.sure = true; return say(null, `Press again to delete “${x.title}”. It can’t be brought back`, 'warn'); } try { await disk.bin(x.id); say(null, `“${x.title}” is deleted`); } catch (e) { say(null, `Couldn’t delete it: ${e.message}`, 'warn'); } sessions(); }; li.append(o); } return li; }));
}
// --- the dictionary. Hearing an entry never touches the piece or the tape: it is made on the side and played over the top, with her music turned down.
function leaf(open = !book.open) { if (open && !$('panel').hidden) drawer(false); if (open && vox.open) vox.show(false); if (open) deepen(null); if (open !== book.open) book.show(open); }
function hush() { app.peek = (app.peek || 0) + 1; const x = app.sample; app.sample = null; book?.playing(null); vox?.playing(false); if (!x) return; if (x.s) { x.g.gain.cancelScheduledValues(0); x.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); x.s.stop(ctx.currentTime + 0.2); } if (x.low && !u) engine.speak(false); }
async function hear(e, text) {
  const same = app.sample?.e === e; hush(); if (same) return; const id = app.peek, x = app.sample = { e }; ctx.resume(); if (e === vox) { vox.playing(true); setTimeout(() => { if (app.sample === x && !x.s) say(null, 'Getting that voice ready'); }, 700); } else book.playing(e);
  try {
    const now = app.tl ? stateAt(app.tl.line, spot()) : app.state, r = typeof text === 'string' ? act(text, now, { added: app.fresh || [] }) : text(now), more = r.more || r.state.parts.filter((p) => !now.parts.some((q) => q.id === p.id)), from = more.length ? arrange({ ...r.state, parts: more }) : arrange(now), late = more.some((p) => FILLS[p.inst]), sung = more[0]?.kind === 'vocal' && scoreOf(from, from.parts[0]), secs = sung ? clamp(sung.bars * from.beats * 60 / from.bpm + 1.8, 4, 30) : more.length ? 7 : 9;
    // A change is heard happening: the piece as it is, then the piece as it would be.
    const { buf } = await renderOffline(from, late ? 34 : secs, bank, more.length ? {} : { then: { plan: arrange(r.state), at: 2.5 } }); if (id !== app.peek) return;
    // A riser waits for its moment, so go straight to it.
    const skip = late ? Math.max(0, buf.getChannelData(0).findIndex((v) => Math.abs(v) > 0.003) / buf.sampleRate - 0.05) : 0;
    const s = x.s = new AudioBufferSourceNode(ctx, { buffer: buf }), peak = buf.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0), up = more.length ? Math.min(3, Math.max(1, 0.5 / (peak || 1))) : 1, g = x.g = new GainNode(ctx, { gain: up }), t = ctx.currentTime + 0.02; s.connect(g).connect(ctx.destination); g.gain.setValueAtTime(up, t + secs - 1.6); g.gain.linearRampToValueAtTime(0, t + secs - 0.05); if (engine.playing) { x.low = true; engine.speak(true, 0.05); } s.onended = () => { if (app.sample === x) hush(); }; s.start(t, skip, secs); app.heardAt = t; if ($('did').textContent === 'Getting that voice ready') say(null, 'Here it is');
  } catch (err) { console.error(err); if (id === app.peek) { hush(); say(null, 'That one wouldn’t play. Try it again', 'warn'); } }
}
// --- vocals: her words, in the voice she picks. On the timeline it is the picked block, or a new one from the line.
function voices(open = !vox.open, v = null) {
  if (open) { if (!$('panel').hidden) drawer(false); if (book.open) book.show(false); deepen(null); if (!vox.open) vox.show(true); if (v) { if (vox.id) vox.fresh(); vox.voice(v); } say(vox.words ? 'Your words are in the box' : 'Say the words', 'Hold space and say or sing them. Then pick a voice'); } else if (vox.open) vox.show(false);
}
const reword = (p) => { voices(true); vox.load(p); say(p.words, 'Change the words or the voice, then press Update'); };
// Where a vocal already on the timeline is changed: the picked block, or the one under the line, or its last.
const place = (id) => { const t = app.tl; if (!t || !id) return spot(); const C = t.line.clips.filter((c) => c.lane === id), at = spot(), c = C.find((x) => x.id === board.pick) || C.find((x) => x.from <= at && x.to > at) || C.at(-1); return c ? c.from : at; };
const voiced = (s, o) => sing(s, { ...o, op: o.id && s.parts.some((p) => p.id === o.id) ? 'words' : 'add' });
function sungIn(o) { hush(); ctx.resume(); const at = place(o.id); return next(() => { aim(at); const old = app.state.parts.some((p) => p.id === o.id), { state, part } = voiced(app.state, o); remember(); to(state, old ? { start: engine.playing } : undefined); vox.load(part); body(); mark([part.id]); plate.say(labelOf(part), 1500); app.fresh = old ? [] : [part.id]; say(part.words, `${old ? 'Changed' : 'Added'}, ${labelOf(part)}`); }); }
// --- one sound on its own. Live, it is the sound. On the timeline it is one block of it, or every block in its row.
function deepen(id, clip = null) {
  if (!shape) return; if (!id) { if (shape.open) { shape.shut(); app.base = null; } return; } if (!$('panel').hidden) drawer(false); if (book.open) book.show(false); if (vox.open) vox.show(false); const again = shape.open && shape.id === id;
  if (!again) app.base = app.tl ? new Map(app.tl.line.clips.filter((c) => c.lane === id).map((c) => [c.id, c.part])) : app.state.parts.find((p) => p.id === id); shape.load(id, clip); if (!again) say(shape.g.name, 'Everything here changes this sound only. Hold space and say it, or use the sliders');
}
const under = () => { const C = app.tl.line.clips.filter((c) => c.lane === shape.id), at = app.tl.at; return C.find((c) => c.id === shape.clip) || C.find((c) => c.from <= at && c.to > at) || C[0]; };
function subject() {
  const id = shape.id, tl = app.tl; if (!tl) { const p = app.state.parts.find((x) => x.id === id); return p && { p, state: app.state, name: nameOf(p), blocks: 1, changed: !alike(p, app.base) }; }
  const c = under(); if (!c) return null; const all = tl.line.clips.filter((x) => x.lane === id); return { c, p: c.part, state: stateAt(tl.line, c.from), name: nameOf(c.part), blocks: all.length, changed: all.some((x) => app.base?.has(x.id) && (shape.every || x.id === c.id) && !alike(x.part, app.base.get(x.id))) };
}
const alike = (a, b) => !b || JSON.stringify({ ...a, off: 0 }) === JSON.stringify({ ...b, off: 0 });
// `patch` is what is different, or a way of working it out for each block.
function reshape(patch, note, kept) {
  const g = subject(); if (!g) return; hush(); if (app.tl) hand(edit(app.tl.line, shape.id, shape.every ? null : g.c.id, patch)); else { const q = { ...g.p, ...(typeof patch === 'function' ? patch({ part: g.p }) : patch) }; if (!kept) remember(); to({ ...app.state, parts: app.state.parts.map((p) => (p.id === q.id ? q : p)) }, { start: engine.playing }); body(); } if (note) say(nameOf(subject()?.p || g.p), note);
}
// A slider on the move: heard straight away, and written down once she lets go.
function slide(patch) {
  const g = subject(), q = engine.plan?.parts.find((x) => x.id === shape.id); if (!g) return; const s = { ...g.state, parts: g.state.parts.map((p) => (p.id === shape.id ? { ...p, ...patch } : p)) }; if (!q || !engine.playing || (app.tl && !shape.every && !(app.tl.at >= g.c.from && app.tl.at < g.c.to))) return;
  const a = arrange(s).parts.find((x) => x.id === shape.id); if (!a) return; for (const k of ['on', 'level', 'bright', 'far', 'side', 'echo', 'drive']) q[k] = a[k]; engine.mixTo(engine.plan);
}
// A whole new version of the sound: only what is different goes in, so other blocks keep what was theirs.
const become = (q) => { const g = subject(), d = {}; for (const k of new Set([...Object.keys(g.p), ...Object.keys(q)])) if (!['id', 'n', 'off'].includes(k) && JSON.stringify(g.p[k]) !== JSON.stringify(q[k])) d[k] = q[k]; reshape(d); };
const restore = () => { const b = app.base; reshape(app.tl ? (c) => b.get(c.id) && whole(c.part, b.get(c.id)) : ({ part }) => ({ ...whole(part, b), off: part.off }), 'Back to how it was'); };
const whole = (now, was) => ({ ...Object.fromEntries(Object.keys(now).map((k) => [k, undefined])), ...was });
function single() { const on = engine.only.has(shape.id) && engine.only.size === 1; if (on) return alone([]); const g = subject(); if (app.tl ? app.tl.line.lanes.find((l) => l.id === shape.id)?.off : g.p.off) return say(null, 'That one is muted'); alone([shape.id]); if (engine.playing) return; ctx.resume(); if (app.tl) run(app.tl.at >= g.c.from && app.tl.at < g.c.to ? app.tl.at : g.c.from); else play(); }
function drawer(open = $('panel').hidden) { if (open && book.open) leaf(false); if (open && vox.open) vox.show(false); if (open) deepen(null); $('panel').hidden = !open; $('shelf').setAttribute('aria-expanded', String(open)); if (open) { kept(); sessions(); $('panel').querySelector('button')?.focus(); } else $('shelf').focus(); }
function typing(first = '') { const f = $('type'); f.hidden = false; $('note').hidden = true; const i = $('typed'); i.value = first; i.focus(); }
const doneTyping = () => { $('type').hidden = true; $('note').hidden = false; };

// --- moving the feeling by hand
function hands() {
  const c = $('plate'); let from = null, next = 0, wait = null;
  c.onpointerdown = (e) => { if (e.button) return; c.setPointerCapture(e.pointerId); ctx.resume(); from = { x: e.clientX, y: e.clientY, s: app.state, moved: false }; };
  c.onpointermove = (e) => {
    if (!from) return; const dx = (e.clientX - from.x) / innerWidth * 1.5, dy = (from.y - e.clientY) / innerHeight * 1.7; if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return; if (!from.moved) { from.moved = true; remember(); document.body.dataset.drag = 'yes'; asked++; }
    const f = from.s.feel, feel = { ...f, energy: clamp(f.energy + dx), pulse: clamp(f.pulse + dx * 0.95), full: clamp(f.full + dx * 0.3), light: clamp(f.light + dy), tension: clamp(f.tension - dy * 0.35) }, s = { ...app.state, feel }; app.state = s; paint(); say(cap(nearestFeeling(feel)), 'Moving the feeling by hand');
    if (engine.playing) engine.mixTo(arrange(s)); const go = () => { next = performance.now() + 380; wait = null; to(app.state, { start: engine.playing }); }; if (performance.now() > next) go(); else wait ||= setTimeout(go, next - performance.now());
  };
  c.onpointerup = c.onpointercancel = () => { if (from?.moved) { to(app.state, { start: engine.playing }); body(); } from = null; delete document.body.dataset.drag; };
}

async function open() {
  try { plate = app.plate = new Plate($('plate'), { calm: calm.matches }); } catch { plate = { say() {}, chord() {}, voice() {}, colour() {}, level: 0 }; } paint(true);
  ctx = app.ctx = new AudioContext({ sampleRate: 48000, latencyHint: 0.04 }); bank = app.bank = new Bank(48000); bank.speak = native?.speak; bank.lost = (e) => { console.error(e); say(null, 'The Mac couldn’t make that voice. Try another one', 'warn'); }; engine = app.engine = new Engine(ctx, bank); tape = app.tape = new Tape(48000); app.story = new Story(() => ctx.currentTime);
  player = app.playing = new Player(engine, () => { if (!app.tl) return; app.tl.at = 0; board.show(0); $('lanes').scrollTo({ left: 0 }); body(); say('That’s the end', 'Press play to hear it again'); });
  board = app.board = new Board({ move: (id, by) => hand(move(L(), id, by)), shift: (id, by, to) => { const was = L(), c = was.clips.find((x) => x.id === id), l = shift(was, id, by, to); hand(l); if (l !== was && !to.lane && l.lanes.length > was.lanes.length) say(null, `${nameOf(c.part)} is on its own row`); }, trim: (id, side, b) => hand(trim(L(), id, side, b)), drop: (id) => hand(drop(L(), id)), moveAll: (ids, by) => hand(moveAll(L(), ids, by)), dropAll: (ids) => hand(dropAll(L(), ids)), several: chosen, dropLane: (id, name) => { hand(dropLane(L(), id)); say(null, `${name} removed`); }, mute: (id, off) => hand(mute(L(), id, off)), level: (id, v) => hand(level(L(), id, v)), alone: flip, only: () => engine.only, seek, deep: deepen, chose: (id) => { const k = id && shape?.open && L().clips.find((x) => x.id === id); if (k && k.id !== shape.clip) deepen(k.lane, k.id); const c = vox?.open ? L().clips.find((x) => x.id === id) : null; if (c?.part.kind === 'vocal') vox.load({ ...c.part, id: c.lane }); } }, { alone: svg(ICON.alone), on: svg(ICON.on), off: svg(ICON.off), out: svg('<path d="m7 7 10 10m0-10L7 17"/>') }); board.waves = new Waves(bank, () => board.dirty()); app.pace = new Pace($('pace'), (v) => { remember(); to({ ...app.state, bpm: v, speed: 1, paced: true }, { start: engine.playing }); body(); say(null, `Now ${v} BPM`); }); app.pace2 = new Pace($('pace2'), (v) => { const was = L(); hand(pace(was, app.tl.at, v)); say(null, `${v} BPM${new Set(was.songs.map((s) => tempoAt(was, s.at))).size > 1 ? ' for the stretch under the play line' : ''}`); });
  vox = app.vox = new Vocals({ hush, close: () => voices(false), add: sungIn, hear: (o) => { hush(); hear(vox, (now) => { const r = voiced(now, o); return { ...r, more: [r.part] }; }); } });
  shape = app.shape = new Shape({ get: subject, set: (x, note) => reshape(x, note), live: slide, become, swap: (q) => { become(q); say(nameOf(q), 'The sound has changed'); }, back: restore, alone: single, only: () => engine.only.has(shape.id) && engine.only.size === 1, words: () => { const g = subject(); reword({ ...g.p, id: shape.id }); }, scope: () => { if (!shape.every) shape.clip ||= under()?.id; }, close: () => { const id = shape.id; deepen(null); document.querySelector(`[data-k='e${id}']`)?.focus({ preventScroll: true }); } });
  book = app.book = new Book({ hear, hush, add: (e, text) => { hush(); ctx.resume(); type(text); } }, { hear: svg('<path class="p1" d="M8 5.5v13l10-6.5z"/><path class="p2" d="M8.5 6v12M15.5 6v12"/>'), add: svg('<path d="M6 12h12M12 6v12"/>'), use: svg('<path d="m6 12.5 4 4 8-9"/>') }, SOUND_WORDS); await document.fonts.load('700 40px "Funnel Display"'); await engine.init();
  engine.master.port.onmessage = ({ data }) => { tape.add(data.pcm); plate.level = data.rms; }; app.plan = arrange(app.state);
  const first = ['felt', 'pad', 'hum', 'sub', 'strings', 'tine', 'cello', 'choir'], rest = ['bells', 'glass', 'organ', 'nylon', 'harp', 'flute', 'upright', 'synthbass']; const { PLAYED, AIRS } = await import('./audio/synth.js'); const t = performance.now(), jobs = [...first.map((n) => bank.load('inst', n)), ...PLAYED.map((d) => bank.load('drum', d)), ...rest.map((n) => bank.load('inst', n)), ...AIRS.map((a) => bank.load('air', a))]; Promise.all(jobs).then(() => { app.tuned = Math.round(performance.now() - t); });
  await Promise.all(jobs.slice(0, 4)); $('listen').disabled = false; $('listenText').textContent = IDLE; document.body.dataset.ready = 'yes'; body(); hands(); let seen = null; setInterval(() => { if (app.tl && player.on) board.show(app.tl.at = player.bar, true); if (app.tl) app.pace2.show(tempoAt(app.tl.line, app.tl.at)); else if (app.plan) app.pace.show(app.plan.bpm); const m = engine.playing ? engine.now() : null; if (m && m !== seen) { seen = m; plate.chord(m.notes); } if (!m && seen) { seen = null; plate.chord([50, 57, 64]); } }, 40); plate.chord([50, 57, 64]);
  // Press and hold the button, or click it once to start and again to stop.
  $('listen').onpointerdown = (e) => { if (e.button) return; if (app.latched) { app.skip = true; return release(); } app.skip = false; app.down = performance.now(); $('listen').setPointerCapture(e.pointerId); press(); }; $('listen').onpointerup = $('listen').onpointercancel = () => { if (app.skip || !app.held) return; if (performance.now() - app.down < 350) { app.latched = true; if (u) say(null, 'Listening. Press again when you’re done'); } else release(); }; $('listen').onclick = (e) => { if (e.detail) return; if (app.held) release(); else { app.latched = true; press(); } };
  addEventListener('blur', away); addEventListener('focus', back); document.addEventListener('visibilitychange', () => (document.hidden ? away() : back())); navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(app.moved); app.moved = setTimeout(() => { if (u || !mic?.open) return; mic.plain = false; mic.stop(); warm(); }, 700); }); back();
  $('send').onclick = exporting; $('find').onclick = () => native.send.show(app.sent); $('shutExport').onclick = () => $('export').close(); $('export').onclick = (e) => { if (e.target === $('export')) $('export').close(); }; $('export').onkeydown = (e) => e.stopPropagation(); for (const b of document.querySelectorAll('[data-send]')) b.onclick = () => ship(b.dataset.send); $('undo').onclick = undo; $('keep').onclick = keep; $('play').onclick = () => { ctx.resume(); if (engine.playing) stop(); else play(); }; $('shelf').onclick = () => drawer(); $('close').onclick = () => drawer(false); $('tab').disabled = false; $('tab').onclick = () => leaf(); $('shutBook').onclick = () => leaf(false); $('sing').disabled = false; $('sing').onclick = () => voices(); $('reword').onclick = () => { const c = L().clips.find((x) => x.id === board.pick); if (c) reword({ ...c.part, id: c.lane }); }; $('fresh').onclick = renew; $('fix').onclick = () => native.micSettings(); $('write').onclick = () => typing(); $('time').onclick = timeline; $('done').onclick = () => shut(); $('closer').onclick = () => board.scale(1.6); $('wider').onclick = () => board.scale(1 / 1.6);
  $('edit').onclick = () => { const c = L().clips.find((x) => x.id === board.pick); if (c && !board.whole.size) deepen(c.lane, c.id); else if (board.whole.size === 1) deepen([...board.whole][0]); }; $('split').onclick = () => hand(split(L(), board.pick, app.tl.at)); $('again').onclick = () => KEYS.d(); $('drop').onclick = () => hand(dropAll(L(), board.picks)); $('title').onchange = () => { const v = $('title').value.trim().slice(0, 60), t = app.tl; if (!t) return; t.line = v ? { ...t.line, title: v, named: true } : { ...t.line, title: titleOf(t.line), named: false }; $('title').value = t.line.title; if (app.live.mine) app.story.title = v || null; store(t.line); say(null, 'Name saved'); };
  setInterval(() => saveNow(), 15000); addEventListener('beforeunload', () => saveNow(true));
  document.querySelectorAll('[data-try]').forEach((b) => { b.onclick = () => { ctx.resume(); type(b.textContent); }; }); $('type').onsubmit = (e) => { e.preventDefault(); ctx.resume(); const t = $('typed').value; doneTyping(); type(t); $('listen').focus({ preventScroll: true }); }; $('typed').onblur = () => setTimeout(() => { if (document.activeElement !== $('typed')) doneTyping(); }, 80);
  addEventListener('keydown', (e) => { const field = e.target.matches('input:not([type=range]), textarea'); if (e.key === 'Enter' && e.target.id === 'title') return e.target.blur(); if (e.key === 'Escape') { if (e.target.id === 'title') { e.target.value = app.tl.line.title; e.target.blur(); } else if (e.target.id === 'look' && e.target.value) { e.target.value = ''; book.draw(); } else if (book.open && !(field && e.target.id !== 'look')) leaf(false); else if (vox.open && !(field && e.target.id !== 'lyric')) voices(false); else if (shape.open && !field) shape.does.close(); else if (field) doneTyping(); else if (!$('panel').hidden) drawer(false); else if (app.tl) board.choose(null); return; } if ((e.metaKey || e.ctrlKey) && e.key === 'z') { if (!field) { e.preventDefault(); undo(); } return; } if (app.tl && !field && !app.held && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && !e.repeat && KEYS[e.key]) { e.preventDefault(); KEYS[e.key](); return; } if (app.tl && !field && !e.defaultPrevented && (e.key === 'Backspace' || e.key === 'Delete') && board.picks.size) { e.preventDefault(); hand(dropAll(L(), board.picks)); return; } if ((e.metaKey || e.ctrlKey) && e.key === 'e') { e.preventDefault(); exporting(); return; } if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); keep(); return; } if (e.code === 'Space' && !(e.metaKey || e.ctrlKey) && !e.ctrlKey && !(field && e.target.value && !e.target.closest('.pace'))) { e.preventDefault(); if (e.repeat) return; if (field) doneTyping(); document.activeElement?.blur?.(); app.key = true; app.latched = false; press(); return; } if (field || (e.metaKey || e.ctrlKey) || e.ctrlKey || e.altKey || app.held) return; if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); if (vox.open) vox.write(e.key); else typing(e.key); } }); addEventListener('keyup', (e) => { if (e.code !== 'Space' || !app.key) return; e.preventDefault(); app.key = false; release(); });
  native?.ear.on((o) => { if (o.type === 'ready') { app.ear = o; app.uid = 0; said.forEach((x) => x !== u && x.ended()); said.clear(); if (u) { u.id = 0; u.words.clear(0); said.set(0, u); } native.ear.setup({ part: { rules: PART_RULES, asks: PART_ASKS }, feel: { rules: RULES, asks: ASKS } }); } else if (o.type === 'partial' || o.type === 'final') heard(o); else if (o.type === 'end') { clearTimeout(app.deaf); if (o.stuck) app.log.push({ stuck: o.stuck }); said.get(o.u)?.ended(); } else if (o.type === 'feel') waiting.get(o.id)?.(o.ok ? o.reading : null); else if (o.type === 'gone') { app.ear = null; if (u) say(null, 'Lost the thread of your words for a second. Humming still works', 'warn'); } }); native?.ear.start(HINTS); app.ok = true;
}
Object.assign(app, { mic: () => mic, type, press, release, idle: () => line, undo, keep, stop, play, renew, heard }); open().catch((e) => { console.error(e); say('Something went wrong starting the sound', `Reload the page. (${e.message})`, 'warn'); });

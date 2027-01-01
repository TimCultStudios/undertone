// What the Mac app does for the page, done by a browser instead: hearing words, keeping sessions, saving files. Nothing is sent anywhere by this page.
// Turning speech into words is the browser's own feature, and some browsers (Chrome is one) do that on their maker's servers.
(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, touch = matchMedia('(hover: none) and (pointer: coarse)').matches, later = (ms) => new Promise((r) => setTimeout(r, ms));
  let tell = () => {}, uid = 0, turn = null, before = Promise.resolve(), lang = 'en-AU', bad = 0, used = false, room = null;
  const droid = /android/i.test(navigator.userAgent), MIC = 'undertone-mic';

  // Her voice goes to the recogniser from the same place as everything else, starting just before the press, so the first word is not lost to a slow start.
  // A browser that will not take it from here listens to the microphone itself.
  class Feed {
    constructor() { room ||= new AudioContext({ sampleRate: 16000 }); room.resume(); this.to = new MediaStreamAudioDestinationNode(room, { channelCount: 1 }); this.track = this.to.stream.getAudioTracks()[0]; this.held = []; this.t = 0; this.still = new ConstantSourceNode(room, { offset: 0 }); this.still.connect(this.to); this.still.start(); }
    add(a) { if (!this.on) { this.held.push(a); return; } const b = new AudioBuffer({ length: a.length, sampleRate: 16000 }), d = b.getChannelData(0); for (let i = 0; i < a.length; i++) d[i] = a[i] / 32768; const s = new AudioBufferSourceNode(room, { buffer: b }); s.connect(this.to); this.t = Math.max(this.t, room.currentTime + 0.03); s.start(this.t); this.t += b.duration; }
    go() { if (this.on) return; this.on = true; this.held.splice(0).forEach((a) => this.add(a)); }
    left() { return this.on ? Math.max(0, this.t - room.currentTime) * 1000 : 0; }
  }
  class Turn {
    constructor(u, feed) { this.got = []; this.u = u; this.feed = feed; this.over = new Promise((r) => { this.ended = r; }); const was = before; before = this.over; was.then(() => (this.done ? 0 : this.start())); }
    start() {
      const r = this.rec = new SR(); this.part = ''; r.lang = lang; r.continuous = !droid; r.interimResults = true; r.maxAlternatives = 5; if (touch) face('One moment', true);
      r.onstart = () => { this.feed?.go(); if (touch) { face('Listening'); navigator.vibrate?.(12); } };
      r.onresult = (e) => { bad = 0; let now = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i], all = [...x].map((a) => a.transcript); if (x.isFinal) this.keep(all); else now += all[0]; } this.part = now; const text = [...this.got.map((g) => g[0]), now].join(' ').trim(); if (text && !this.done) tell({ type: 'partial', u: this.u, lane: 'web', text }); };
      r.onerror = ({ error }) => { if (error === 'language-not-supported' && lang !== 'en-US') lang = 'en-US'; else if (['not-allowed', 'service-not-allowed', 'language-not-supported'].includes(error)) { this.no = true; window.undertone.blocked = error === 'not-allowed'; try { localStorage.removeItem(MIC); } catch { /* fine */ } } else if (error === 'network' && ++bad > 1) this.no = true; };
      // Some browsers stop at a pause, and some stop without ever settling the last words. Nothing heard is dropped either way.
      r.onend = () => { if (this.part.trim()) this.keep([this.part]); this.part = ''; if (this.no) { this.finish(true); off(); } else if (this.closing || this.done) this.finish(); else setTimeout(() => (this.closing ? this.finish() : this.start()), 120); };
      try { if (this.feed) { r.start(this.feed.track); setTimeout(() => this.feed.go(), 1500); } else r.start(); } catch (e) { console.error(e); this.finish(); }
    }
    // Android hands over the whole sentence again each time it grows, so the longer one takes the place of the shorter.
    keep(all) { const flat = (t) => t.toLowerCase().trim(), last = this.got.at(-1); if (last && flat(all[0]).startsWith(flat(last[0]))) this.got.pop(); else if (last && flat(last[0]).startsWith(flat(all[0])) && droid) return; this.got.push(all); }
    async close() { this.closing = true; setTimeout(() => this.finish(), 6000); for (let i = 0; i < 40 && this.feed && !this.feed.on && !this.done; i++) await later(50); await later((this.feed?.left() || 0) + 350); try { this.rec?.stop(); } catch { /* it had already stopped */ } if (!this.rec) this.finish(); }
    finish(quiet) { if (this.done) return; this.done = true; if (this.part?.trim()) this.keep([this.part]); try { this.rec?.abort(); } catch { /* gone */ } this.feed?.track.stop(); this.feed?.still.stop(); if (turn === this) turn = null; this.ended(); for (const [text, ...alts] of this.got) tell({ type: 'final', u: this.u, lane: 'web', text: text.trim(), alts }); sound('playback'); if (!quiet) tell({ type: 'end', u: this.u }); }
  }
  // A phone plays through the silent switch, and gives the speaker back once it has stopped listening.
  const sound = (type) => { if (!touch) return; try { navigator.audioSession.type = type; } catch { /* not this browser */ } const c = window.app?.ctx; if (c && type === 'playback') for (const ms of [0, 300, 900]) setTimeout(() => c.state !== 'running' && c.resume().catch(() => {}), ms); };
  const face = (text, always) => { const e = document.getElementById('listenText'); if (always || document.body.dataset.listening === 'yes') e.textContent = text; };
  const off = () => { uid = 0; turn = null; tell({ type: 'ready', speech: false, llm: false }); };
  const ear = {
    on: (f) => { tell = f; }, start: () => setTimeout(() => { uid = 0; turn?.finish(true); turn = null; tell({ type: 'ready', speech: !!SR, llm: false }); }), setup() {}, ask: (o) => tell({ type: 'feel', id: o.id, ok: false }),
    audio: (a) => { if (!SR) return; turn ||= new Turn(uid, a && new Feed()); if (a) turn.feed?.add(a.slice()); },
    end: (u) => { uid = u + 1; const t = turn; turn = null; if (t) t.close(); else setTimeout(() => tell({ type: 'end', u })); },
  };
  // A phone lets one thing use the microphone at a time. Words matter most, so there is no humming there.
  class Hear {
    constructor(ctx) { this.ctx = ctx; this.open = false; } // The first press only asks to listen: the browser's question lands on top of the button, so nothing said then would be heard.
    async start() {
      let asked = false; try { asked = !!localStorage.getItem(MIC); } catch { /* fine */ } if (SR && !asked) { sound('play-and-record'); const no = await new Promise((yes) => { const r = new SR(); let err = null; r.lang = lang; r.onstart = () => setTimeout(() => r.abort(), 50); r.onerror = (e) => { err = e.error; }; r.onend = () => yes(err); try { r.start(); } catch { yes(null); } }); sound('playback'); if (no === 'not-allowed' || no === 'service-not-allowed') throw Object.assign(new Error(no), { name: 'NotAllowedError' }); try { localStorage.setItem(MIC, '1'); } catch { /* fine */ } }
      window.undertone.blocked = false; this.open = true;
    } stop() { this.open = false; }
    talk() { sound('play-and-record'); const t = this.ctx.currentTime; ear.audio(null); return this.u = { t0: t, from: t, frames: [], first: null, last: 0, n: 0, top: 0 }; }
    done() { const u = this.u; this.u = null; if (u) Object.assign(u, { long: this.ctx.currentTime - u.from, n: 99, top: 1 }); return u; }
  }

  // Sessions stay in this browser. If it will not keep anything, they last as long as the page does.
  const mem = new Map(), db = new Promise((yes) => { try { const q = indexedDB.open('undertone', 1); q.onupgradeneeded = () => { q.result.createObjectStore('sessions'); q.result.createObjectStore('takes'); }; q.onsuccess = () => yes(q.result); q.onerror = q.onblocked = () => yes(null); } catch { yes(null); } });
  const ask = async (store, how, ...a) => { const d = await db; if (!d) return null; return new Promise((yes, no) => { const q = d.transaction(store, how === 'get' || how.startsWith('getAll') ? 'readonly' : 'readwrite').objectStore(store)[how](...a); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); }); };
  const LAST = 'undertone-last', caught = async () => { try { const x = JSON.parse(localStorage.getItem(LAST)); if (x) { localStorage.removeItem(LAST); await write(x.id, x.text); } } catch { /* nothing waiting */ } };
  const write = async (id, text) => { mem.set(id, text); await ask('sessions', 'put', text, id); return true; }, waiting = caught();
  const sessions = {
    save: write, last: (id, text) => { write(id, text).catch(() => {}); try { localStorage.setItem(LAST, JSON.stringify({ id, text })); } catch { /* too big, or not allowed */ } return true; },
    take: async (id, name, bytes) => { const k = `${id}.${name}`; mem.set(`take ${k}`, bytes.slice()); await ask('takes', 'put', bytes.slice(), k); return true; },
    list: async () => { await waiting; const all = (await ask('sessions', 'getAll')) || [...mem].filter(([k]) => !k.startsWith('take ')).map(([, v]) => v); return all.flatMap((t) => { try { const s = JSON.parse(t); return [{ id: s.id, title: s.title, made: s.made, secs: s.secs, sounds: s.lanes.length }]; } catch { return []; } }).sort((a, b) => String(b.made).localeCompare(String(a.made))); },
    open: async (id) => { await waiting; const text = (await ask('sessions', 'get', id)) ?? mem.get(id), takes = {}; for (const m of JSON.parse(text).melodies || []) if (m.take) { const k = `${id}.${m.take.name}`, b = (await ask('takes', 'get', k)) || mem.get(`take ${k}`); if (b) takes[m.take.name] = b; } return { text, takes }; },
    bin: async (id) => { const d = await db; mem.delete(id); for (const k of (await ask('takes', 'getAllKeys')) || []) if (k.startsWith(`${id}.`)) await ask('takes', 'delete', k); if (d) await ask('sessions', 'delete', id); return true; },
  };

  // On a Claude page files are saved through Claude, which asks first. Anywhere else it is an ordinary download.
  const hosted = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null, tidy = (s) => `${String(s).replace(/[/:\\\0]/g, '-').replace(/^\.+/, '').trim().slice(0, 80) || 'Untitled'}.wav`, tapes = new Map();
  hosted?.then((d) => { if (!d) document.documentElement.dataset.nosave = 'yes'; });
  async function file(name, bytes) {
    const data = new Blob([bytes], { type: 'audio/wav' }); if (hosted) { const d = await hosted; if (!d) throw new Error('Files can’t be saved from here'); await d.save({ filename: tidy(name), data }); return true; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = tidy(name); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  }
  window.undertone = {
    web: true, touch, Hear, ear, sessions, note() {}, micSettings() {}, speak: null,
    micAllowed: async () => { used = true; return true; }, micReady: async () => used && !touch,
    keep: async (title, wav) => { const id = `t${tapes.size}`; tapes.set(id, { title, wav }); return { path: id }; }, show: (id) => { const t = tapes.get(id); file(t.title, t.wav).catch((e) => console.error(e)); },
    send: { where: async (_, name) => ({ id: name, name }), put: (name, _, wav) => file(name, wav), show() {} },
    words: (t) => { // Claude's own apps never give a page the microphone, so the way out is the page's own address.
      if (t && window.claude) t = t.replace('Allow the microphone for this page, next to its address', 'Claude keeps the microphone from this page. Open timcultstudios.github.io/undertone in Chrome or Safari');
      return touch && t ? t.replace(/^Hold space to talk$/, 'Hold to talk').replace(/\b(H|h)old space\b/g, '$1old the button').replace(/^Drag a block to move it.*$/, 'Tap a block to pick it, then drag it, or drag its ends. Swipe to look around').replace('Hum a line, or describe', 'Describe').replace('Humming and typing still work', 'Typing still works').replace(/press space/gi, 'press the button').replace(/holding space/g, 'holding the button') : t; },
  };
  if (touch) { document.documentElement.dataset.touch = 'yes'; sound('playback'); }
  addEventListener('DOMContentLoaded', () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.data = window.undertone.words(w.currentNode.data); });
  // A phone only lets sound start as a finger lifts.
  for (const k of ['touchend', 'click', 'keydown']) addEventListener(k, () => { const c = window.app?.ctx; if (c && c.state !== 'running') c.resume(); }, true);
  // The page makes room for whatever the words and buttons need, and for the keyboard.
  addEventListener('DOMContentLoaded', () => { const m = document.querySelector('main'), root = document.documentElement.style, v = window.visualViewport, fit = () => { root.setProperty('--foot', `${m.offsetHeight}px`); root.setProperty('--keys', `${touch && v ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0}px`); }; new ResizeObserver(fit).observe(m); v?.addEventListener('resize', fit); v?.addEventListener('scroll', fit); fit(); });
  addEventListener('contextmenu', (e) => { if (touch) e.preventDefault(); });
})();

// What the Mac app does for the page, done by a browser instead: hearing words, keeping sessions, saving files. Nothing is sent anywhere by this page.
// Turning speech into words is the browser's own feature, and some browsers (Chrome is one) do that on their maker's servers.
(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, touch = matchMedia('(hover: none) and (pointer: coarse)').matches, later = (ms) => new Promise((r) => setTimeout(r, ms));
  let tell = () => {}, uid = 0, turn = null, live = null, hear = null, why = '', silent = 0, keys = false, before = Promise.resolve(), lang = 'en-AU', bad = 0, used = false, room = null;
  const droid = /android/i.test(navigator.userAgent), apple = touch && !droid, MIC = 'undertone-mic-2';

  // Her voice goes to the recogniser from the same place as everything else, starting just before the press, so the first word is not lost to a slow start.
  // A browser that will not take it from here listens to the microphone itself.
  class Feed {
    constructor() { room ||= new AudioContext({ sampleRate: 16000 }); room.resume(); this.to = new MediaStreamAudioDestinationNode(room, { channelCount: 1 }); this.track = this.to.stream.getAudioTracks()[0]; this.held = []; this.t = 0; this.still = new ConstantSourceNode(room, { offset: 0 }); this.still.connect(this.to); this.still.start(); }
    add(a) { if (!this.on) { this.held.push(a); return; } const b = new AudioBuffer({ length: a.length, sampleRate: 16000 }), d = b.getChannelData(0); for (let i = 0; i < a.length; i++) d[i] = a[i] / 32768; const s = new AudioBufferSourceNode(room, { buffer: b }); s.connect(this.to); this.t = Math.max(this.t, room.currentTime + 0.03); s.start(this.t); this.t += b.duration; }
    go() { if (this.on) return; this.on = true; this.held.splice(0).forEach((a) => this.add(a)); }
    left() { return this.on ? Math.max(0, this.t - room.currentTime) * 1000 : 0; }
  }
  class Turn {
    constructor(u, feed) { this.got = []; this.u = u; this.feed = feed; this.over = new Promise((r) => { this.ended = r; }); const was = before, free = !live; live = this; before = this.over; if (free) this.start(); else was.then(() => (this.done ? 0 : this.start())); }
    start() {
      const r = this.rec = new SR(); this.part = ''; r.lang = lang; r.continuous = !droid; r.interimResults = true; r.maxAlternatives = 5; if (touch) face('One moment', true);
      r.onspeechstart = () => { this.sound = true; silent = 0; }; r.onstart = () => { this.going = true; this.at ||= performance.now(); this.feed?.go(); if (touch) { try { localStorage.setItem(MIC, '1'); } catch { /* fine */ } face('Listening'); navigator.vibrate?.(12); } };
      r.onresult = (e) => { bad = 0; let now = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i], all = [...x].map((a) => a.transcript); if (x.isFinal) this.keep(all); else now += all[0]; } this.part = now; const text = [...this.got.map((g) => g[0]), now].join(' ').trim(); if (text && !this.done) tell({ type: 'partial', u: this.u, lane: 'web', text }); };
      r.onerror = ({ error }) => { why = error; this.err = true; if (error === 'language-not-supported' && lang !== 'en-US') lang = 'en-US'; else if (['not-allowed', 'service-not-allowed', 'language-not-supported'].includes(error)) { this.no = true; this.why = error; window.undertone.blocked = touch || error === 'not-allowed'; if (touch) refused(error); } else if (error === 'network' && ++bad > 1) this.no = true; };
      // Some browsers stop at a pause, and some stop without ever settling the last words. Nothing heard is dropped either way.
      r.onend = () => { this.going = false; if (this.part.trim()) this.keep([this.part]); this.part = ''; if (this.no && touch && this.why) this.finish(); else if (this.no) { this.finish(true); off(); } else if (this.closing || this.done || apple) { this.finish(); if (apple && document.body.dataset.listening === 'yes') button().click(); } else setTimeout(() => (this.closing ? this.finish() : this.start()), 120); };
      try { if (this.feed) { r.start(this.feed.track); setTimeout(() => this.feed.go(), 1500); } else r.start(); } catch (e) { console.error(e); this.finish(); }
    }
    // Android hands over the whole sentence again each time it grows, so the longer one takes the place of the shorter.
    keep(all) { const flat = (t) => t.toLowerCase().trim(), last = this.got.at(-1); if (last && flat(all[0]).startsWith(flat(last[0]))) this.got.pop(); else if (last && flat(last[0]).startsWith(flat(all[0])) && droid) return; this.got.push(all); }
    async close() { this.closing = true; setTimeout(() => this.finish(), 6000); for (let i = 0; i < 40 && this.feed && !this.feed.on && !this.done; i++) await later(50); await later((this.feed?.left() || 0) + 350); try { this.rec?.stop(); } catch { /* it had already stopped */ } if (!this.rec) this.finish(); }
    finish(quiet) { if (this.done) return; this.done = true; if (this.part?.trim()) this.keep([this.part]); if (this.going) try { this.rec.abort(); } catch { /* gone */ } this.feed?.track.stop(); this.feed?.still.stop(); if (turn === this) turn = null; if (live === this) live = null; this.ended(); for (const [text, ...alts] of this.got) tell({ type: 'final', u: this.u, lane: 'web', text: text.trim(), alts }); sound('playback'); if (!quiet) tell({ type: 'end', u: this.u }); if (apple && !quiet && !this.no && !this.sound && !this.got.length && (this.err || (this.at && performance.now() - this.at > 1800))) { why = this.err ? why : 'no speech'; if (++silent > 1) keys = true; panel(keys ? 'keys' : 'deaf'); } }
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
  // Only one thing ever asks for the microphone: the listener itself, from a tap. Asked while a button is held, the question takes the finger away, the
  // listening is called off, and the next press asks all over again. So on a phone it is tap to start and tap to finish.
  const button = () => document.getElementById('listen'), chrome = /CriOS/.test(navigator.userAgent), app = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|Snapchat|LinkedInApp|WhatsApp|; wv\)/.test(navigator.userAgent);
  const fix = droid ? 'Tap the icon to the left of the page’s address, then Permissions, and allow the microphone.' : chrome ? 'Open the iPhone’s Settings, then Apps, then Chrome. Turn on Microphone and Speech Recognition.' : 'Tap the button to the left of the page’s address, then Website Settings, and set Microphone to Allow.';
  const PANELS = {
    ask: ['Turn on the microphone', 'Tap below and choose Allow when your phone asks. Then say a sound you want to hear, like “a slow cello”, and tap the button when you’re done.', 'Turn it on'],
    off: ['The microphone is blocked', `${fix} Then try again.`, 'Try again'],
    away: ['Open this in your browser', `This app won’t lend the page a microphone. Open timcultstudios.github.io/undertone in ${droid ? 'Chrome' : 'Safari'}.`, null],
    deaf: ['I couldn’t hear that', 'Your phone didn’t pass on your voice. Tap below, then the small microphone on your keyboard, and say the sound there.', 'Use the keyboard'],
    keys: ['Talk through your keyboard', 'Your phone won’t let this page listen, so I’ve stopped asking. Tap below, then the small microphone on your keyboard, and say the sound there.', 'Use the keyboard'],
  };
  let box = null, at = null;
  function panel(name) {
    if (!box) {
      box = document.createElement('dialog'); box.id = 'allow'; box.setAttribute('aria-labelledby', 'allowName'); box.innerHTML = '<h2 id="allowName"></h2><p></p><button class="main"></button><button class="text">Type instead</button><small></small>'; document.body.append(box);
      box.querySelector('.main').onclick = () => tap(); box.querySelector('.text').onclick = type; let down = false; box.onpointerdown = (e) => { down = e.target === box; }; box.onclick = (e) => { const r = box.getBoundingClientRect(), out = e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right; if (e.target === box && down && out) box.close(); down = false; }; // Lifting the finger that opened this must not close it.
      box.onkeydown = (e) => e.stopPropagation();
    }
    at = name; const [head, text, go] = PANELS[name], main = box.querySelector('.main'); box.querySelector('h2').textContent = head; box.querySelector('p').textContent = text; main.textContent = go || ''; main.hidden = !go; main.disabled = false; box.querySelector('.text').hidden = name === 'deaf' || name === 'keys'; box.querySelector('small').textContent = name === 'ask' ? '' : why; if (!box.open) box.showModal();
  }
  // Typing opens from the same tap, so the keyboard comes up with it.
  function type() { box.close(); if (document.getElementById('type').hidden) document.getElementById('write').click(); document.getElementById('typed').focus(); }
  function tap() { if (at === 'deaf' || at === 'keys') return type(); hear.ready = true; window.undertone.blocked = false; box.close(); button().click(); }
  // Refused twice, and it stops asking: from then on the button opens the keyboard, which has a microphone of its own.
  let no = 0;
  function refused(error) { try { localStorage.removeItem(MIC); } catch { /* fine */ } if (hear) hear.ready = hear.open = false; if (document.body.dataset.listening === 'yes') button().click(); if (++no > 1 || error !== 'not-allowed') keys = true; panel(window.claude || app ? 'away' : keys ? 'keys' : 'off'); }
  if (touch) addEventListener('DOMContentLoaded', () => { const b = button(); for (const k of ['pointerdown', 'pointerup', 'pointercancel']) b.addEventListener(k, (e) => e.stopImmediatePropagation(), true); b.addEventListener('click', (e) => { if (!e.detail && !e.isTrusted) return; e.stopImmediatePropagation(); if (keys && document.body.dataset.listening !== 'yes') { panel('keys'); return type(); } b.click(); }, true); });
  // A phone lets one thing use the microphone at a time. Words matter most, so there is no humming there.
  class Hear {
    constructor(ctx) { this.ctx = ctx; this.open = false; hear = Object.assign(this, { ready: hear?.ready }); }
    async start() {
      if (!this.ready) { // Said yes before, and the browser still remembers: straight to listening.
        let before = false; try { before = !!localStorage.getItem(MIC) && (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { /* it will not say, so ask */ }
        if (!before) { panel(!SR || app ? 'away' : 'ask'); throw Object.assign(new Error('ask'), { name: 'NotAllowedError' }); } this.ready = true;
      }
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
      if (touch && t) t = t.replace('I can’t hear you yet', 'The microphone is off').replace(/Allow the microphone for this page, next to its address, or type.*$/, 'Tap the button to turn it on, or type what you want to hear'); if (touch && t) t = t.replace(/Keep holding space while you talk, then let go/, 'Tap the button, say it, then tap again').replace(/,? (?:and )?let go when you’re done/, ', and tap again when you’re done').replace(/^Let go when you’re done$/, 'Tap the button when you’re done').replace('Let go when', 'Tap the button when').replace(/Hold space to talk/, 'Tap to talk').replace(/\b(H|h)old space\b/g, (_, h) => (h === 'H' ? 'Tap the button' : 'tap the button')); return touch && t ? t.replace(/^Hold space to talk$/, 'Hold to talk').replace(/\b(H|h)old space\b/g, '$1old the button').replace(/^Drag a block to move it.*$/, 'Tap a block to pick it, then drag it, or drag its ends. Swipe to look around').replace('Hum a line, or describe', 'Describe').replace('Humming and typing still work', 'Typing still works').replace(/press space/gi, 'press the button').replace(/holding space/g, 'holding the button') : t; },
  };
  if (touch) { document.documentElement.dataset.touch = 'yes'; sound('playback'); }
  addEventListener('DOMContentLoaded', () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.data = window.undertone.words(w.currentNode.data); });
  // A phone only lets sound start as a finger lifts.
  for (const k of ['touchend', 'click', 'keydown']) addEventListener(k, () => { const c = window.app?.ctx; if (c && c.state !== 'running') c.resume(); }, true);
  // The page makes room for whatever the words and buttons need, and for the keyboard.
  addEventListener('DOMContentLoaded', () => { const m = document.querySelector('main'), root = document.documentElement.style, v = window.visualViewport, fit = () => { root.setProperty('--foot', `${m.offsetHeight}px`); root.setProperty('--keys', `${touch && v ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0}px`); }; new ResizeObserver(fit).observe(m); v?.addEventListener('resize', fit); v?.addEventListener('scroll', fit); fit(); });
  addEventListener('contextmenu', (e) => { if (touch) e.preventDefault(); });
})();

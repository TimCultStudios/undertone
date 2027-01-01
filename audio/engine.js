// Plays whatever parts it is handed, a bar at a time, and can change its mind on the very next beat. No parts, no sound.
import { chordAt, composeBar, drumsOf, voicings } from '../music/compose.js';
import { enters, scoreOf } from '../music/vocal.js';
import { carried, counted, keyOf, letGo, on, placed, redone } from '../music/joins.js';
import { drumGain, drumRate, nearest, noteShape, voiceFrom, voiceLen } from './envelope.js';
import { tonal } from '../music/arrange.js';
import { instrument } from './synth.js';
import { clamp, lerp, mod } from '../music/theory.js';

const GAIN = { keys: 0.62, bed: 0.3, lead: 0.56, spark: 0.3, bass: 0.62, beat: 0.62, air: 0.5, voice: 0.4 };
// Flat in the middle and rounded at the ends, so a quiet sound stays clean and a pushed one breaks up gently.
const BITE = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh((i / 2048 - 1) * 8));
const PAN = { keys: -0.1, bed: 0, lead: 0.06, spark: 0.3, bass: 0, beat: 0, air: 0, voice: 0 };
export const DRUM = { softkick: [1, 0], kick: [1, 0], heart: [1, 0], brush: [0.62, 0.1], snare: [0.62, 0.06], rim: [0.5, -0.22], clap: [0.52, 0.04], hat: [0.42, 0.28], openhat: [0.4, 0.3], ride: [0.55, 0.34], shaker: [0.42, -0.34], tamb: [0.42, -0.3], hand: [0.7, 0.2], handlow: [0.85, -0.12], slap: [0.6, 0.14], swell: [0.6, 0],
  kick909: [1.15, 0], kick808: [1.1, 0], hardkick: [1.05, 0], thud: [1, 0], snare808: [0.62, 0.05], snare909: [0.64, 0.04], trapsnare: [0.62, 0.03], clap909: [0.62, 0], snap: [0.6, 0.08], hat909: [0.42, 0.2], openhat909: [0.42, 0.22], hat808: [0.42, 0.18], crash: [0.6, -0.1], cowbell: [0.42, -0.24], conga: [0.62, 0.26], congalow: [0.7, -0.2], tumba: [0.85, 0.08], surdo: [0.95, 0], tamborim: [0.5, -0.3], agogo: [0.4, 0.34], agogolow: [0.42, 0.3], tomhigh: [0.72, 0.22], tomlow: [0.8, -0.22], blip: [0.4, 0.3], zap: [0.45, -0.3], shout: [0.55, 0.1], cuica: [0.45, -0.28], logdrum: [1, 0], scratch: [0.45, 0.2], impact: [0.9, 0], riser: [0.6, 0], downer: [0.6, 0] };
const KICK = /kick|^thud$|^surdo$/;
const WET = { keys: 0.5, bed: 0.55, lead: 0.7, spark: 0.9, bass: 0.05, beat: 0.18, air: 0.1, voice: 0.5 }, ECHO = { keys: 0.3, lead: 0.6, spark: 0.8, beat: 0.08, voice: 0.3 };
const steady = (p) => p.kind === 'beat' || p.kind === 'vocal' || (p.kind === 'inst' && instrument(p.inst).kind === 'struck') || p.play === 'pulse' || p.play === 'tremble';

// How far the mix steps back for the parts in it. The low ones take up the most space.
const HEFT = { bass: 1, beat: 0.8, bed: 0.35, lead: 0.5, keys: 0.5, spark: 0.2, air: 0.2, voice: 0.6 };
export const room = (live) => { const full = live.reduce((a, p) => a + (HEFT[p.role] ?? 0.5) * Math.min(4, p.on * p.on), 0); return clamp((0.5 / Math.max(0.5, full)) ** 0.5, 0.2, 1); };

export class Engine {
  constructor(ctx, bank, { offline = false, auto = true } = {}) { this.auto = auto; this.ctx = ctx; this.bank = bank; this.offline = offline; this.voices = new Set(); this.queue = []; this.plan = null; this.playing = false; this.marks = []; this.robin = 0; this.ch = new Map(); this.air = new Map(); this.mel = new Map(); this.tones = []; this.only = new Set(); }
  // Some sounds on their own. Only the faders move: every part goes on playing in its place, so the rest come back exactly where they would have been.
  lit(p) { if (this.stem) return this.stem === (p.id ?? p); return !this.only.size || this.only.has(p.id ?? p); }
  alone(ids) { this.only = new Set(ids); if (this.playing) this.mixTo(this.plan); }
  async init() {
    const c = this.ctx, at = (p) => new URL(p, import.meta.url).href;
    // A sound on its own has nothing to level or glue, so it goes without the shared worker that every recording waits its turn for.
    if (!this.stem) await Promise.all([c.audioWorklet.addModule(at('./master-worklet.js')), c.audioWorklet.addModule(at('./strings-worklet.js'))]);
    const [room, hall] = await Promise.all([this.bank.impulse(1.1, 0.62, 0.008, 11), this.bank.impulse(6.2, 0.5, 0.026, 23)]);
    const G = (v = 1) => new GainNode(c, { gain: v }), F = (type, frequency, o) => new BiquadFilterNode(c, { type, frequency, ...o });
    this.mix = G(); this.pump = G(); this.pump.connect(this.mix); this.low = F('lowshelf', 190); this.high = F('highshelf', 3600); this.mud = F('peaking', 290, { Q: 0.8, gain: -2.2 });
    this.glue = new DynamicsCompressorNode(c, { threshold: -20, ratio: 1.9, attack: 0.03, release: 0.28, knee: 14 });
    this.pre = G(1); this.shape = new WaveShaperNode(c, { curve: Float32Array.from({ length: 2049 }, (_, i) => { const x = (i - 1024) / 1024 * 3; return Math.tanh(x + 0.06 * x * x) - 0; }), oversample: '2x' }); this.post = G(1);
    this.duck = G(1); this.fade = G(0); this.master = this.stem ? Object.assign(new DelayNode(c, { delayTime: Math.round(c.sampleRate * 0.004) / c.sampleRate }), { port: { postMessage() {} } }) : new AudioWorkletNode(c, 'master', { numberOfInputs: 2, outputChannelCount: [2], processorOptions: { tape: !this.offline, auto: this.auto } });
    this.mix.connect(this.low).connect(this.mud).connect(this.high).connect(this.glue).connect(this.pre).connect(this.shape).connect(this.post).connect(this.duck).connect(this.fade).connect(this.master).connect(c.destination);
    const verb = (buffer) => { const i = G(), v = new ConvolverNode(c, { buffer, disableNormalization: true }), cut = F('highpass', 180), o = G(); i.connect(cut).connect(v).connect(o).connect(this.pump); return { i, o }; };
    this.room = verb(room); this.hall = verb(hall);
    this.echoIn = G(); this.echo = new DelayNode(c, { maxDelayTime: 2.5, delayTime: 0.4 }); this.echoBack = G(0.34); this.echoTone = F('lowpass', 2300); this.echoHigh = F('highpass', 260);
    this.echoIn.connect(this.echo).connect(this.echoTone).connect(this.echoHigh).connect(this.echoBack).connect(this.echo); this.echoOut = G(); this.echoHigh.connect(this.echoOut).connect(this.pump); this.echoOut.connect(new GainNode(c, { gain: 0.4 })).connect(this.hall.i);
    if (this.stem) return;
    this.strings = new AudioWorkletNode(c, 'strings', { numberOfInputs: 0, outputChannelCount: [2] }); this.ring = G(0.018); this.ringHall = new ConvolverNode(c, { buffer: hall, disableNormalization: true }); this.strings.connect(this.ring).connect(this.master, 0, 1); this.ring.connect(new GainNode(c, { gain: 0.3 })).connect(this.ringHall).connect(this.master, 0, 1);
  }
  // Each part gets its own place in the room, made when it arrives and cleared when it has gone.
  strip(p) {
    let k = this.ch.get(p.id); if (k?.role === p.role) return k; if (k) this.drop(k);
    const c = this.ctx, G = (v = 1) => new GainNode(c, { gain: v }), F = (type, frequency, o) => new BiquadFilterNode(c, { type, frequency, ...o }), side = p.nth ? (p.nth % 2 ? 0.34 : -0.34) : 0;
    const pan = clamp(PAN[p.role] + (['bass', 'air'].includes(p.role) ? 0 : side), -0.7, 0.7);
    k = { role: p.role, side: pan, i: G(), hp: F('highpass', 30, { Q: 0.5 }), tone: F('lowpass', 16000, { Q: 0.3 }), pan: new StereoPannerNode(c, { pan }), o: G(0), dry: G(), sr: G(), sh: G(), se: G(0), fresh: true };
    k.i.connect(k.hp).connect(k.tone).connect(k.pan).connect(k.o); k.o.connect(k.dry).connect(p.role === 'beat' ? this.mix : this.pump); k.o.connect(k.sr).connect(this.room.i); k.o.connect(k.sh).connect(this.hall.i); k.o.connect(k.se).connect(this.echoIn); this.ch.set(p.id, k); return k;
  }
  // A spinning speaker: the sound swings nearer and further, side to side. Built only for a part that asks for it.
  spin(k, yes) {
    if (!yes && !k.spin) return; const c = this.ctx, t = c.currentTime, G = (gain) => new GainNode(c, { gain });
    if (!k.spin) {
      const lfo = new OscillatorNode(c, { frequency: 6.3 }), slow = new OscillatorNode(c, { frequency: 5.7 }), d = new DelayNode(c, { delayTime: 0.002, maxDelayTime: 0.02 }), trem = G(0.86), pan = new StereoPannerNode(c), wet = G(0), dry = G(1), a = G(0.00055), b = G(0.24), e = G(0.55);
      lfo.connect(a).connect(d.delayTime); lfo.connect(b).connect(trem.gain); slow.connect(e).connect(pan.pan); k.tone.disconnect(); k.tone.connect(dry).connect(k.pan); k.tone.connect(d).connect(trem).connect(pan).connect(wet).connect(k.pan); lfo.start(); slow.start(); k.spin = { wet, dry, lfo, slow };
    }
    k.spin.wet.gain.setTargetAtTime(yes ? 1.05 : 0, t, 0.12); k.spin.dry.gain.setTargetAtTime(yes ? 0.12 : 1, t, 0.12);
  }
  // Rough: the sound is pushed until it breaks up, and turned down by as much as that made it louder. Built only for a part that asks for it.
  rough(k, x, t, now, mid) {
    if (!x && !k.rough) return; const c = this.ctx, G = (gain) => new GainNode(c, { gain }), push = 0.125 * 140 ** x, back = mid / Math.tanh(8 * push * mid) * (1 - x * 0.35);
    if (!k.rough) { const pre = G(push), bite = new WaveShaperNode(c, { curve: BITE }), post = G(back), wet = G(0), dry = G(1); k.i.disconnect(); k.i.connect(dry).connect(k.hp); k.i.connect(pre).connect(bite).connect(post).connect(wet).connect(k.hp); k.rough = { pre, post, wet, dry }; }
    const set = (q, v, s) => { q.cancelScheduledValues(t); if (now) q.setValueAtTime(v, t); else q.setTargetAtTime(v, t, s); };
    if (x) { set(k.rough.pre.gain, push, 0.05); set(k.rough.post.gain, back, 0.05); } set(k.rough.wet.gain, x ? 1 : 0, 0.04); set(k.rough.dry.gain, x ? 0 : 1, 0.04);
  }
  drop(k, t = this.ctx.currentTime) { if (k.spin && !this.offline) setTimeout(() => { k.spin.lfo.stop(); k.spin.slow.stop(); }, 2500); k.o.gain.setTargetAtTime(0, t, 0.2); if (!this.offline) setTimeout(() => [k.dry, k.sr, k.sh, k.se].forEach((n) => n.disconnect()), 2500); }
  needs(plan) { return on(plan).flatMap((p) => p.kind === 'beat' ? drumsOf(p).map((d) => ['drum', d]) : p.kind === 'vocal' ? [['sing', scoreOf(plan, p).key]] : [[p.kind === 'air' ? 'air' : 'inst', p.inst]]); }
  ensure(plan, urgent = true) { const b = this.playing && !this.offline && this.bridge(plan); return Promise.all([...this.needs(plan), ...(b ? this.needs(b) : [])].map(([k, n]) => this.bank.load(k, n, urgent))); }
  ready(plan) { return this.needs(plan).every(([k, n]) => this.bank.get(k, n)); }

  // --- time
  beatAt(t) { return this.clock.b + (t - this.clock.t) / this.clock.spb; }
  timeAt(b) { return this.clock.t + (b - this.clock.b) * this.clock.spb; }
  // On a timeline each bar has a place: `n` its number, `b` its beat, `origin` the bar the chords count from and `at`
  // the bar each part counts from. So a bar sounds the same wherever play began. Live, there is no place: it counts from now.
  start(plan, at = this.ctx.currentTime + 0.06, place = null) {
    this.plan = plan; this.clock = { b: 0, t: at, spb: 60 / plan.bpm }; const b = Math.min(0, place?.b ?? 0); this.bar = { n: place?.n ?? 0, b }; this.origin = place?.origin ?? 0; this.at = place?.at || null; this.seen = null; this.mel.clear(); this.master.port.postMessage({ again: true }); this.queue = []; this.marks = []; this.playing = true; this.bank.calm = !this.offline;
    const g = this.fade.gain; g.cancelScheduledValues(0); g.setValueAtTime(this.offline ? 1 : Math.max(0.0001, g.value), this.ctx.currentTime); g.setTargetAtTime(1, this.ctx.currentTime, 0.05); this.mixTo(plan, true); this.airs(plan, at, place && place.sec - b * this.clock.spb);
    if (place) this.queue.push(...carried(this.view(plan), place.n - place.origin, b, 0, new Set(on(plan).map((p) => p.id))));
    // Started part of the way through a bar: only what is left of it is played.
    if (b < 0) { this.write(plan, place.n, b, -0.03); this.bar = { n: place.n + 1, b: b + plan.beats, was: b }; }
    if (!this.offline) { clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 20); this.tick(); }
  }
  stop() { if (!this.playing) return; this.playing = false; clearInterval(this.timer); const t = this.ctx.currentTime; this.fade.gain.cancelScheduledValues(t); this.fade.gain.setTargetAtTime(0, t, 0.35); for (const v of this.voices) this.end(v, t + 0.2, 0.6); this.queue = []; this.later = null; this.bank.calm = false; for (const a of this.air.values()) this.end(a, t, 0.5); this.air.clear(); }
  rel(plan) { return this.at ? placed(plan, this.origin, this.at) : counted(plan, this.origin, (p) => { if (this.mel.get(p.id)?.obj !== p.melody) this.mel.set(p.id, { obj: p.melody, from: this.entry ?? 0 }); return this.mel.get(p.id).from; }); }
  nextBar() { const now = this.beatAt(this.ctx.currentTime + 0.06); let b = this.bar.b; while (b - this.plan.beats > now) b -= this.plan.beats; return b; }
  write(plan, n, b, from = -1) {
    for (const e of composeBar(this.view(plan), n - this.origin)) if (b + e.t >= from) this.queue.push({ ...e, b: b + e.t });
    const c = chordAt(plan, n - this.origin), sings = on(plan).find(tonal); if (sings && (c.start || from > -1)) this.marks.push({ t: this.timeAt(Math.max(b, from)), chord: c.chord, notes: voicings(plan, 60, 4)[c.i], key: plan.key, mode: plan.mode });
    this.queue.sort((x, y) => x.b - y.b);
  }
  view(plan) { if (this.seen?.plan !== plan || this.seen.origin !== this.origin) this.seen = { plan, origin: this.origin, out: this.rel(plan) }; return this.seen.out; }
  tick(until = this.ctx.currentTime + 0.2) {
    if (!this.playing) return; const l = this.later;
    // New chords that were waiting for the bar line arrive on it.
    if (l && this.timeAt(l.beat) < until + 0.05) { this.later = null; this.run(Math.min(until, this.timeAt(l.beat) - 0.01)); this.change(l.plan, { at: l.beat }); }
    this.run(until);
  }
  run(until) {
    while (this.timeAt(this.bar.b) < until + 0.4) { this.write(this.plan, this.bar.n, this.bar.b); this.bar = { n: this.bar.n + 1, b: this.bar.b + this.plan.beats, was: this.bar.b }; }
    while (this.queue.length && this.timeAt(this.queue[0].b) < until) { const e = this.queue.shift(); this.play(e, Math.max(this.ctx.currentTime, this.timeAt(e.b)), e.d * this.clock.spb); }
    while (this.marks.length > 1 && this.marks[1].t < this.ctx.currentTime - 0.05) this.marks.shift();
  }
  now() { let m = null; for (const x of this.marks) if (x.t <= this.ctx.currentTime) m = x; return m; }
  position() { return this.playing ? { beat: this.beatAt(this.ctx.currentTime), spb: this.clock.spb, bar: this.bar } : null; }

  // A new mood keeps the chords she is hearing until the bar turns, so no note is cut off half way through.
  bridge(plan) {
    const old = this.plan; if (keyOf(old) === keyOf(plan) || old.beats !== plan.beats || !on(old).some(tonal) || !on(plan).some(tonal)) return null;
    return { ...plan, chords: old.chords, key: old.key, mode: old.mode };
  }
  nextGrid() { const soon = this.beatAt(this.ctx.currentTime + 0.055), last = this.bar.was ?? 0, g = 0.5; return last + Math.ceil((soon - last) / g - 1e-6) * g; }
  // The next bar line, or the middle of the bar when that is a long way off.
  turn() { const now = this.beatAt(this.ctx.currentTime + 0.12), B = this.plan.beats; let b = this.bar.b; while (b - B > now) b -= B; return B % 2 === 0 && (b - now) * this.clock.spb > 2.4 && b - B / 2 > now ? b - B / 2 : b; }

  barline() { const now = this.beatAt(this.ctx.currentTime + 0.12), B = this.plan.beats; let b = this.bar.b; while (b - B > now) b -= B; return b < now ? b + B : b; }

  // Words wait for the bar line, so the first one lands on the one. Everything else comes sooner.
  // Change from the next beat (or half beat, when nothing is keeping time). Returns when it will be heard.
  change(plan, { at = null, place = null } = {}) {
    if (!this.playing) { this.later = null; this.start(plan, undefined, place); return this.ctx.currentTime + 0.06; }
    if (at == null) { this.later = null; if (enters(this.plan, plan) && on(this.plan).some(steady)) { const beat = this.barline(); this.later = { plan, beat }; return this.timeAt(beat); } const b = this.bridge(plan); if (b) { const t = this.change(b, { at: this.nextGrid() }); this.later = { plan, beat: this.turn() }; return t; } }
    const old = this.plan, was = on(old), is = on(plan), now = this.ctx.currentTime, grid = was.some((p) => p.kind === 'beat') && old.bpm > 72 ? 1 : 0.5, soon = this.beatAt(now + 0.055), last = this.bar.was ?? 0;
    // The first thing with a pulse sets where the beat falls: it starts now, on its own first beat, and held notes move with it.
    const lead = !place && is.some(steady) && !was.some(steady), cut = at ?? (lead ? soon : last + Math.ceil((soon - last) / grid - 1e-6) * grid), t = this.timeAt(cut);
    const harmony = keyOf(old) !== keyOf(plan) || (is.some(tonal) && !was.some(tonal)), meter = old.beats !== plan.beats, words = enters(old, plan);
    // Which bar does the change fall in? The next one may already be written.
    let b = this.bar.b - old.beats, n = this.bar.n - 1; while (b > cut + 1e-6) { b -= old.beats; n--; }
    // Notes already handed over for after the change are about to be written again. Take them back, or they sound twice.
    const again = this.timeAt(cut - 0.03) - 0.001; for (const v of this.voices) if (v.t >= again && v.t > now) { try { v.s.stop(v.t); } catch { /* already over */ } v.g.gain.cancelScheduledValues(0); v.g.gain.value = 0; this.voices.delete(v); }
    this.queue = this.queue.filter((e) => e.b < cut - 0.03); this.marks = this.marks.filter((m) => m.t < t - 0.01);
    this.clock = { b: cut, t, spb: 60 / plan.bpm };
    if (place) { b = place.b; n = place.n; } else if (lead || meter) { b = cut; if (lead) n++; } else if (cut >= b + old.beats) { b += old.beats; n++; }
    const origin = place ? place.origin : harmony || meter || words ? n : this.origin, moved = harmony || lead || meter || origin !== this.origin, before = this.at; this.origin = origin; this.at = place?.at || null; this.entry = n; this.plan = plan; this.seen = null;
    const redo = redone(old, plan, moved, (p, o) => (place ? before?.[p.id]?.at !== place.at[p.id]?.at : o.melody !== p.melody)), stay = new Set(is.map((p) => p.id));
    for (const v of this.voices) if (!stay.has(v.part) || (redo.has(v.part) && (!v.drum || (place && v.fit)))) this.end(v, t, letGo(v.role, !stay.has(v.part)));
    // Long notes that would already be sounding under the new plan come in where they are.
    this.queue.push(...carried(this.view(plan), n - this.origin, b, cut, redo));
    this.write(plan, n, b, cut - 0.03); this.bar = { n: n + 1, b: b + plan.beats, was: b };
    this.mixTo(plan, false, place ? t : 0); this.airs(plan, t, place && place.sec + (cut - b) * this.clock.spb); this.tick(); return t;
  }
  // The mix follows feeling straight away; it never waits for a beat.
  // On a timeline it is told a moment early, and waits for the edge of the block.
  mixTo(plan, now = false, when = 0) {
    const f = plan.feel, t = Math.max(this.ctx.currentTime, when), set = (p, v, tc = 0.3, snap = now) => { p.cancelScheduledValues(t); if (snap) p.setValueAtTime(v, t); else p.setTargetAtTime(v, t, tc); }, e = f.energy, live = on(plan).filter((p) => this.stem || this.lit(p));
    // Every new part makes room for itself, so a full piece is as clean as a small one. Without this they pile into the warmth stage and crush each other.
    set(this.mix.gain, room(live));
    // One quiet part stays quiet. The fader only makes room as more arrive.
    const soft = live.length ? live.reduce((a, p) => Math.max(a, p.loud || 0), -1) : 0; this.master.port.postMessage({ goal: -23 + Math.min(5, live.length - 1) * 0.8 + clamp(soft, -1, 1) * 3 + e * 2 });
    set(this.low.gain, lerp(-3, 0.8, f.warmth)); set(this.high.gain, lerp(1, 7, f.light * 0.65 + (1 - f.warmth) * 0.35)); const d = 0.34 + f.grit * 0.95 + e * 0.12; set(this.pre.gain, d); set(this.post.gain, 1 / (d ** 0.72) * lerp(0.66, 0.46, clamp(e * 0.6 + f.pulse * 0.4)) / room(live) ** 0.7);
    set(this.room.o.gain, lerp(0.55, 0.24, f.space)); set(this.hall.o.gain, 0.1 + f.space ** 1.4 * 0.95); set(this.echoBack.gain, 0.2 + plan.echo * 0.5); this.retime(clamp(60 / plan.bpm * 0.75, 0.12, 1.2), t, now);
    const open = clamp(f.light * 0.5 + e * 0.35 + plan.lift * 0.3), tones = { keys: lerp(3200, 16000, open), bed: lerp(1900, 12000, open ** 1.2), lead: lerp(4200, 15000, open), spark: lerp(6000, 17000, open), bass: lerp(700, 2800, e * 0.6 + f.pulse * 0.4), beat: lerp(3800, 17000, clamp(open + (1 - f.warmth) * 0.3 - f.grit * 0.2)), air: lerp(4000, 12000, f.light), voice: lerp(7000, 17000, open) };
    for (const p of plan.parts) {
      if (this.stem && this.stem !== p.id) continue;
      const k = this.strip(p), r = p.role, away = clamp(p.far), near = clamp(-p.far), first = k.fresh; k.fresh = false; this.spin(k, !!p.spin); this.rough(k, clamp(p.drive || 0), t, now || first, r === 'beat' ? 0.24 : r === 'bass' ? 0.09 : r === 'lead' ? 0.065 : r === 'spark' ? 0.055 : 0.1);
      if (p.side != null || k.sided) { k.sided = true; set(k.pan.pan, p.side ?? k.side, 0.05, now || first); }
      set(k.o.gain, (this.lit(p) ? p.on : 0) * GAIN[r] * (p.inst === 'sub' ? 0.62 : 1) * (1 - away * 0.42), p.on > 0 ? (this.only.size ? 0.03 : 0.07) : 0.16, now || first);
      set(k.tone.frequency, clamp(tones[r] * 2 ** (p.bright * 1.5 - away * 1.1), 260, 18000), 0.09, now || first); set(k.hp.frequency, r === 'bass' || r === 'beat' ? 28 + away * 60 : 60 + away * 160, 0.09, now || first);
      set(k.dry.gain, 1 - away * 0.62, 0.09, now || first); set(k.sr.gain, (r === 'bass' ? 0.03 : 0.4) * (1 - near * 0.7), 0.09, now || first); set(k.sh.gain, (r === 'air' && !away ? 0.05 : WET[r] * (0.3 + f.space * 0.6) * (1 - near * 0.75) + away * 0.9), 0.09, now || first); set(k.se.gain, (ECHO[r] || 0) * plan.echo * (1 + away - near * 0.6) * (1 + Math.min(0, p.echo || 0)) + clamp(p.echo || 0) ** 1.5 * 0.7, 0.09, now || first);
    }
    const ids = new Set(plan.parts.map((p) => p.id)); for (const [id, k] of this.ch) if (!ids.has(id)) { this.drop(k, t); this.ch.delete(id); }
  }
  // The echo steps aside while it moves to a new speed. Sliding there bends every note still in it.
  retime(d, t, now) {
    if (Math.abs((this.lag ?? 0) - d) < 0.002) return; this.lag = d; const g = this.echoOut.gain, x = this.echo.delayTime; if (now) { x.cancelScheduledValues(t); x.setValueAtTime(d, t); return; }
    g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.015); x.cancelScheduledValues(t); x.setValueAtTime(d, t + 0.09); g.setTargetAtTime(1, t + 0.1 + Math.min(0.5, d), 0.12);
  }
  // On a timeline `sec` is how far in that is, so weather picks up where it would have been by then.
  airs(plan, t, sec = null) {
    const from = (id) => this.at?.[id]?.sec ?? null;
    const want = new Map(on(plan).filter((p) => p.kind === 'air').map((p) => [p.id, p.inst])); for (const [id, a] of this.air) if (want.get(id) !== a.name || a.from !== from(id)) { this.end(a, t, 0.7); this.air.delete(id); }
    for (const [id, name] of want) if (!this.air.has(id)) this.bank.load('air', name, true).then(([z]) => {
      const p = this.playing && this.plan.parts.find((x) => x.id === id); if (!p || p.on <= 0.001 || p.inst !== name || this.air.has(id)) return;
      const s = new AudioBufferSourceNode(this.ctx, { buffer: z.buffer, loop: true, loopStart: z.loop?.[0] ?? 0, loopEnd: z.loop?.[1] ?? z.buffer.duration }), g = new GainNode(this.ctx, { gain: 0 }); s.connect(g).connect(this.strip(p).i); const at = Math.max(t, this.ctx.currentTime); g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(1, at, 0.4); let x = 0.1 + (sec == null || from(id) == null ? 0 : sec - from(id) + at - t); if (x > s.loopEnd) x = s.loopStart + (x - s.loopStart) % (s.loopEnd - s.loopStart); s.start(at, Math.max(0, x)); this.air.set(id, { name, from: from(id), s, g, role: 'air', part: id, t: at });
    });
  }

  // --- one note
  play(e, t, d) {
    const c = this.ctx, ch = this.ch.get(e.part), other = this.stem && this.stem !== e.part; if (!e.inst || (other ? !e.drum : !ch)) return; const tag = { part: e.part, role: e.role, t };
    if (e.drum) { const zs = this.bank.get('drum', e.drum); if (!zs) return; const z = zs[this.robin++ % zs.length], [lv, pan] = DRUM[e.drum], s = new AudioBufferSourceNode(c, { buffer: z.buffer, playbackRate: drumRate(e, e.skip ? d * e.full / e.d : d, z.buffer.duration) }), g = new GainNode(c, { gain: lv * drumGain(e.v) * (e.gain ?? 1) }), p = new StereoPannerNode(c, { pan }); if (!other) { s.connect(g).connect(p).connect(ch.i); if (e.skip) { const k = g.gain.value; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + 0.012); s.start(t, e.skip * d / e.d * s.playbackRate.value); } else s.start(t); this.track({ s, g, p, drum: true, fit: e.fit, ...tag }); } const P = (this.plan.pump || 0) * Math.min(1, e.gain ?? 1); if (P && KICK.test(e.drum) && e.v > 0.45 && (this.stem || this.lit(e.part))) { const q = this.pump.gain; q.setTargetAtTime(1 - P, t, 0.006); q.setTargetAtTime(1, t + 0.055, this.clock.spb * 0.17); } return; }
    if (e.inst === 'voice') { const k = this.plan.parts.find((p) => p.id === e.part)?.melody?.take; if (!k || !e.slice) return; const s = new AudioBufferSourceNode(c, { buffer: k.buffer, playbackRate: 2 ** ((e.tune || 0) / 12) }), g = new GainNode(c, { gain: 0 }), len = voiceLen(e, d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.v, t + 0.025); g.gain.setValueAtTime(e.v, Math.max(t + 0.03, t + len - 0.1)); g.gain.linearRampToValueAtTime(0, t + len); s.connect(g).connect(ch.i); s.start(t, voiceFrom(e, k), len * 1.3 + 0.1); this.track({ s, g, ...tag }); return; }
    if (e.inst === 'sing') {
      const buffer = this.bank.get('sing', e.key)?.[0]?.buffer; if (!buffer) return; const late = Math.max(0, t - this.timeAt(e.b)), x = 0.006, end = t + Math.max(0.02, d - late), s = new AudioBufferSourceNode(c, { buffer }), g = new GainNode(c, { gain: 0 });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.v, t + x); g.gain.setValueAtTime(e.v, end); g.gain.linearRampToValueAtTime(0, end + x); s.connect(g).connect(ch.i); s.start(t, e.from * this.clock.spb + late); s.stop(end + x + 0.01); this.track({ s, g, ...tag }); return;
    }
    const zs = this.bank.get('inst', e.inst); if (!zs) return; const z = nearest(zs, e.m);
    const I = instrument(e.inst), held = I.kind === 'held', f = this.plan.feel, s = new AudioBufferSourceNode(c, { buffer: z.buffer, playbackRate: 2 ** ((e.m - z.midi) / 12) }), g = new GainNode(c, { gain: 0 }), { lv, a, rel } = noteShape(e, d, held, f);
    if (z.loop) { s.loop = true; [s.loopStart, s.loopEnd] = z.loop; }
    // Softer is darker, as on anything real.
    const tone = this.tone(clamp(440 * 2 ** ((e.m - 69) / 12) * lerp(6, 24, e.v) + 1500 + e.v * 5000, 300, 19000)); let deep = null;
    // A wobble breathes with the beat, starting afresh on every note.
    if (I.wob) { tone.frequency.value = 640; tone.Q.value = 3; const o = new OscillatorNode(c, { type: 'sine', frequency: (e.wob || I.wob) / this.clock.spb }); deep = new GainNode(c, { gain: 2100 }); o.connect(deep).connect(tone.detune); o.start(t); o.stop(t + d + 1); }
    if (e.own?.loud) { const L = e.own.loud, cu = new Float32Array(L.length + 1); for (let i = 1; i <= L.length; i++) cu[i] = lv * (0.45 + 0.55 * L[i - 1]); cu[1] = Math.max(cu[1], cu[2] * 0.7); g.gain.setValueCurveAtTime(cu, t, Math.max(0.05, d)); g.gain.setTargetAtTime(0, t + Math.max(0.05, d) + 0.001, rel); }
    else { g.gain.setValueAtTime(0, t); if (a > 0.2) g.gain.setTargetAtTime(lv, t, a / 2.4); else g.gain.linearRampToValueAtTime(lv, t + a); g.gain.setTargetAtTime(0, t + Math.max(d, a + 0.01), rel); }
    // Her slides and vibrato, just over half of how far she strayed from the note.
    if (e.curve) { const cv = Float32Array.from(e.curve, (x) => (x * 0.8 + (e.bend || 0) * 0.45) * 100); s.detune.setValueCurveAtTime(cv, t, Math.max(0.05, d)); }
    s.connect(tone).connect(g).connect(ch.i); s.start(t); s.stop(t + d + rel * 7 + 0.05); this.track({ s, g, tone, deep, ...tag });
  }
  // Filters are used again, never thrown away. The browser goes on checking every filter it was ever given, even long after
  // its note has ended, so a new one for each note slowed the sound a little more every minute until it broke up.
  tone(hz) { const f = this.tones.pop() || new BiquadFilterNode(this.ctx, { type: 'lowpass' }); f.frequency.value = hz; f.Q.value = 0.2; return f; }
  track(v) { this.voices.add(v); v.s.onended = () => { this.voices.delete(v); v.s.disconnect(); v.g.disconnect(); v.p?.disconnect(); v.deep?.disconnect(); if (v.tone) { v.tone.disconnect(); this.tones.push(v.tone); v.tone = null; } }; if (!this.offline && this.voices.size > 170) { const o = this.voices.values().next().value; this.end(o, this.ctx.currentTime, 0.12); this.voices.delete(o); } }
  end(v, t, rel) { const at = Math.max(t, this.ctx.currentTime); try { if (v.t > at) { v.s.stop(at); return; } v.g.gain.cancelAndHoldAtTime(at); v.g.gain.setTargetAtTime(0, at, rel); v.s.stop(at + rel * 7); } catch { /* already over */ } }

  // --- her voice against the chord
  // The music gets right out of the way while she talks. Even a little of it costs the first word.
  speak(on, to = 0.02) { this.master.port.postMessage({ hold: on }); const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? to : 1, t, on ? 0.025 : 0.3); }
  tuneStrings() { const m = (this.playing && this.now()) || (this.open ||= { notes: [0, 7, 14, 16].map((i) => 50 + i) }); if (this.strung === m) return; this.strung = m; const pcs = [...new Set(m.notes.map((n) => mod(n, 12)))]; this.stringNotes = [48, 60, 72].flatMap((b) => pcs.map((p) => b + p)).slice(0, 12); this.strings.port.postMessage({ tune: this.stringNotes }); }
  resonate(midi, level) {
    this.tuneStrings(); if (!this.stringNotes) return 0;
    // Her overtones find the strings that share them: unison, octave, the fifth above that, the double octave.
    let total = 0; const drive = this.stringNotes.map((s) => { if (!midi) return 0; let r = 0; for (const [iv, w] of [[0, 1], [12, 0.6], [19, 0.42], [24, 0.3], [28, 0.18], [-12, 0.35]]) { const d = Math.abs(midi + iv - s); r = Math.max(r, w * Math.exp(-d * d * 9)); } total += r; return r * level * 0.5; });
    this.strings.port.postMessage({ drive }); return clamp(total / 2);
  }
}

// Render a song without waiting for it. Used by the tests, and for saving longer takes.
export async function renderOffline(plan, seconds, bank, { then = null, auto = true } = {}) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * bank.sr), bank.sr), e = new Engine(ctx, bank, { offline: true, auto }); await e.init(); await e.ensure(plan); const turns = then ? [].concat(then) : []; for (const x of turns) await e.ensure(x.plan);
  e.start(plan, 0.05); await Promise.resolve(); await new Promise((r) => setTimeout(r, 0));
  // Change it part way through, exactly as the live app would: with a moment already queued ahead.
  if (turns.length) { e.tick(turns[0].at + 0.15); turns.forEach((x, i) => ctx.suspend(x.at).then(() => { e.heard = e.change(x.plan) - x.at; e.tick(turns[i + 1] ? turns[i + 1].at + 0.15 : seconds); ctx.resume(); })); }
  else e.tick(seconds); const buf = await ctx.startRendering(); return { buf, engine: e };
}

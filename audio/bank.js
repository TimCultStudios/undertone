// Every sound is made on this machine, spread over several workers, one note at a time.
import { instrument } from './synth.js';
export class Bank {
  constructor(sr, workers = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 3))) {
    this.sr = sr; this.jobs = []; this.waiting = new Map(); this.held = new Map(); this.ready = new Map(); this.said = new Map(); this.id = 0;
    this.idle = Array.from({ length: workers }, () => { const w = new Worker(new URL('./render-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const p = this.waiting.get(data.id); this.waiting.delete(data.id); this.idle.push(w); this.pump(); if (data.error) p.no(new Error(data.error)); else p.yes(data.out); }; return w; });
  }
  pump() { // While music is playing, making new sounds takes a back seat so nothing stutters.
    while (this.idle.length && this.jobs.length && !(this.calm && this.waiting.size >= 3)) { const w = this.idle.pop(), j = this.jobs.shift(); this.waiting.set(j.msg.id, j); w.postMessage(j.msg); } }
  job(msg, urgent) { return new Promise((yes, no) => { const j = { msg: { ...msg, id: ++this.id, sr: this.sr }, yes, no }; if (urgent) this.jobs.unshift(j); else this.jobs.push(j); this.pump(); }); }
  buffer(o) { const b = new AudioBuffer({ length: o.chans[0].length, numberOfChannels: o.chans.length, sampleRate: this.sr }); o.chans.forEach((c, i) => b.copyToChannel(c, i)); return { midi: o.midi, loop: o.loop, buffer: b }; }
  load(kind, name, urgent = false) {
    const k = `${kind}:${name}`; if (this.held.has(k)) return this.held.get(k); if (kind === 'sing') return this.sing(name, urgent);
    const parts = kind === 'inst' ? instrument(name).zones.map((midi) => this.job({ kind: 'zone', name, midi }, urgent)) : [this.job({ kind, name }, urgent)];
    const p = Promise.all(parts).then((r) => { const z = r.flat().map((o) => this.buffer(o)); this.ready.set(k, z); return z; });
    this.held.set(k, p); return p;
  }
  // Words are spoken once by the Mac, then sung to fit: a new speed or new chords only sings them again. Only the latest few stay in memory.
  // If the Mac cannot say them the song carries on without them, the app says so, and it is tried again next time.
  sing(name, urgent) {
    const k = `sing:${name}`, j = JSON.parse(name), ask = { text: j.text, voices: j.from, male: j.male, rate: j.rate, best: j.best }, a = JSON.stringify(ask);
    if (!this.said.has(a)) this.said.set(a, (async () => { if (!this.speak) throw new Error('No voice here'); return this.speak(ask); })());
    const p = this.said.get(a).then((said) => this.job({ kind: 'sing', job: j, said }, urgent)).then((r) => r.map((o) => this.buffer(o)), (e) => { this.said.delete(a); this.held.delete(k); this.lost?.(e); setTimeout(() => { if (!this.ready.get(k)?.length) this.ready.delete(k); }, 5000); return []; })
      .then((z) => { this.ready.set(k, z); const sung = [...this.ready.keys()].filter((x) => x.startsWith('sing:')); for (const x of sung.slice(0, Math.max(0, sung.length - 60))) { this.ready.delete(x); this.held.delete(x); } for (const x of [...this.said.keys()].slice(0, -40)) this.said.delete(x); return z; });
    this.held.set(k, p); return p;
  }
  get(kind, name) { const k = `${kind}:${name}`, z = this.ready.get(k); if (z && kind === 'sing') { this.ready.delete(k); this.ready.set(k, z); } return z || null; }
  async impulse(...args) { return this.buffer((await this.job({ kind: 'impulse', args }, true))[0]).buffer; }
}

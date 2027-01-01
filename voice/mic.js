// Keeps the microphone open and ready. She decides when it is listening: it starts the moment she holds the key and never stops on its own.
const AWAY = /bluetooth|airpods|headset|buds|iphone|ipad|virtual|zoom|teams|blackhole|loopback|aggregate|continuity/i;
export class Mic {
  constructor(ctx, on) { this.ctx = ctx; this.on = on; this.floor = 0.002; this.leak = 0; this.raw = []; this.open = false; }
  // Wireless earphones send a voice like an old phone line. The Mac's own microphone hears far more, so it is used even when the song is in her ears.
  async choose() { try { const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput'), now = all.find((d) => d.deviceId === 'default') || all[0], own = all.find((d) => d.deviceId !== 'default' && /built-?in|macbook/i.test(d.label) && !AWAY.test(d.label.replace(/\(built-?in\)/i, ''))); return !this.plain && now && own && AWAY.test(now.label) ? own : null; } catch { return null; } }
  async start() {
    const own = await this.choose(); this.own = own?.label || null;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(own && { deviceId: { exact: own.deviceId } }), echoCancellation: true, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    await this.ctx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url)); this.src = new MediaStreamAudioSourceNode(this.ctx, { mediaStream: this.stream }); this.node = new AudioWorkletNode(this.ctx, 'mic', { numberOfOutputs: 1 }); this.src.connect(this.node); this.quiet = new GainNode(this.ctx, { gain: 0 }); this.node.connect(this.quiet).connect(this.ctx.destination);
    this.node.port.onmessage = ({ data }) => { if (data.f) this.frame(data.f); else if (data.s) this.on.speech?.(data.s); else if (data.r) { this.raw.push(data); if (this.raw.length > 2800) this.raw.splice(0, 200); } }; this.open = true; this.stream.getAudioTracks()[0].onended = () => this.on.lost?.();
  }
  stop() { this.open = false; this.stream?.getTracks().forEach((t) => t.stop()); this.src?.disconnect(); this.node?.disconnect(); this.quiet?.disconnect(); this.stream = null; }
  frame(f) {
    // The floor drops quickly and rises slowly, so a held note is never mistaken for the room.
    this.floor = f.v < this.floor ? this.floor + (f.v - this.floor) * 0.08 : this.floor * 1.0008 + 1e-7; this.floor = Math.min(0.02, Math.max(0.0008, this.floor)); 
    // What is left of the music in the room, so the app never takes its own song for her voice.
    if (!this.u) this.leak = f.v > this.leak ? this.leak + (f.v - this.leak) * 0.02 : this.leak * 0.999;
    const loud = f.v > Math.max(0.0035, this.floor * 3, Math.min(0.02, this.leak * 1.6)); this.on.level?.(f, loud);
    this.top = Math.max(f.v, (this.top || 0) * 0.9995);
    if (!this.u) { (this.pre ||= []).push(f); if (this.pre.length > 24) this.pre.shift(); return; }
    // While she is holding, anything above the room counts. She has said she is talking.
    const mine = loud || f.v > Math.max(0.0028, this.floor * 2.4), u = this.u; u.top = Math.max(u.top, f.v); u.frames.push(mine ? f : { ...f, m: f.v > this.floor * 2 ? f.m : 0 }); if (mine) { u.first ??= f.t; u.last = f.t; u.n++; } if (f.t - u.t0 > 90) this.on.full?.();
  }
  // From just before she pressed, so a first word said early is still there.
  talk() { const pre = this.pre || [], t = this.ctx.currentTime; this.pre = []; return this.u = { t0: pre[0]?.t ?? t, from: t, frames: pre, first: null, last: 0, n: 0, top: 0 }; }
  done() { const u = this.u; this.u = null; if (!u) return null; u.long = this.ctx.currentTime - u.from; const a = (u.first ?? u.t0) - 0.25; u.frames = u.frames.filter((f) => f.t >= a && f.t <= u.last + 0.05); u.t0 = u.frames[0]?.t ?? u.t0; return u; }
  clip(from, to) { const sr = this.ctx.sampleRate, out = new Float32Array(Math.max(1, Math.round((to - from) * sr))); let top = 0.001; for (const r of this.raw) { const s = Math.round((r.t - r.r.length / sr - from) * sr); for (let i = 0; i < r.r.length; i++) if (s + i >= 0 && s + i < out.length) { out[s + i] = r.r[i] / 32768; top = Math.max(top, Math.abs(out[s + i])); } } for (let i = 0; i < out.length; i++) out[i] *= 0.7 / top; const buffer = new AudioBuffer({ length: out.length, numberOfChannels: 1, sampleRate: sr }); buffer.copyToChannel(out, 0); return { buffer, t0: from }; }
}

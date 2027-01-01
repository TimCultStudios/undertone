// The last five minutes, always. She never has to remember to press record.
export class Tape {
  constructor(sr, seconds = 300) { this.sr = sr; this.buf = new Int16Array(sr * seconds * 2); this.w = 0; this.from = 0; }
  add(pcm) { const n = this.buf.length, at = this.w % n, first = Math.min(pcm.length, n - at); this.buf.set(pcm.subarray(0, first), at); if (first < pcm.length) this.buf.set(pcm.subarray(first), 0); this.w += pcm.length; }
  mark() { this.from = this.w; }
  get seconds() { return Math.min(this.w - this.from, this.buf.length) / 2 / this.sr; }
  wav() {
    const n = Math.min(this.w - this.from, this.buf.length) & ~1, out = new Int16Array(n), start = this.w - n; for (let i = 0; i < n; i++) out[i] = this.buf[(start + i) % this.buf.length];
    let a = 0; while (a < n - 2 && Math.abs(out[a]) + Math.abs(out[a + 1]) < 30) a += 2; const cut = out.subarray(a), fi = this.sr * 0.02 * 2, fo = Math.min(cut.length, this.sr * 2.5 * 2); for (let i = 0; i < Math.min(fi, cut.length); i++) cut[i] *= i / fi; for (let i = 0; i < fo; i++) cut[cut.length - 1 - i] *= (i / fo) ** 1.4;
    return wavOf(cut, this.sr);
  }
}
export function wavOf(cut, sr) {
  const h = new DataView(new ArrayBuffer(44)), s = (o, t) => [...t].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))), b = cut.length * 2; s(0, 'RIFF'); h.setUint32(4, 36 + b, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, sr, true); h.setUint32(28, sr * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, b, true); const all = new Uint8Array(44 + b); all.set(new Uint8Array(h.buffer)); all.set(new Uint8Array(cut.buffer, cut.byteOffset, b), 44); return all;
}

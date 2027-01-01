// Going deeper on one sound. Everything here belongs to that sound alone, and nothing else in the song moves.
import { another, drumName, heard, kit, paces, slidersFor, soundsFor, swapped, told, valueOf, wayOf, waysFor } from '../feel/shape.js';

const $ = (id) => document.getElementById(id), make = (tag, text = '', o = {}) => Object.assign(document.createElement(tag), { textContent: text, ...o }), cap = (s) => s[0].toUpperCase() + s.slice(1);
export class Shape {
  // `does` knows the song: get() gives { p, state, name, blocks } for the sound that is open, and set, live and become change it.
  constructor(does) {
    Object.assign(this, { does, id: null, clip: null, every: false, built: '', held: false });
    $('shutShape').onclick = () => does.close(); $('alone').onclick = () => does.alone(); $('back').onclick = () => does.back(); $('wordsOf').onclick = () => does.words();
    for (const b of $('scope').children) b.onclick = () => { this.every = b.value === 'every'; does.scope(); this.draw(); };
  }
  get open() { return !$('shape').hidden; }
  load(id, clip = null, every = !clip) { Object.assign(this, { id, clip, every, built: '', held: false }); $('shape').hidden = false; document.body.dataset.book = 'open'; $('shape').scrollTop = 0; this.draw(); }
  shut() { $('shape').hidden = true; document.body.dataset.book = ''; this.id = this.clip = null; this.built = ''; }
  // The song changed, here or somewhere else. A slider under her hand is left alone.
  draw() {
    if (!this.open || this.held) return; const g = this.does.get(); if (!g) return this.does.close(true); const { p, state } = g; this.g = g;
    $('shapeName').textContent = g.name; $('scope').hidden = g.blocks < 2; for (const b of $('scope').children) b.setAttribute('aria-pressed', String((b.value === 'every') === this.every)); $('wordsOf').hidden = p.kind !== 'vocal';
    const key = [this.id, p.kind, p.inst, p.melody ? 1 : 0, kit(p).join()].join('|'); if (key !== this.built) { this.built = key; this.build(p); }
    for (const [s, r] of this.rows) { r.value = valueOf(s, p, state); this.read(s, r); } for (const [d, r] of this.drums) { r.value = p.mix?.[d] ?? 1; this.read(null, r); }
    const way = wayOf(p), P = paces(state, p); for (const b of $('ways').children) b.setAttribute('aria-pressed', String(b.value === way)); $('paces').replaceChildren(...P.map((x) => make('button', x.name, { type: 'button', value: x.pace, ariaPressed: String((p.pace || 0) === x.pace), onclick: () => this.does.set({ pace: x.pace }, x.pace ? x.name : 'Normal speed') }))); $('paces').hidden = !P.length; $('pacesName').hidden = !P.length;
    const next = another(state, p); $('turn').hidden = p.kind !== 'inst' || !!p.melody; $('turn').disabled = !next; $('turn').title = next ? '' : 'Long notes have only one pattern'; $('turn').onclick = () => this.does.set(next, 'Another pattern'); if ($('swap').value !== p.inst) $('swap').value = p.inst; $('back').disabled = !g.changed; this.solo();
  }
  solo() { if (!this.open) return; const on = this.does.only(); $('alone').setAttribute('aria-pressed', String(on)); $('alone').textContent = on ? 'Hear everything' : 'Hear it on its own'; }
  // What a slider reads to someone who cannot see it.
  read(s, r) { const v = +r.value, [a, b] = s?.ends || ['Quieter', 'Louder'], rest = s ? s.rest ?? 0.6 : 1, k = Math.round(Math.abs(v - rest) / Math.max(r.max - rest, rest - r.min) * 100); r.setAttribute('aria-valuetext', !s && v <= 0.01 ? 'Off' : k < 3 ? 'Middle' : `${v > rest ? b : a}, ${k}%`); if (!s) r.parentNode.classList.toggle('none', v <= 0.01); }
  slider(s, label, ends, patch, d) {
    const row = make('div', '', { className: d ? 'slide drum' : 'slide' }), r = make('input', '', { type: 'range', min: s.min, max: s.max, step: 0.01, title: 'Double-click to reset' }); r.setAttribute('aria-label', label); r.dataset.k = d || s.k;
    const go = (live) => { const v = +r.value, x = patch(v); this.read(d ? null : s, r); if (live) { this.held = true; if (s.mix) this.does.live(x); } else { this.held = false; this.does.set(x, null); } };
    r.oninput = () => go(true); r.onchange = () => go(false); r.ondblclick = () => { this.held = false; this.does.set(patch(d ? 1 : s.rest === null ? undefined : s.rest), null); };
    row.append(make('span', ends[0]), r, ...(ends[1] ? [make('span', ends[1])] : [])); return [row, r];
  }
  build(p) {
    const S = slidersFor(p).map((s) => [s, ...this.slider(s, s.ends.join(' or '), s.ends, (v) => ({ [s.k]: v }))]); this.rows = S.map(([s, , r]) => [s, r]); $('slides').replaceChildren(...S.map(([, row]) => row));
    const D = kit(p).map((d) => [d, ...this.slider({ k: 'mix', min: 0, max: 1.6, rest: 1 }, `${drumName(d)}, level`, [cap(drumName(d))], (v) => ({ mix: { ...this.g.p.mix, [d]: v } }), d)]); this.drums = D.map(([d, , r]) => [d, r]); $('drums').replaceChildren(...D.map(([, row]) => row)); $('drumsName').hidden = !D.length;
    const W = p.melody ? [] : waysFor(p); $('ways').replaceChildren(...W.map((w) => make('button', w.name, { type: 'button', value: w.k, onclick: () => this.does.set(w.set, w.name) }))); $('waysName').hidden = $('ways').hidden = !W.length;
    const L = soundsFor(p); $('swapRow').hidden = L.length < 2; $('swap').replaceChildren(...L.map((x) => make('option', x.name, { value: x.value }))); $('swap').onchange = () => { const now = this.g, q = swapped(now.state, now.p, $('swap').value); this.does.swap(q); };
  }
  // Something said while it is open. Gives back what to put on screen, or null when it was meant for the song.
  said(text) {
    const g = this.does.get(); if (!g) return null; const one = (t, p) => heard(t, g.state, p), bits = text.split(/,|\band then\b|\bthen\b|\band\b/i).map((x) => x.trim()).filter(Boolean); let p = g.p, did = [];
    if (bits.length > 1) { for (const b of bits) { const r = one(b, p); if (!r?.part) { did = null; break; } did.push(r.did || told(p, r.part)); p = r.part; } if (did) { this.does.become(p); return did.join('. '); } p = g.p; }
    const r = one(text, p); if (!r) return null; if (r.part) { this.does.become(r.part); return r.did || told(p, r.part); } if (r.cmd === 'close') { this.does.close(); return 'Closed'; } if (r.cmd === 'back') { this.does.back(); return 'Back to how it was'; } if (r.cmd === 'alone') { if (!this.does.only()) this.does.alone(); return 'On its own'; }
    const n = another(g.state, p); if (!n) return 'Long notes have only one pattern'; this.does.set(n, null); return 'Another pattern';
  }
}

// The timeline on screen: a row for each sound, a block for each stretch it plays, and a line that shows where the music is.
import { barAtSec, beatsAt, changed, clock, nameOf, room, secAt, snap } from '../music/timeline.js';
import { peak } from '../audio/wave.js';
import { clamp } from '../music/theory.js';

const $ = (id) => document.getElementById(id), make = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300];
const BAND = [20, 4], KEY = 'undertone.view';
export class Board {
  // `does` carries out what the hands ask for: move, shift (to another row), trim, mute, level, drop, dropLane, alone, seek.
  constructor(does, icon) { this.does = does; this.icon = icon; this.waves = null; this.view = localStorage.getItem(KEY) === 'bars' ? 'bars' : 'minutes'; this.picks = new Set(); this.whole = new Set(); this.zoom = 1; this.scroll = $('lanes'); this.head = $('now'); this.scroll.addEventListener('pointerdown', (e) => this.down(e)); this.scroll.addEventListener('dblclick', (e) => { const el = e.target.closest('.clip'), c = el && this.line.clips.find((x) => x.id === el.dataset.clip); if (c) this.does.deep(c.lane, c.id); }); this.scroll.addEventListener('keydown', (e) => this.key(e)); this.scroll.addEventListener('scroll', () => this.dirty(), { passive: true }); for (const b of $('view').children) b.onclick = () => this.measure(b.dataset.view); new ResizeObserver(() => this.line && this.draw(this.line)).observe(this.scroll); }
  get names() { return parseFloat(getComputedStyle(this.scroll).getPropertyValue('--names')) || 232; }
  get px() { return Math.max(2, (this.scroll.clientWidth - this.names - 24) / Math.max(4, this.line.end)) * this.zoom; }
  // Close enough to see single hits, however long the piece is.
  get most() { return Math.max(24, 320 / (this.px / this.zoom)); }
  measure(view) { this.view = view; localStorage.setItem(KEY, view); if (this.line) this.draw(this.line); }
  // A bar, and the beat in it when it is not the first. An end is named by the last beat before it.
  said(bar, end, beats = true) { if (this.view !== 'bars') return clock(secAt(this.line, bar)); const n = Math.floor(bar + 1e-6), k = Math.round((bar - n) * beatsAt(this.line, n)); return k && beats ? `Bar ${n + 1}, beat ${k + (end ? 0 : 1)}` : `Bar ${n + (end ? 0 : 1)}`; }
  // Where something let go at `bar` lands: on the nearest beat, or the nearest bar when beats are too close together on screen to aim at.
  land(bar) { return this.px / beatsAt(this.line, bar) < 4 ? Math.max(0, Math.round(bar)) : snap(this.line, bar); }
  scale(by) { const mid = this.at ?? 0; this.zoom = clamp(this.zoom * by, 1, this.most); this.draw(this.line); this.scroll.scrollLeft = mid * this.px - (this.scroll.clientWidth - this.names) / 2; $('closer').disabled = this.zoom >= this.most - 1e-6; $('wider').disabled = this.zoom <= 1; }
  draw(line) {
    this.line = line; const px = this.px, had = document.activeElement?.dataset?.k, rows = $('rows'); this.scroll.style.setProperty('--px', `${px}px`); this.scroll.style.setProperty('--end', line.end); this.picks = new Set([...this.picks].filter((id) => line.clips.some((c) => c.id === id))); this.whole = new Set([...this.whole].filter((id) => line.lanes.some((l) => l.id === id)));
    this.ruled(line, px); const gone = this.drawn !== line; this.drawn = line; const total = secAt(line, line.end);
    rows.replaceChildren(...line.lanes.map((l) => {
      const mine = line.clips.filter((c) => c.lane === l.id), name = nameOf(mine.at(-1).part), lone = this.does.only(), row = make('div', `lane${l.off ? ' off' : lone.size && !lone.has(l.id) ? ' hush' : ''}${this.whole.has(l.id) ? ' picked' : ''}`), side = make('div', 'name'), b = make('b'), deep = make('button', 'words', { title: 'Edit this sound. ⌘D duplicates it underneath', 'aria-label': `Edit ${name}`, 'data-k': `e${l.id}` }), track = make('div', 'track'); b.textContent = name; deep.append(b); deep.onclick = (e) => { if (e.shiftKey || (e.metaKey || e.ctrlKey)) return this.row(l.id, true); this.several(mine.map((c) => c.id), [l.id]); this.does.deep(l.id); }; side.onclick = (e) => { if (e.target === side) this.row(l.id, e.shiftKey || (e.metaKey || e.ctrlKey)); };
      const range = make('input', '', { type: 'range', min: 0.15, max: 1.8, step: 0.05, 'aria-label': `${name}, level`, 'data-k': `l${l.id}` }), solo = make('button', 'icon', { 'aria-pressed': String(lone.has(l.id)), 'aria-label': `Hear only ${name}`, title: 'Hear it on its own', 'data-k': `s${l.id}` }), mute = make('button', 'icon', { 'aria-pressed': String(!l.off), 'aria-label': `${l.off ? 'Unmute' : 'Mute'} ${name}`, 'data-k': `m${l.id}` }), out = make('button', 'icon', { 'aria-label': `Remove ${name}`, 'data-k': `x${l.id}` }); range.value = mine.at(-1).part.level ?? 1; range.disabled = solo.disabled = l.off; solo.innerHTML = this.icon.alone; solo.onclick = () => this.does.alone(l.id); mute.innerHTML = this.icon[l.off ? 'off' : 'on']; out.innerHTML = this.icon.out;
      range.onchange = () => this.does.level(l.id, +range.value); mute.onclick = () => this.does.mute(l.id, !l.off); out.onclick = () => this.does.dropLane(l.id, name); side.append(deep, solo, mute, out, range); row.append(side, track);
      mine.forEach((c, i) => {
        const e = make('div', 'clip', { role: 'button', tabindex: 0, 'data-clip': c.id, 'data-k': c.id, 'aria-pressed': String(this.picks.has(c.id)) }), was = mine[i - 1], joined = was && was.to === c.from, t = joined ? changed(was.part, c.part) : nameOf(c.part), span = make('span'); this.place(e, c.from, c.to); if (joined) e.classList.add('on');
        span.textContent = t === 'changed' || (c.to - c.from) * px < 48 ? '' : t; e.title = t; e.setAttribute('aria-label', `${nameOf(c.part)}${joined && t !== nameOf(c.part) ? `, ${t}` : ''}, ${this.view === 'bars' ? `${this.said(c.from)} to ${this.said(c.to, true)}`.toLowerCase() : `from ${clock(secAt(line, c.from))} to ${clock(secAt(line, c.to))}`}`); e.at = { from: c.from, to: c.to, shift: 0, lane: l.id }; e.append(make('canvas', 'wave', { 'aria-hidden': 'true' }), make('i', 'grip', { 'data-side': 'from' }), span, make('i', 'grip', { 'data-side': 'to' })); track.append(e);
      }); return row;
    })); $('empty').hidden = line.clips.length > 0; $('length').textContent = this.view === 'bars' ? line.end : clock(total); if (gone) this.waves?.of(line); this.dirty(); this.tools(); this.show(this.at ?? 0, false); if (had) rows.querySelector(`[data-k="${had}"]`)?.focus({ preventScroll: true });
  }
  // The chosen block, when there is exactly one. `whole` holds the rows that were chosen by name.
  get pick() { return this.picks.size === 1 ? [...this.picks][0] : null; }
  set pick(id) { this.picks = new Set(id ? [id] : []); this.whole.clear(); }
  several(ids, whole = []) { this.picks = new Set(ids); this.whole = new Set(whole); this.marked(); this.does.several?.(this.picks.size, this.whole.size); }
  add(id) { const s = new Set(this.picks); if (!s.delete(id)) s.add(id); this.several(s); }
  row(lane, more) { const w = new Set(more ? this.whole : []); if (!w.delete(lane)) w.add(lane); this.several(this.line.clips.filter((c) => w.has(c.lane)).map((c) => c.id), w); }
  marked() { this.dirty(); for (const e of this.scroll.querySelectorAll('.clip')) e.setAttribute('aria-pressed', String(this.picks.has(e.dataset.clip))); [...$('rows').children].forEach((r, i) => r.classList.toggle('picked', this.whole.has(this.line.lanes[i]?.id))); this.tools(); }
  // A box drawn with shift held: everything it touches is chosen.
  lasso(e) {
    const x0 = e.clientX, y0 = e.clientY, had = new Set(this.picks), box = make('div', '', { id: 'lasso', 'aria-hidden': 'true' }); document.body.append(box); e.preventDefault(); this.hand = true; let hit = had;
    const drag = (v) => { const l = Math.min(x0, v.clientX), t = Math.min(y0, v.clientY), r = Math.max(x0, v.clientX), b = Math.max(y0, v.clientY); Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` }); hit = new Set(had); for (const c of this.scroll.querySelectorAll('.clip')) { const q = c.getBoundingClientRect(); if (q.left < r && q.right > l && q.top < b && q.bottom > t) hit.add(c.dataset.clip); } for (const c of this.scroll.querySelectorAll('.clip')) c.setAttribute('aria-pressed', String(hit.has(c.dataset.clip))); this.dirty(); };
    const up = () => { box.remove(); this.hand = false; removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); this.several(hit); }; addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  place(e, from, to) { e.style.left = `${from * this.px}px`; e.style.width = `${(to - from) * this.px - 2}px`; }
  // The numbers along the top: minutes, or bars with a line down through every row.
  ruled(line, px) {
    const bars = this.view === 'bars', total = secAt(line, line.end), ticks = [], tick = (text, bar) => { const t = make('span'); t.textContent = text; t.style.left = `${bar * px}px`; ticks.push(t); }; for (const b of $('view').children) b.setAttribute('aria-pressed', String(b.dataset.view === this.view));
    if (bars) { let step = 1; while (step * px < 44) step *= 2; for (let n = 0; n < line.end; n += step) tick(n + 1, n); const even = new Set(line.songs.map((s) => s.song.beats || 4)).size === 1, B = line.songs[0]?.song.beats || 4; this.scroll.style.setProperty('--grid', `${step * px}px`); this.scroll.style.setProperty('--beat', even && px / B >= 10 ? `${px / B}px` : '0px'); this.scroll.dataset.beats = even && px / B >= 10 ? 'yes' : 'no'; }
    else { const perSec = px * line.end / Math.max(1, total), step = STEPS.find((s) => s * perSec >= 64) || 600; for (let s = 0; s <= total - step * 0.25; s += step) tick(clock(s), barAtSec(line, s)); }
    this.scroll.dataset.view = this.view; $('ticks').replaceChildren(...ticks);
  }
  // The sound waves. Only the part of each block that can be seen is drawn.
  dirty() { this.raf ||= requestAnimationFrame(() => { this.raf = 0; if (this.line && this.scroll.clientWidth) this.paint(); }); }
  paint() {
    const px = this.px, left = this.scroll.scrollLeft; this.head.hidden = (this.at ?? 0) * px < left; const wide = this.scroll.clientWidth - this.names, top = this.scroll.scrollTop, high = this.scroll.clientHeight, d = Math.min(2, devicePixelRatio || 1), secs = new Map(), sec = (x, shift) => { if (shift) return secAt(this.line, clamp(x / px + shift, 0, this.line.end)); let s = secs.get(x); if (s == null) secs.set(x, s = secAt(this.line, x / px)); return s; };
    for (const e of this.scroll.querySelectorAll('.clip')) {
      const c = e.querySelector('canvas'), { from, to, shift, lane } = e.at, x0 = Math.round(from * px), x1 = Math.max(Math.round(to * px) - 2, x0 + 1), a = Math.max(x0, Math.floor(left)), b = Math.min(x1, Math.ceil(left + wide)), w = b - a, y = e.parentNode.offsetTop, h = e.clientHeight, v = this.waves?.get(lane); if (w <= 0 || !v || y > top + high || y + 80 < top) { c.style.display = 'none'; continue; }
      c.style.display = ''; c.style.left = `${a - from * px}px`; c.style.width = `${w}px`; if (c.width !== w * d || c.height !== h * d) { c.width = w * d; c.height = h * d; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = getComputedStyle(e).color;
      const mid = (BAND[0] + h - BAND[1]) / 2, half = (h - BAND[0] - BAND[1]) / 2, n = w * d, up = new Float32Array(n); for (let i = 0; i < n; i++) { const x = a + i / d; up[i] = Math.max(0.35, half * peak(v, sec(x, shift), sec(x + 1 / d, shift))); }
      g.beginPath(); g.moveTo(0, mid - up[0]); for (let i = 1; i < n; i++) g.lineTo(i / d, mid - up[i]); for (let i = n - 1; i >= 0; i--) g.lineTo(i / d, mid + up[i]); g.fill();
    }
  }
  tools() { const c = this.line.clips.find((x) => x.id === this.pick), n = this.picks.size; $('tools').dataset.on = n ? 'yes' : 'no'; for (const b of $('tools').children) b.disabled = !c; $('again').disabled = $('drop').disabled = !n; $('again').textContent = this.whole.size ? 'Duplicate' : 'Repeat'; if (this.whole.size === 1) $('edit').disabled = false; $('reword').hidden = c?.part.kind !== 'vocal'; if (c) { const at = snap(this.line, this.at ?? 0); $('split').disabled = !(at > c.from && at < c.to); } }
  choose(id) { this.pick = id; this.does.chose?.(id); this.marked(); }
  // Where the music is. While it plays, the view turns the page to keep up.
  show(bar, follow) {
    this.at = bar; const x = bar * this.px, w = this.scroll.clientWidth - this.names; this.head.style.translate = `${x}px 0`; this.head.hidden = x < this.scroll.scrollLeft; $('where').textContent = this.said(bar, false, !follow); if (this.pick) this.tools();
    if (follow && !this.hand && (x < this.scroll.scrollLeft || x > this.scroll.scrollLeft + w - 40)) this.scroll.scrollLeft = Math.max(0, x - 40);
  }
  barAt(e) { const r = this.scroll.getBoundingClientRect(); return (e.clientX - r.left - this.names + this.scroll.scrollLeft) / this.px; }
  down(e) {
    if (e.button || e.target.closest('.name, #view')) return; const el = e.target.closest('.clip'), c = el && this.line.clips.find((x) => x.id === el.dataset.clip), x0 = e.clientX, y0 = e.clientY, side = e.target.dataset?.side; let moved = false, to = null, last = e, roll = 0;
    if (e.offsetX > e.target.clientWidth && e.target === this.scroll) return; if (!c && e.shiftKey && !e.target.closest('#ruler')) return this.lasso(e); if (!c) { this.choose(null); const go = (v) => this.does.seek(clamp(this.land(this.barAt(v)), 0, this.line.end - 1 / beatsAt(this.line, this.line.end))); go(e); this.hand = true; const drag = (v) => go(v), up = () => { this.hand = false; removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up); return; }
    if ((e.shiftKey || (e.metaKey || e.ctrlKey)) && !side) { e.preventDefault(); el.focus({ preventScroll: true }); return this.add(c.id); }
    // One of several that are chosen takes the rest along.
    const many = !side && this.picks.size > 1 && this.picks.has(c.id) ? [...this.scroll.querySelectorAll('.clip')].filter((x) => this.picks.has(x.dataset.clip)).map((x) => ({ x, ...x.at })) : null, least = many && Math.min(...many.map((m) => m.from));
    if (!many) this.choose(c.id); el.focus({ preventScroll: true }); e.preventDefault(); this.hand = true;
    // Held near the top or the bottom, the rows roll by underneath.
    const near = () => { const r = this.scroll.getBoundingClientRect(), by = last.clientY > r.bottom - 28 ? 8 : last.clientY < r.top + 52 ? -8 : 0, was = this.scroll.scrollTop; if (!by || !moved || side) { roll = 0; return; } this.scroll.scrollTop += by; if (this.scroll.scrollTop !== was) drag(last); roll = requestAnimationFrame(near); };
    const drag = (v) => { last = v; const d = (v.clientX - x0) / this.px, beat = 1 / beatsAt(this.line, c.from); if (!moved && Math.abs(v.clientX - x0) < 4 && (side || Math.abs(v.clientY - y0) < 8)) return; moved = true; el.classList.add('held'); let { from, to: end } = c; if (side === 'from') from = clamp(this.land(from + d), 0, end - beat); else if (side === 'to') end = Math.max(from + beat, this.land(end + d)); else { const a = many ? least : from, k = this.land(a + d) - a; from += k; end += k; if (many) for (const m of many) { this.place(m.x, m.from + k, m.to + k); m.x.at = { ...m.x.at, from: m.from + k, to: m.to + k, shift: -k }; } } to = { from, end, row: side || many ? null : this.rowAt(v, c, from - c.from, Math.abs(v.clientY - y0) > 20) }; this.place(el, from, end); if (!side) { this.slot(el, to.row); roll ||= requestAnimationFrame(near); } $('where').textContent = `${this.said(side === 'to' ? end : from, side === 'to')}${to.row && !to.row.lane ? ', new row' : ''}`; el.at = { ...el.at, from, to: end, shift: side ? 0 : c.from - from }; this.dirty(); };
    const stop = () => { this.hand = false; cancelAnimationFrame(roll); this.slot(el, null); el.classList.remove('held'); removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); removeEventListener('keydown', esc, true); }, off = () => { stop(); this.draw(this.line); }, esc = (k) => { if (k.key === 'Escape') { k.stopPropagation(); off(); } };
    const up = () => { stop(); if (!to) { if (many) this.choose(c.id); return; } if (many) { this.does.moveAll(this.picks, to.from - c.from); this.draw(this.line); return; } if (side) this.does.trim(c.id, side, side === 'from' ? to.from : to.end); else if (to.row) this.does.shift(c.id, to.from - c.from, to.row); else this.does.move(c.id, to.from - c.from); this.draw(this.line); };
    addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', off); addEventListener('keydown', esc, true);
  }
  // Which row a block is held over. A row with something already there makes room for a new one under it, and so does the line between two rows.
  rowAt(v, c, by, far) {
    const L = this.line.lanes, R = [...$('rows').children].map((e) => e.getBoundingClientRect()), y = v.clientY; if (!far || !R.length) return null; if (y > R.at(-1).bottom - 10) return { after: L.at(-1).id }; if (y < R[0].top + 10) return { after: null };
    const i = R.findIndex((r) => y <= r.bottom), lane = L[i].id; if (y > R[i].bottom - 10) return { after: lane }; if (y < R[i].top + 10) return { after: L[i - 1]?.id ?? null }; if (lane === c.lane) return null; return room(this.line, c.id, lane, by) ? { lane } : { after: lane };
  }
  // Shows where it will land: on the row itself, or on a line where the new row will open.
  slot(el, to) {
    const rows = [...$('rows').children], own = el.closest('.lane'), i = this.line.lanes.findIndex((l) => l.id === (to?.lane ?? to?.after)), row = rows[i]; for (const r of rows) r.classList.toggle('into', !!to?.lane && r === row); this.gap ||= make('div', '', { id: 'gap', 'aria-hidden': 'true' }); if (!to || to.lane) this.gap.remove();
    else { this.gap.style.top = `${row ? row.offsetTop + row.offsetHeight : rows[0].offsetTop}px`; $('rows').parentNode.append(this.gap); } el.style.translate = to && own ? `0 ${to.lane ? row.offsetTop - own.offsetTop : (row ? row.offsetTop + row.offsetHeight : rows[0].offsetTop) - own.offsetTop - own.offsetHeight / 2}px` : '';
  }
  key(e) {
    const el = e.target.closest?.('.clip'); if (!el) return; const c = this.line.clips.find((x) => x.id === el.dataset.clip), d = ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0) / (c ? beatsAt(this.line, c.from) : 1); if (!c) return;
    const v = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (v) { e.preventDefault(); this.choose(c.id); const L = this.line.lanes, i = L.findIndex((l) => l.id === c.lane), n = L[i + v]; this.does.shift(c.id, 0, n && room(this.line, c.id, n.id) ? { lane: n.id } : { after: v > 0 ? (n || L[i]).id : L[i - 2]?.id ?? null }); document.querySelector(`[data-clip='${c.id}']`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; }
    const many = this.picks.size > 1 && this.picks.has(c.id); if (many && d && !e.shiftKey && !e.altKey) { e.preventDefault(); this.does.moveAll(this.picks, d); return; }
    if (d) { e.preventDefault(); this.choose(c.id); if (e.shiftKey) this.does.trim(c.id, 'to', c.to + d); else if (e.altKey) this.does.trim(c.id, 'from', c.from + d); else this.does.move(c.id, d); } else if (e.key === 'Enter') { e.preventDefault(); this.choose(c.id); this.does.deep(c.lane, c.id); } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); if (many) this.does.dropAll(this.picks); else this.does.drop(c.id); }
  }
}

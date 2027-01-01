// Several recognisers listen at once. This decides which of them to believe.
const clean = (t) => (/[a-z0-9]/i.test(t) ? t.replace(/\s+/g, ' ').replace(/^[\s.,…]+|[\s.,…]+$/g, '') : ''), count = (t) => (t ? t.split(' ').length : 0);
const low = (t) => t.toLowerCase().replace(/[^a-z0-9' ]/g, '').split(' ').filter(Boolean);
export class Words {
  constructor() { this.clear(0); }
  clear(u) { this.u = u; this.lanes = {}; this.text = ''; }
  add({ type, text, u, lane, alts = [], told }) {
    if (u !== this.u) return false; const l = (this.lanes[lane] ||= { done: '', cur: '', n: 0, segs: [], now: [] }), t = clean(text), forms = [t, ...alts.map(clean)].filter(Boolean); l.told = told;
    // Some pieces of a finished sentence never come back. What was already heard of it is kept before the next one starts.
    if (type !== 'final' && l.short) { l.segs = [[l.was]]; l.short = false; }
    // After a pause one of them starts the sentence again from the top. That is the same sentence, not a second one.
    if (t) { const w = low(t); for (let i = 0; i < l.segs.length; i++) { const all = low(l.segs.slice(i).map((x) => x[0]).join(' ')), k = Math.min(3, all.length); if (k > 1 && w.length >= k && all.slice(0, k).every((x, j) => x === w[j])) { l.segs.length = i; break; } } }
    if (type === 'final') { if (t) l.segs.push(forms); l.now = []; l.cur = ''; l.fin = true; } else { l.cur = t; l.now = forms; }
    // Finals can come back shorter than what was already heard ("....", dropped words). Keep the fuller hearing.
    const full = [...l.segs.map((x) => x[0]), l.cur].filter(Boolean).join(' '); if (type !== 'final') l.was = full;
    l.short = count(full) < count(l.was || '') * 0.7; l.done = l.short ? l.was : l.segs.map((x) => x[0]).join(' ');
    if (l.short) l.cur = '';
    l.n = ++this.tick || (this.tick = 1); const was = this.text; this.text = this.best(); return this.text !== was;
  }
  // Every reading, the most believable first, and whether at least two of the three agree on it.
  all() { const o = Object.values(this.lanes).map((l) => `${l.done} ${l.cur}`.trim()).filter(Boolean); return [...new Set([this.text, ...o])].filter(Boolean); }
  // The same, but each still in its pieces, with every way each piece could have been heard. The one that knew what to expect goes first.
  readings() { const o = Object.values(this.lanes).filter((l) => l.done || l.cur).sort((a, b) => (b.told ? 1 : 0) - (a.told ? 1 : 0)).map((l) => (l.short ? [[l.was]] : [...l.segs, l.now].filter((x) => x.length))); return o.length ? o : this.all().map((t) => [[t]]); }
  sure() { const set = (t) => new Set(t.toLowerCase().replace(/[^a-z0-9' ]/g, '').split(' ').filter(Boolean)), mine = set(this.text), o = Object.values(this.lanes).map((l) => set(`${l.done} ${l.cur}`)).filter((x) => x.size); if (o.length < 2) return true; return o.filter((x) => [...mine].filter((w) => x.has(w)).length >= Math.max(mine.size, x.size) * 0.5).length >= 2; }
  best() { const all = Object.values(this.lanes).map((l) => ({ t: `${l.done} ${l.cur}`.trim(), l })), most = Math.max(0, ...all.map((a) => count(a.t))); return all.filter((a) => count(a.t) >= most - (a.l.fin ? 1 : 0) && a.t).sort((a, b) => (b.l.fin && !b.l.cur ? 1 : 0) - (a.l.fin && !a.l.cur ? 1 : 0) || b.l.n - a.l.n)[0]?.t || ''; }
}

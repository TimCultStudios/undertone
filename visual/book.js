// The dictionary on screen: a tab on the right edge that opens a list of everything she can ask for. Hear one, or add it.
import { BOOK, find, phrase } from '../feel/dictionary.js';

const $ = (id) => document.getElementById(id), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export class Book {
  // `does` plays an entry or puts it in the piece. `it` is the sound she added last, and is empty when there is nothing to change yet.
  constructor(does, icon, words) {
    Object.assign(this, { does, icon, words, page: 'sounds', it: '', on: null }); const pages = [...document.querySelectorAll('#pages button')];
    for (const b of pages) b.onclick = () => { this.page = b.dataset.page; $('look').value = ''; this.draw(); $('entries').scrollTop = 0; }; this.pages = pages;
    $('look').oninput = () => { this.draw(); $('entries').scrollTop = 0; }; $('look').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('entries').querySelector('.hear:not(:disabled)')?.click(); } };
    $('entries').onclick = (e) => { const b = e.target.closest('button'), li = b?.closest('li'); if (!li) return; const x = this.shown[+li.dataset.k]; if (b.classList.contains('hear')) this.does.hear(x, phrase(x, this.it)); else this.does.add(x, phrase(x, this.it)); }; this.draw();
  }
  get open() { return !$('book').hidden; }
  show(open) { $('book').hidden = !open; $('tab').setAttribute('aria-expanded', String(open)); document.body.dataset.book = open ? 'open' : ''; if (open) $('look').focus({ preventScroll: true }); else { this.does.hush(); $('tab').focus({ preventScroll: true }); } }
  // What she added last has changed, so the ideas about it read differently.
  about(it) { if (it === this.it) return; this.it = it; this.draw(); }
  draw() {
    const groups = find($('look').value, this.page, this.words), list = this.shown = []; for (const b of this.pages) b.setAttribute('aria-pressed', String(b.dataset.page === this.page));
    $('entries').replaceChildren(...groups.flatMap((g) => {
      const ul = make('ul'), h = make('h3', '', g.name), idle = g.kind === 'idea' && !this.it && g.name !== BOOK.ideas[0].name; if (idle) h.append(make('span', '', 'Once you have a sound'));
      ul.append(...g.list.map((e) => {
        const li = make('li'), say = phrase(e, this.it), name = say[0].toUpperCase() + say.slice(1), hear = make('button', 'hear'), add = make('button', 'icon add'), text = make('div'); li.dataset.k = list.push(e) - 1; li.dataset.say = e.say; text.append(make('b', '', name)); if (e.like) text.append(make('span', '', e.like));
        hear.innerHTML = this.icon.hear; hear.append(text); hear.setAttribute('aria-label', `Hear ${say}${e.like ? `. ${e.like}` : ''}`); add.innerHTML = e.kind === 'sound' || g.name === BOOK.ideas[0].name ? this.icon.add : this.icon.use; add.setAttribute('aria-label', `${e.kind === 'sound' || g.name === BOOK.ideas[0].name ? 'Add' : 'Do this'}: ${say}`); hear.disabled = add.disabled = idle; li.append(hear, add); return li;
      })); return [h, ul];
    })); $('unknown').hidden = groups.length > 0; this.playing(this.on);
  }
  playing(e) { this.on = e; for (const li of $('entries').querySelectorAll('li')) li.classList.toggle('on', !!e && this.shown[+li.dataset.k].say === e.say); }
}

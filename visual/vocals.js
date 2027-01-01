// The vocals panel: her words, who sings them, and a way to hear it before it goes in the song.
import { ACCENTS, readVoice, suits, vocal } from '../feel/singer.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1), $ = (id) => document.getElementById(id), make = (tag, text, o = {}) => Object.assign(document.createElement(tag), { textContent: text, ...o });
const KINDS = [['natural', 'Woman'], ['naturalman', 'Man'], ['naturalclose', 'Close up'], ['woman', 'Woman'], ['man', 'Man'], ['child', 'Child'], ['deep', 'Deep'], ['high', 'High'], ['soft', 'Breathy'], ['choir', 'Choir'], ['robot', 'Robot'], ['whisper', 'Whisper'], ['spoken', 'Speaking'], ['rap', 'Rapping']];
const ADD = /^(?:(?:ok|okay|yes|yep|yeah|now|please) )*(?:add|use|keep|put|update|save)(?: (?:it|that|this|them|these|the words|the vocals?))?(?: (?:in|to|into)(?: (?:the )?(?:song|piece|track|timeline))?)?(?: please)?$/, HEAR = /^(?:(?:ok|okay|now|can i|let me|please) )*(?:hear|preview|play|listen to|try) (?:it|that|this|them|the (?:voice|vocals?|words))(?: back)?(?: please)?$/;
const CLEAR = /^(?:please )?(?:clear|delete|remove|wipe|scrap)(?: (?:it|that|this|them|all|everything|the (?:words|lyrics|line)))*(?: out)?$/, CLOSE = /^(?:please )?(?:close|hide|shut|exit)(?: (?:it|this|that|the))?(?: ?(?:vocals?|panel|tab|vocal creator))*$/, FRESH = /^(?:start |make |do |add )?(?:another|a new|new)(?: (?:one|vocal|voice))?$/;
// Plain controls still work while the panel is open. Anything else she says is hers to sing.
const PASS = /^(?:go back|undo|undo that|stop|pause|play|stop the music|play the (?:song|music)|keep this)$/, MORE = /^(?:and )?(?:next line|new line|another line|then add)[,:. ]+(.+)$/i;
export class Vocals {
  constructor(does) {
    Object.assign(this, { does, id: null, was: '', on: false }); this.blank();
    const kinds = KINDS.map(([k, n]) => make('button', n, { type: 'button', value: k, onclick: () => this.voice({ voice: k }) })), [real, rest] = $('voices').querySelectorAll('div'); real.append(...kinds.slice(0, 3)); rest.append(...kinds.slice(3));
    $('accent').append(make('option', 'Any', { value: '' }), ...Object.keys(ACCENTS).map((a) => make('option', cap(a), { value: a }))); $('accent').onchange = () => this.voice({ accent: $('accent').value || null }, true);
    $('lyric').oninput = () => this.draw(); $('hearVocal').onclick = () => (this.on ? does.hush() : does.hear(this.made)); $('addVocal').onclick = () => does.add(this.made); $('another').onclick = () => { this.fresh(); $('lyric').focus(); }; $('shutVocals').onclick = () => does.close(); this.draw();
  }
  blank() { this.v = { voice: 'woman', accent: null, male: null, airy: false, set: {} }; }
  get open() { return !$('vocals').hidden; }
  get words() { return $('lyric').value.trim(); }
  get made() { return { id: this.id, lyric: this.words, v: { ...this.v, accent: this.v.accent || undefined } }; }
  get key() { return JSON.stringify([this.words, this.v]); }
  show(open) { $('vocals').hidden = !open; $('sing').setAttribute('aria-expanded', String(open)); document.body.dataset.book = open ? 'open' : ''; if (open) $('lyric').focus({ preventScroll: true }); else { this.does.hush(); $('sing').focus({ preventScroll: true }); } }
  fresh() { this.does.hush(); this.id = null; $('lyric').value = ''; this.blank(); this.draw(); }
  // Opens one that is in the song already, so its words and its voice can be changed.
  load(p) { this.id = p.id; $('lyric').value = p.lyric; this.v = { voice: p.voice, accent: p.accent || null, male: p.male ?? null, airy: !!p.airy, set: {} }; this.was = this.key; this.draw(); }
  // The song changed somewhere else. Words she is in the middle of changing are left alone.
  about(parts) { if (!this.id) return; const p = parts.find((x) => x.id === this.id); if (!p) { this.id = null; this.draw(); } else if (this.key === this.was) this.load(p); }
  voice(v, same) { v = suits(v, this.v); if (v.voice) Object.assign(this.v, { voice: v.voice, male: v.male ?? null, airy: !!v.airy }); else { if (v.male != null) this.v.male = v.male; if (v.airy) this.v.airy = true; } if (v.accent || same) this.v.accent = v.accent || null; Object.assign(this.v.set, v.set); const on = this.on; this.draw(); if (on && this.words) this.does.hear(this.made); }
  draw() {
    const some = !!this.words, v = this.v; for (const b of $('voices').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === v.voice)); $('accent').value = v.accent || ''; $('hearVocal').disabled = !some; $('hearVocal').textContent = this.on ? 'Stop' : 'Hear it';
    $('addVocal').disabled = !some || (!!this.id && this.key === this.was); $('addVocal').textContent = this.id ? 'Update' : 'Add to the song'; $('another').hidden = !this.id;
  }
  playing(on) { if (this.on === on) return; this.on = on; this.draw(); }
  write(s) { const e = $('lyric'); e.focus(); e.setRangeText(s, e.value.length, e.value.length, 'end'); this.draw(); }
  // Something said while it is open. Gives back what to put on screen, or null when it was meant for the song.
  said(text, best, state) {
    const t = best.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (PASS.test(t)) return null;
    if (FRESH.test(t)) { this.fresh(); return 'Say the words'; } if (CLEAR.test(t)) { $('lyric').value = ''; this.draw(); return 'Words cleared'; } if (CLOSE.test(t)) { this.does.close(); return 'Vocals closed'; }
    if (HEAR.test(t)) { if (!this.words) return 'Say the words first'; this.does.hear(this.made); return 'Here it is'; } if (ADD.test(t)) { if (!this.words) return 'Say the words first'; this.does.add(this.made); return ''; }
    const who = readVoice(t.replace(/^(?:(?:please|now|try|use|make it|make that|change it to|switch to|in|with|as|like|sung|by|to) )+/, '')); if (who?.sure && (who.voice || who.accent)) { this.voice(who); return 'Voice changed'; }
    const more = text.match(MORE), r = vocal(text, { ...state, parts: [] }); let words = more ? more[1] : text;
    // "Sing hold me closer in a deep voice" is words and a voice. "Sing me to sleep" is a lyric.
    if (!more && r?.op === 'add' && !r.pre) { const v = r.v, set = v.accent || v.male != null || v.voice; if (set || !/^(?:sing|say|speak|chant) (?:me|my|with|along|to|for|a|the|your|you)\b/i.test(text)) { words = r.lyric; if (set) this.voice(v); } }
    else if (!more) { const q = vocal(`sing ${text}`, { ...state, parts: [] }); if (q?.op === 'add' && (q.v.voice || q.v.accent)) { words = q.lyric; this.voice(q.v); } }
    words = words.trim(); words = words[0].toUpperCase() + words.slice(1); $('lyric').value = (more && this.words ? `${this.words}\n${words}` : words).slice(0, 400); this.draw(); return 'Say “add it” when it’s right, or say the words again';
  }
}

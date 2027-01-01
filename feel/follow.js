// Everything she says in one go, in order. "Some chords, then a bassline, no, make it slower" is three things, and each is done.
import { apply } from './lexicon.js';
import { labelOf } from '../music/arrange.js';
import { sing, vocal } from './singer.js';
import { choose, perform, suits, understand } from './parts.js';

const SONG = ['speed', 'bpm', 'chords', 'key', 'mode', 'lift', 'drop', 'turn'];
const NOISE = /\b(?:um+|uh+|er+m*|ah+|hmm+|mm+|you know|i mean|i guess|i think|sort of like|kind of like)\b[ ,]*/gi, TWICE_OK = new Set(['hey', 'wub', 'tom', 'tss', 'pew', 'ha', 'la', 'very', 'really', 'much', 'way', 'more', 'no', 'boom', 'na', 'wah', 'oh']);
const bare = (x) => x.toLowerCase().replace(/[^a-z0-9'-]/g, ''), stem = (x) => bare(x).replace(/s$/, '');
// The same words twice in a row are a stumble, or the Mac writing them down twice.
export function clean(text) {
  let w = text.replace(/[’‘]/g, "'").replace(NOISE, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  for (let n = Math.floor(w.length / 2); n > 0; n--) for (let i = 0; i + 2 * n <= w.length; i++) { const a = w.slice(i, i + n).map(stem), b = w.slice(i + n, i + 2 * n).map(stem); if (a.every((x, k) => x && x === b[k]) && !(n === 1 && TWICE_OK.has(a[0]))) { w.splice(i, n); i--; } }
  // "We want some chords want some": a tail that only starts the sentence again.
  if (w.length > 3 && HANG.has(stem(w.at(-1)))) { const two = (i) => `${stem(w[i])} ${stem(w[i + 1])}`, end = two(w.length - 2); for (let i = 0; i < w.length - 3; i++) if (two(i) === end) { w.length -= 2; break; } }
  return w.join(' ').replace(/\b((?:the |that )?([a-z-]+) (?:out|off|away|down|up)),? (?:the |that )?\2$/i, '$1');
}
// Whether half-understood words were asking for a sound at all. If not, say so: never guess a sound into the song.
export const asked = (t) => { const x = plain(t), w = x.split(' '); return !/\d/.test(x) && ((w.length > 2 && /\b(?:a|an|some|something|sound|sounds|like|add|bring|put|give|make|want|need|play|try)\b/.test(x)) || (w.length < 4 && w.some((q) => /^[a-z]{5,}$/.test(q) && !HANG.has(q)))); };
const NICE = "nice|sick|great|awesome|amazing|perfect|love it|love that|love this|i love it|i love that|i like it|i like that|like that|yes|yeah|yep|yup|okay|ok|alright|all right|right|thanks|thank you|good|so good|very good|really good|that's good|that's great|that's nice|that's it|that's cool|that's sick|that's beautiful|that's sweet|that's fire|that's awesome|that's amazing|that's perfect|that's lovely|that's so good|that's so nice|that's really nice|that's really good|that's really cool|that sounds good|that sounds great|that sounds nice|that sounds amazing|sounds good|sounds great|so cool|so nice|so sick|oh nice|oh cool|oh wow|wow|oh yeah|cool|sweet|lovely|beautiful|there we go|here we go|let's go|excellent|brilliant|fantastic|hell yeah|very nice|really nice|pretty good|pretty cool|not bad|bang on|spot on|mad|dope|legend|too good|how good|how good is that|yeah nah|yeah that's it|well done|good job|man|dude|bro|mate|oh my god|okay so|alright so|so|now|and|then|let's see|what else|okay what else|hello|hi|hey|testing|test|test test|can you hear me|are you there".split('|');
const nice = new Set(NICE), plain = (t) => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const praise = (t) => { let x = plain(t); if (!x) return true; for (let k = 0; k < 6 && x; k++) { if (nice.has(x)) return true; const w = x.split(' '); let cut = 0; for (let n = Math.min(5, w.length - 1); n > 0 && !cut; n--) if (nice.has(w.slice(0, n).join(' '))) cut = n; if (!cut) return false; x = w.slice(cut).join(' '); } return !x; };
// "Nice, now a bassline": the first half is a cheer, the rest is a request.
const cheer = (t) => t.replace(/^(?:(?:oh |okay |yeah |yes |ok )*(?:nice|sick|great|awesome|amazing|perfect|love it|i love it|yes|yeah|yep|okay|ok|alright|all right|cool|sweet|lovely|beautiful|good|wow|that's (?:so |really )?(?:nice|sick|great|good|cool|awesome|amazing|perfect|beautiful|lovely|it|fire))(?:[,.!]+ | (?=(?:now|and|then|so|let's|lets|can|could|add|bring|give|i|we|put|make|take|change)\b)))+/i, '').replace(/^(?:so|well|right|now)[, ]+(?=\w)/i, '');

const VERB = '(?:add|make|change|take|remove|put|bring|give|turn|swap|switch|drop|mute|lose|let\'s|can you|could you|i want|we want|go back|undo|play|speed|slow|get rid|isolate|solo)', CUT = new RegExp(`\\s*(?:[.!?;]+(?=\\s|$)|,?\\s+(?:and then|then also|and also|after that|then|also)\\s+|,?\\s+and\\s+(?=${VERB}\\b)|,\\s*(?=(?:now|${VERB})\\b)|\\s+(?=(?:can you|could you|let's|now add|now make|now can|and now)\\b)|,?\\s+(?=no,\\s))\\s*`, 'i');
const HANG = new Set("a an the and to into like with more less very really bit of for on at but not no my some add make change turn put bring swap switch give take kind sort little so or too also from by every each it's is be being want need let let's can you in".split(' ')), FOLLOW = /^(?:arpeg\w*$|arp$|arpeg\w* ?(?:please)?$|to|into|for|with|like|on|onto|of|at|over|under|but|not|every|instead|by|than|or|x|turns?|times|beats?|bpm|b p m|\d+ ?(?:bpm|x|by)|in the|as)\b/i;
const useful = (t, s) => { if (isolated(t, s)) return true; const r = understand(t, s); return r.ops.length > 0 || r.commands.length > 0 || r.intents.length > 0; };
const half = (t, s) => { if (HANG.has(bare(t.split(' ').at(-1) || ''))) return true; if (/^(?:add |give me |i want |and |then )*(?:a|an|some|the)\b/i.test(t) && !understand(t, s).ops.some((o) => o.kind) && !understand(t, s).intents.length && !understand(t, s).unknown.length) return true; if (!/\b(?:change|turn|switch|swap|make|replace|match)\b/i.test(t)) return false; const r = understand(t, s); return !r.commands.length && !r.intents.length && r.ops.every((o) => o.op === 'again' || (o.op === 'add' && !/\b(?:to|into|a|an|for|like)\b/i.test(t))); };
export function clauses(text, state) {
  const bits = clean(text).split(CUT).map((x) => x?.trim().replace(/^(?:(?:and|then|also)[, ]+)+(?=\w)/i, '')).filter(Boolean), out = [];
  for (const b of bits) {
    const last = out.at(-1);
    // A pause for thought is not the end of the sentence.
    if (last && !praise(last) && !praise(b) && (half(last, state) || (FOLLOW.test(b) && !/^(?:on|in|with) (?:top|the)\b.*\b(?:add|put)\b/i.test(b)) || (!useful(b, state) && !/^no\b/i.test(b) && useful(last, state) && b.split(' ').length < 4 && !/^(?:add|an?|some|bring|put|give)\b/i.test(b)))) out[out.length - 1] = `${last} ${b}`; else out.push(b);
  }
  return out;
}

// "Solo the bass", "just the piano", "the drums on their own": hear some of what is here without the rest. "Just a piano" is a new sound, not this.
const SOLO = /^(?:can (?:you|i)|could (?:you|i)|let me|let's|please|now|i want to|)\s*(?:(?:isolate|single out)\s+(.+)|solo\s+((?:the|my|that|this|it|her|his)\b.*)|(?:play|hear|listen to|play me|)\s*(?:just|only)\s+((?:the|my|that|this|it|her|his)\b.*?)|(?:play|hear|listen to|play me|)\s*((?:the|my|that|this|it|her|his)\b.*?)\s+(?:on (?:its|it's|their|his|her) own|by (?:itself|themselves)|alone|solo|solo'd|soloed|isolated))$/, UNSOLO = /^(?:stop isolating|unisolate|un isolate|stop soloing|unsolo|un solo|end (?:the )?solo|solo off|(?:play|hear|bring back) (?:everything|all of it|them all|the rest|the others|everyone)(?: again| back)?|back to everything|everything again)$/;
export function isolated(text, s) {
  const t = plain(text).replace(/ (?:please|for a (?:second|sec|minute|moment|bit)|only|now)$/, ''); if (UNSOLO.test(t)) return { cmd: 'all' }; const m = t.match(SOLO); if (!m) return null; const what = (m[1] || m[2] || m[3] || m[4]).replace(/ (?:on (?:its|it's|their) own|by itself|by themselves|alone)$/, '');
  if (/^(?:it|that|this|that one|this one|that sound|this sound)$/.test(what)) return s.last ? { cmd: 'alone', ids: [s.last] } : { missing: 'that' };
  const ids = []; let lost = null; for (const w of what.split(/ (?:and|with|plus) /)) { const o = understand(`mute ${/^(?:the|my|that|this) /.test(w) ? w : `the ${w}`}`, s).ops[0]; if (o?.op === 'remove' && o.match?.length) ids.push(...o.match); else lost ||= w.replace(/^(?:the|my|that|this) /, ''); }
  return ids.length ? { cmd: 'alone', ids: [...new Set(ids)] } : { missing: lost };
}

// One sound for each thing she says. When she names two, the first is made and the other is left for her to ask for next.
const OWN = /^(?:(?:and|then|now|also|please|can you|could you) )*(?:add|bring in|put in|throw in|drop in|give me|another)\b/i;
const creates = (o, s) => o.op === 'add' || (o.op === 'genre' && !o.blank && (!s.parts.length || (!o.turn && !s.parts.some((p) => !p.off && p.kind === 'beat')))) || (o.op === 'swap' && !o.match?.length);
function single(ops, s, full) { const keep = [], more = []; for (const o of ops) { if (!creates(o, s)) { keep.push(o); continue; } if (full || keep.some((x) => creates(x, s))) more.push(o.words || o.name); else keep.push(o); } return { ops: keep, more }; }
const STEER = /\b(?:make|more|less|feels?|feeling|turn|everything|it)\b/, WANTS = /\b(?:something|another|add|a sound|some kind)\b/;
// One thing she said, laid over the song. Gives back the song after it, or what is still needed to understand it.
function one(text, s, added, full) {
  const none = { state: s, said: [], touched: [], how: null }; let t = cheer(text); if (praise(t)) return { ...none, praise: true };
  if (/^(?:no|nope|nah|no no|no no no|oh no|no thanks|not that|no not that|no back|no go back|no undo|back|no that's wrong|wrong|that's wrong|i don't like (?:it|that)|don't like (?:it|that))$/.test(plain(t))) return { ...none, cmd: 'undo' };
  const own = isolated(t, s); if (own) return { ...none, ...own };
  // "No, a cello": she was misheard, so the last thing makes way. "No, add a cello" only starts again.
  let instead = false; const m = t.match(/^(?:no|nope|nah)(?:,\s*|\s+(?=(?:no|add|make|change|turn|to|i|not|put|bring|the|swap|switch|let's|can|just|it's|that's)\b))(?:no[, ]+)*/i);
  if (m && m[0].length < t.length) { const rest = t.slice(m[0].length); instead = m[0].includes(',') && added.length > 0; t = rest; }
  const read = understand(t, s), music = read.intents.filter((x) => x.kind !== 'cmd'), some = s.parts.length > 0, p = t.toLowerCase().replace(/’/g, "'"), word = read.w.filter((q) => q !== '|').join(' ').replace(/^(?:now |and |then )*(?:add |give me |i want )?(?:a |an )?/, '');
  const lay = (from, all, extra = []) => {
    const { ops, more: next } = single(all, from, full && !instead); if (!ops.length && next.length) return { ...none, more: next };
    let base = from; if (instead && ops.length === 1 && ops[0].op === 'add') { const gone = from.parts.filter((x) => added.includes(x.id)); if (gone.length === 1 && !/^(?:add|also|and|another)\b/.test(p)) base = { ...from, gone, parts: from.parts.filter((x) => x !== gone[0]), last: from.parts.filter((x) => x !== gone[0]).at(-1)?.id ?? null }; }
    const r = perform(base, ops), rest = extra.filter((x) => SONG.includes(x.kind)); let st = r.state, more = []; if (rest.length) { const a = apply(st, rest); st = a.state; more = a.said; }
    if (!r.touched.length && !r.said.length && !more.length) return { ...none, missing: r.missing || 'that' };
    const kinds = new Set(ops.map((o) => o.op)); return { state: st, said: [...r.said, ...more], touched: r.touched, more: next, how: kinds.size === 1 ? [...kinds][0] : 'mixed', added: r.state.parts.filter((x) => !from.parts.some((y) => y.id === x.id)).map((x) => x.id), missing: r.missing };
  };
  const mood = (x) => { const a = apply(s, x); return { state: a.state, said: a.said, touched: [], how: 'song', added: [] }; }, fit = (st, x = {}) => lay(s, [{ ...suits(st.feel, x), words: word }]);
  if (!read.ops.length && !music.length && read.commands.length) return { ...none, cmd: read.commands[0] };
  // "Something soft and low" names no sound, so one that suits is chosen for her. Only ever one.
  const named = read.ops.some((o) => o.kind || o.op !== 'change'), loose = Object.keys(read.traits?.set || {}).length > 0, wants = WANTS.test(p), steer = STEER.test(p) && !wants;
  if (read.ops.length && !(wants && !named && loose)) return lay(s, read.ops, music);
  if (some && music.length && (steer || !read.unknown.length) && !wants) return mood(music);
  if (music.some((x) => SONG.includes(x.kind)) && !music.some((x) => x.feel) && !read.unknown.length) return some || music.some((x) => x.kind === 'bpm') ? mood(music) : { ...none, early: true };
  const felt = music.filter((x) => !SONG.includes(x.kind)); if (!read.unknown.length && (felt.length || loose)) return fit(apply(s, felt).state, read.traits?.set);
  return { ...none, lost: t, unknown: read.unknown, w: read.w, steer: steer && some, felt };
}

// Runs until something needs the app itself (undo, play, keep); the rest of the words come back to be carried on with after that.
export function act(text, state, { added = [], full = false } = {}) {
  const v = vocal(text, state); if (!v) return follow(sung(text, state), state, added, full); if (v.op === 'say') return follow(v.text, state, added, full);
  const out = v.pre ? follow(sung(v.pre, state), state, added, full) : { state, said: [], touched: [], hows: [], added: [], lost: [], praise: 0, more: [], missing: null, early: false, cmd: null, rest: '', n: 0 }; out.n++;
  if (out.cmd) { out.rest = [out.rest, text.slice(text.toLowerCase().indexOf(v.pre.toLowerCase()) + v.pre.length).replace(/^[\s,.;!?]+(?:and then |then |and |also )?/i, '')].filter(Boolean).join('. '); return out; }
  if (v.op === 'open') return { ...out, cmd: 'words', voice: v.v }; const r = sing(out.state, v); if (!r.part) return out;
  return { ...out, lost: [], missing: null, state: r.state, said: [...out.said, v.op !== 'add' && out.state.parts.some((p) => p.id === r.part.id && p.lyric !== r.part.lyric) ? 'the words' : labelOf(r.part)], touched: [...new Set([...out.touched, r.part.id])], hows: [...out.hows, v.op === 'add' ? 'add' : 'change'], added: v.op === 'add' ? [r.part.id] : out.added };
}
// Once there is a vocal, "the lyrics", "the words" and "the rap" all mean it.
const sung = (t, s) => (s.parts.some((p) => p.kind === 'vocal') ? t.replace(/\b(the|her|his|my|that|those|these) (?:lyrics?|words|rap|rapper|robot|verse|singing)\b(?! (?:beat|drums?|pad))/gi, '$1 vocal') : t);
function follow(text, state, added, full = false) {
  const list = clauses(text, state), out = { state, said: [], touched: [], hows: [], added: [], lost: [], praise: 0, more: [], missing: null, early: false, cmd: null, rest: '', n: list.length };
  for (let i = 0; i < list.length; i++) {
    const r = one(list[i], out.state, i ? out.added : added, full || (out.added.length > 0 && !OWN.test(list[i]))); if (r.praise) { out.praise++; continue; }
    if (r.cmd) { if (r.cmd === 'undo' && out.added.length + out.said.length) { Object.assign(out, { state, said: [], touched: [], hows: [], added: [] }); continue; } out.cmd = r.cmd; out.ids = r.ids; out.rest = list.slice(i + 1).join('. '); break; }
    if (r.more) out.more.push(...r.more); if (r.lost) { out.lost.push(r); continue; } if (r.more?.length && !r.touched.length && !r.said.length) continue; if (r.early) { out.early = true; continue; } if (r.missing && !r.said.length) { out.missing = r.missing; continue; }
    out.state = r.state; out.said.push(...r.said); out.touched.push(...r.touched); out.hows.push(r.how); if (r.added?.length) out.added = r.added;
  }
  out.said = [...new Set(out.said)]; out.touched = [...new Set(out.touched)].filter((id) => out.state.parts.some((p) => p.id === id)); return out;
}

// How much of what was said makes sense. Used to choose between different hearings of the same words.
const seen = new Map();
export function sense(text, state) {
  if (vocal(text, state)) return 1.7; text = sung(text, state); const key = text.toLowerCase(); let m = seen.get(state); if (!m) { seen.clear(); seen.set(state, m = new Map()); } if (m.has(key)) return m.get(key);
  let s = state, good = 0, own = 0, odd = 0, n = 0, dull = 0; for (const c of clauses(text, state)) { const t = cheer(c); if (praise(t)) { dull++; continue; } const lone = isolated(t, s); if (lone?.cmd) { n += t.split(' ').length; good++; own++; continue; } const r = understand(t, s), hits = r.ops.length + r.commands.length + r.intents.length; n += Math.max(1, r.w.length); odd += r.unknown.length; own += r.ops.filter((o) => o.kind || o.op === 'genre').length; good += hits ? 1 : -0.6; if (r.ops.length && s.parts.length < 40) s = perform(s, r.ops).state; }
  const v = n ? (good > 0 ? 1 : -0.6) + Math.min(own, 4) * 0.12 - odd / n * 1.1 - (good > 0 && n < 2 ? 0.05 : 0) - (good < 0 ? 0.1 : 0) + Math.min(n - odd, 14) * 0.03 : dull ? 0.6 : -0.6; m.set(key, v); return v;
}

export const clearest = (all, state) => choose(all, state, sense);

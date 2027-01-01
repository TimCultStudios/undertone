// "Sing hold me closer in a deep voice." Finds the words to be sung in what she said, and who should sing them. The words
// are hers, so nothing in them is ever taken for an instruction: "sing stop the music" sings it.
import { add } from './parts.js';
import { ACCENTS, tidyWords, voiceOf } from '../music/vocal.js';
import { clamp } from '../music/theory.js';

const KIND = [['natural', /^(?:natural|naturally|naturalistic|realistic|human|humanlike|lifelike)$/], ['robot', /^(?:robots?|robotic|vocoder|android|computer|autotuned?|auto-tuned?|cyborg)$/], ['choir', /^(?:choirs?|choral|gospel|crowd|group|harmonies|harmony|chorus)$/], ['whisper', /^(?:whisper|whispers|whispery|whispered|whispering|whisperer)$/], ['rap', /^(?:rap|raps|rapper|rapping|rapped|mc)$/], ['spoken', /^(?:spoken|speaking|talking|speech|narrator|announcer|narration)$/], ['child', /^(?:child|childs|children|childrens|kid|kids|childlike)$/],
  ['deep', /^(?:deep|deeper|low|baritone|gravelly)$/], ['high', /^(?:high|soprano|falsetto|chipmunk|squeaky)$/], ['soft', /^(?:soft|softly|breathy|gentle|gently|airy|tender|quiet|intimate|husky)$/]], STRONG = new Set(['natural', 'robot', 'choir', 'whisper', 'rap', 'spoken', 'child']);
const HIM = /^(?:man|mans|male|men|mens|guy|guys|bloke|blokes|masculine|dude|boy|boys)$/, HER = /^(?:woman|womans|female|women|womens|girl|girls|lady|ladys|feminine|diva|chick)$/, NOUN = /^(?:voices?|vocals?|singers?|singing|accent|vocalist|tone|style|person|someone|somebody)$/;
const LAND = { australian: 'australian', aussie: 'australian', british: 'british', english: 'british', american: 'american', irish: 'irish', indian: 'indian', 'south african': 'south african', scottish: 'scottish' };
const TRAIT = { loud: { loud: 0.5 }, big: { loud: 0.5 }, distant: { far: 0.7 }, echoey: { far: 0.7 }, far: { far: 0.7 }, faraway: { far: 0.7 }, slow: { pace: -1 }, slowly: { pace: -1 }, fast: { pace: 1 }, quick: { pace: 1 }, bright: { bright: 0.5 }, dark: { bright: -0.5 }, warm: { bright: -0.3 } };
const SMALL = new Set('a an the in with as by like of my some and but or very really quite kind sort little bit more nice old young big sounding away word sad happy beautiful pretty real type cool lead main backing background solo same different another one'.split(' '));
// Who: the kind of voice, whether it is a man or a woman, and where they are from. Null unless the words are all about a voice.
export function readVoice(text, loose = false) {
  let t = ` ${text.toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/[^a-z\- ]+/g, ' ').replace(/little (?:girl|boy|kid)/g, 'child').replace(/auto tuned?/g, 'autotune').replace(/\s+/g, ' ').trim()} `; const o = { voice: null, accent: null, male: null, airy: false, set: {} }; let noun = false, odd = 0, who = false;
  for (const [k, v] of Object.entries(LAND)) if (t.includes(` ${k} `)) { o.accent = v; t = t.replace(` ${k} `, ' '); break; }
  const kinds = []; for (const w of t.trim().split(' ').filter(Boolean)) { const k = KIND.find(([, r]) => r.test(w)); if (k) kinds.push(k[0]); else if (HIM.test(w)) { o.male = true; who = true; } else if (HER.test(w)) { o.male = false; who = true; } else if (NOUN.test(w)) noun = true; else if (TRAIT[w]) Object.assign(o.set, TRAIT[w]); else if (!SMALL.has(w)) odd++; }
  if (!kinds.length && / real /.test(t) && (noun || who)) kinds.push('natural'); const main = kinds.find((k) => STRONG.has(k) && k !== 'natural') || (kinds.includes('natural') ? 'natural' : kinds[0]) || null; if (kinds.includes('soft') && main !== 'soft') o.airy = true;
  o.voice = main || (who ? (o.male ? 'man' : 'woman') : null); if (main === 'natural') { if (kinds.includes('soft') && !o.male) { o.voice = 'naturalclose'; o.airy = false; } else if (o.male || (kinds.includes('deep') && o.male == null)) { o.voice = 'naturalman'; o.male = null; } if (kinds.includes('deep')) o.set.high = -0.4; if (kinds.includes('high')) o.set.high = 0.5; } if (!main || main === 'child') o.male = null; o.noun = noun; o.sure = noun || who || STRONG.has(main) || !!o.accent; return odd > (loose ? 1 : 0) || !(o.voice || o.accent || noun) ? null : o;
}
// "... in a deep voice" at the end is about the singer. "... like a child" could well be her lyric, so it is left in.
function tail(text) {
  const near = [...text.matchAll(/[, ]+(in|with|using|as|by|like)\s+(?=\S)/gi)].reverse();
  for (const m of near) { const rest = text.slice(m.index + m[0].length), v = rest.split(/\s+/).length < 9 && readVoice(rest); if (!v || !(v.noun || v.accent || (/^(?:as|by)$/i.test(m[1]) && v.sure) || (/^in$/i.test(m[1]) && v.voice === 'whisper'))) continue; if (/^(?:in|with|like)$/i.test(m[1]) && !v.voice && !v.accent && !Object.keys(v.set).length) continue; const more = tail(text.slice(0, m.index).replace(/[, ]+$/, '')); return { lyric: more.lyric, v: more.v ? join(more.v, v) : v }; }
  return { lyric: text, v: null };
}
const join = (...vs) => { const o = { voice: null, accent: null, male: null, airy: false, set: {} }; for (const v of vs) if (v) { if (v.voice) { o.voice = v.voice; o.male = v.male; } else if (v.male != null) o.male = v.male; if (v.accent) o.accent = v.accent; o.airy ||= v.airy; Object.assign(o.set, v.set); } return o; };
const words = (x) => tidyWords(x.replace(/^[\s:,.-]+/, '')).replace(/[\s,.;:]+$/, '');

const ASK = "(?:(?:please|now|and|then|also|okay|ok|so|um|uh|yeah|can you|could you|can we|i want you to|i'd like you to|let's|i want (?:it|her|him|them|someone|somebody|a voice|a vocal) to|i'd like (?:it|her|him|them|someone) to|(?:get|have|make|let) (?:it|her|him|them|someone|somebody|the (?:vocals?|voice|singer|robot|choir|woman|man))(?: to)?)[, ]+)*", DO = { sing: null, say: 'spoken', speak: 'spoken', whisper: 'whisper', rap: 'rap', chant: 'choir' };
const SING = new RegExp(`^${ASK}(sing|say|speak|whisper|rap|chant)(?: the (?:words|lyrics|line))?[:, ]+(.+)$`, 'i'), HAVE = /\b(?:get|have|make|let|want|like) (?:it|her|him|them|the (?:vocals?|voice|singer|robot|choir|woman|man))\b/i;
const WITH = /^(.{0,70}?)\b(singing|saying|rapping|whispering|chanting|repeating|speaking|going|(?:that|who) (?:says?|sings?|goes|raps?|whispers?)|(?:with|and) the (?:words|lyrics)|with lyrics|where (?:she|he|they|it) (?:sings?|says?))[:, ]+(.+)$/i;
const THESE = /^(?:(?:please|now|and|then|can you|could you) )*(?:add|put in|use|insert|include)?\s*(?:the |these |this |some |my )?(?:words|lyrics|lyric|line)(?: are| is)?(?::\s*|\s+)(.+)$/i, FIRST = new RegExp(`^(?:now |and |then )*(?:in|with|as|like) (.{2,50}?)[, ]+(sing|say|speak|whisper|rap|chant)[:, ]+(.+)$`, 'i');
const SWAP = /^(?:(?:please|now|and|then|can you|could you|no) |no, )*(?:(?:change|make|swap|switch|turn) (?:the |her |his |my |those |these )?(?:words|lyrics|lyric|line)(?: (?:of|in|on) the (?:vocals?|voice|song))? (?:to|into|say|for)|(?:the )?(?:words|lyrics) should (?:be|say))[:, ]+(.+)$/i;
const TURN = /^(?:(?:please|now|and|then|can you|could you|no) |no, )*(?:(?:make|turn|change|switch|sing|say|rap|put|give|have|do|try|swap) (it|that|this|her|him|them|the (?:vocals?|voices?|singers?|singing|words|lyrics|rap|rapper|choir|robot))|(?:try|use)|(?=in |as ))\s*((?:(?:to|into|in|with|as|be|sung|by|like|for|sound|sounds|sounding|again)\s+)*)(.+)$/i;
const NOT = /^(?:it|that|this|them|again|along|up|a (?:song|tune|melody|line)|the (?:song|tune|melody|line|bass ?line)|beats?\b.*|drums?\b.*|music|style|song)$/i, EMPTY = /^(?:something|some words|some lyrics|words|lyrics|my words|my lyrics|these words|this)$/i;
const OPEN = /^(?:(?:please|now|and|then|okay|can you|could you|can we|can i|i want to|i'd like to|let's|i want|i need|i'd like|give me|add|make|create|open|write|show|put in|have|record|do|another|new|some|the|a|an|my) )*(?:(.{2,40}?) )?(vocals?|voices?|lyrics|words|vocal creator|vocals creator|voice creator|vocals? (?:tab|panel)|lyrics? (?:tab|panel)|rap)$/i;
const LESS = /^(?:it |that |this )?(a (?:bit|little|lot) )?(louder|softer|quieter|higher|lower|faster|slower|brighter|darker|closer|further away)$/i, REACH = /^(?:please |now |can you |could you |okay |and )*(?:add|make|create|open|write|give|want|need|i |put|do|have|record|another|new|let's|show|vocals? creator|voice creator|vocals? (?:tab|panel))/i;

const sung = (s) => s.parts.filter((p) => p.kind === 'vocal'), latest = (s) => s.parts.find((p) => p.id === s.last);
function whole(t, s) {
  let m; const have = sung(s), last = latest(s)?.kind === 'vocal' ? latest(s) : null, mine = last || have.at(-1) || null;
  if ((m = t.match(SWAP)) && mine) { const { lyric, v } = tail(m[1]), w = words(lyric); return w ? { op: 'words', id: mine.id, lyric: w, v: join(v) } : null; }
  if ((m = t.match(FIRST))) { const v = readVoice(m[1]); if (v) { const w = words(m[3]); if (w && !NOT.test(w)) return { op: 'add', lyric: w, v: join({ voice: DO[m[2].toLowerCase()] }, v) }; if (w && mine) return { op: 'voice', id: mine.id, v: join(v) }; } }
  if (mine && (m = t.match(TURN)) && (last || /^the /i.test(m[1] || ''))) { const v = readVoice(m[3]); if (v && v.sure && (v.voice || v.accent)) return { op: 'voice', id: mine.id, v: join(v) }; }
  if ((m = t.match(SING))) {
    const how = m[1].toLowerCase(), less = m[2].trim().match(LESS); if (less && mine) return { op: 'say', text: `make the vocal ${less[1] || ''}${less[2]}` }; if (less) return null;
    const { lyric, v } = tail(m[2]), w = words(lyric); if (EMPTY.test(w) && !/^this$/i.test(w)) return { op: 'open', v: join({ voice: DO[how] }, v) }; if (!w || NOT.test(w)) return (v && mine) ? { op: 'voice', id: mine.id, v: join(v) } : null;
    // "Make her sing something else" is the same singer with new words. "Sing ..." is a new one.
    const said = t.slice(0, t.length - m[2].length), who = said.match(/the (robot|choir|woman|man)\b/i); return HAVE.test(said) && last ? { op: 'words', id: last.id, lyric: w, v: join(v) } : { op: 'add', lyric: w, v: join({ voice: DO[how] }, who && readVoice(who[1]), v) };
  }
  if ((m = t.match(WITH))) {
    const a = m[1].replace(/^(?:(?:please|now|and|then|okay|ok|so|can you|could you|can we|can i|i want|i need|i'd like|let's|give me|add|make|create|bring in|put in|have|get|hear) )+/i, '').replace(/^(?:me |in |have )/i, '').trim(), v = readVoice(a, true), talk = /say|speak/i.test(m[2]), goes = /^going$/i.test(m[2]);
    if (v && (v.noun || v.sure) && !(goes && !v.noun && !v.voice)) { const { lyric, v: after } = tail(m[3]), w = words(lyric); if (w) return { op: 'add', lyric: w, v: join({ voice: /rap/i.test(m[2]) ? 'rap' : /whisper/i.test(m[2]) ? 'whisper' : talk && !/vocal|sing|choir/i.test(a) ? 'spoken' : null }, v.voice === 'man' || v.voice === 'woman' ? (talk && !/vocal|sing/i.test(a) || /rap|whisper/i.test(m[2]) ? { male: v.voice === 'man', accent: v.accent, airy: v.airy, set: v.set } : v) : v, after) }; }
  }
  if ((m = t.match(THESE)) && /^(?:(?:please|now|and|then|can you|could you) )*(?:add|put in|use|insert|include|(?:the |my )?(?:words|lyrics) (?:are|is)|(?:words|lyrics):)/i.test(t)) { const { lyric, v } = tail(m[1]), w = words(lyric); if (w && !/^(?:louder|softer|quieter|higher|lower|faster|slower|out|off|back|please|to it|in|here|over (?:the )?top|on top)$/i.test(w)) return { op: 'add', lyric: w, v: join(v) }; if (/^(?:please|to it|in|here|over (?:the )?top|on top)$/i.test(w)) return { op: 'open', v: join(v) }; }
  // Asked for words without saying any: somewhere to write them.
  if ((m = t.replace(/ (?:please|to it|here|over (?:the )?top|on top)$/i, '').match(OPEN)) && REACH.test(t)) { const v = m[1] ? readVoice(m[1]) : null; if (!m[1] || v) { if (!v && /^voices?$/i.test(m[2])) return null; return { op: 'open', v: join(/^rap$/i.test(m[2]) ? { voice: 'rap' } : null, v) }; } }
  return null;
}
// What came before the words is an ordinary request, and is done first: "a soft piano, then sing hold me closer".
export function vocal(text, s) {
  const t = text.replace(/[’‘]/g, "'").replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!?,;\s]+$/, ''); if (!t) return null; const r = whole(t, s); if (r) return { pre: '', ...r };
  for (const m of t.matchAll(/(?:[,.;!?]+\s+(?:and then |then |and |also )?|\s+(?:and then|then|and|also)\s+)/gi)) { const w = whole(t.slice(m.index + m[0].length), s); if (w && w.op !== 'open') return { pre: t.slice(0, m.index), ...w }; } return null;
}

// The first few words are its name on the screen.
export const named = (lyric) => { const w = lyric.replace(/\s+/g, ' ').split(' '), few = []; for (const x of w) { if (few.length && (few.length > 4 || few.join(' ').length + x.length > 26)) break; few.push(x); } const t = few.join(' ').slice(0, 34).replace(/[,.;:\-]+$/, ''); return `“${t}${few.length < w.length ? '…' : ''}”`; };
// "Make it more natural" keeps a man a man.
export const suits = (v, p) => (v.voice === 'natural' && v.male == null && p && voiceOf(p).male ? { ...v, voice: 'naturalman' } : v);
export const MOODS = ['voice', 'accent', 'male', 'airy'];
// Puts it in the song, or changes the one that is there. Gives back the song and the part.
export function sing(s, o) {
  const v = suits(o.v || {}, o.op === 'add' ? null : s.parts.find((x) => x.id === o.id)); let st, p;
  if (o.op === 'add') { st = { ...s, parts: s.parts.map((x) => ({ ...x })), feel: { ...s.feel } }; p = add(st, { op: 'add', kind: 'vocal', inst: 'sing', set: v.set || {}, by: {}, words: named(o.lyric) }); Object.assign(p, { lyric: o.lyric, voice: v.voice || 'woman', accent: v.accent || null, male: v.male ?? null, airy: !!v.airy }); return { state: st, part: p }; }
  st = { ...s, parts: s.parts.map((x) => (x.id === o.id ? { ...x, off: false } : x)), last: o.id }; p = st.parts.find((x) => x.id === o.id); if (!p) return { state: s, part: null };
  if (o.lyric) { p.lyric = o.lyric; p.words = named(o.lyric); } if (v.voice) { p.voice = v.voice; p.male = v.male ?? null; p.airy = !!v.airy; if (v.accent === undefined) p.accent = null; } else { if (v.male != null) p.male = v.male; if (v.airy) p.airy = true; } if (v.accent) p.accent = v.accent; for (const [k, x] of Object.entries(v.set || {})) p[k] = clamp(x, -1, 1); return { state: st, part: p };
}
export { ACCENTS };

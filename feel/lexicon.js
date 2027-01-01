// Words about the whole song: its feeling, its pace, its chords, and plain orders. Sounds are read in parts.js.
// `read` turns words into a list of intents and `apply` lays them over the song. Both are pure.
import { AXES, FEELINGS } from './feelings.js';
import { STYLES } from '../music/styles.js';
import { QUALITIES, clamp, mod } from '../music/theory.js';

const W = {}; // word or phrase -> intent
const put = (words, make) => words.split('|').forEach((w) => { W[w.trim()] = typeof make === 'function' ? make(w.trim()) : make; });
const toward = (name, amount = 0.78) => ({ kind: 'toward', feel: FEELINGS[name], name, amount });
const image = (amount, feel, extra) => ({ kind: 'toward', feel: Object.fromEntries(Object.entries(feel).map(([k, v]) => [k, v / 100])), amount, ...extra });
const nudge = (d, say) => ({ kind: 'nudge', d: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v / 100])), say });

// --- feelings by their everyday names
put('grief|grieving|mourning|funeral|mourn', toward('grief', 0.88)); put('longing|yearning|yearn|ache|aching|missing|miss|miss you', toward('longing')); put('sad|sadness|sadder|sorrow|crying|cry|tears|melancholy|melancholic|blue|wistful|rainy day', toward('melancholy')); put('lonely|loneliness|alone|isolated|abandoned|lonesome', toward('loneliness', 0.85));
put('heartbreak|heartbroken|broken|devastated|breakup|break up', toward('heartbreak', 0.85)); put('regret|sorry|guilt|guilty|ashamed|shame', toward('regret')); put('nostalgia|nostalgic|memory|memories|childhood|remember|remembering|old photos|bittersweet', toward('nostalgia')); put('tender|tenderness|gentle|gently|delicate|fragile|vulnerable|soft|softly', toward('tenderness', 0.66));
put('love|loving|in love|loved|adore|romantic|affection', toward('love')); put('grateful|gratitude|thankful|blessed', toward('gratitude')); put('cosy|cozy|comfort|comforting|safe|snug|blanket|hug|cuddle|held|home', toward('comfort')); put('calm|calmer|calming|relaxed|relaxing|peace|peaceful|quiet mind|chill|chilled|breathe|mellow|easy', toward('calm')); put('serene|serenity|meditation|meditative|floating|float|weightless|zen', toward('serenity', 0.85)); put('relief|relieved|exhale|letting go', toward('relief'));
put('hope|hopeful|hoping|optimistic|healing|heal|sunrise|dawn|new beginning', toward('hope')); put('happy|happiness|happier|joy|joyful|joyous|cheerful|sunny|smile|smiling|laughing|laughter', toward('joy')); put('playful|silly|cheeky|bouncy|fun|quirky', toward('playfulness')); put('wonder|magical|magic|sparkly|stars|starlight|starry|enchanted|twinkle', toward('wonder', 0.82)); put('awe|sacred|holy|heavenly|heaven|divine|cathedral|church|mountains|galaxy|cosmic|space travel', toward('awe', 0.85));
put('triumph|triumphant|victory|victorious|glorious|heroic|anthem|anthemic', toward('triumph', 0.88)); put('brave|courage|courageous|determined|defiant|resilient', toward('courage')); put('free|freedom|flying|fly|running free|open road|driving|road trip', toward('freedom', 0.82)); put('excited|exciting|excitement|electric|euphoric|euphoria|ecstatic|party|celebrate|celebration|butterflies', toward('excitement', 0.85)); put('sexy|sensual|desire|lust|seductive|sultry|velvet|velvety|smoky|intimate', toward('desire', 0.8)); put('mysterious|mystery|secret|secrets|strange|weird|curious|foggy|fog|mist|misty', toward('mystery', 0.8));
put('uneasy|unease|nervous|anxious|anxiety|worried|worry|tense|unsettled|unsettling|suspense|suspenseful|on edge', toward('unease', 0.82)); put('dread|horror|terrifying|terrified|scared|scary|afraid|fear|nightmare|ominous|sinister|evil|haunted|haunting|creepy|eerie', toward('dread', 0.85)); put('angry|anger|rage|furious|fury|aggressive|violent|hate|pissed off|mad', toward('anger', 0.9)); put('restless|agitated|impatient|itchy|pacing|insomnia', toward('restlessness', 0.82)); put('chaos|chaotic|crazy|insane|frantic|manic|overwhelmed|overwhelming', toward('chaos', 0.85)); put('numb|empty|emptiness|hollow|blank|void|nothingness', toward('numbness', 0.86)); put('tired|exhausted|weary|drained|sleepy|worn out', toward('exhaustion', 0.8)); put('mischief|mischievous|sneaky|naughty', toward('mischief')); put('confident|swagger|cool|strut|badass|powerful|strong|power', toward('confidence')); put('dream|dreamy|dreaming|dreamlike|surreal|clouds|cloud|hazy|underwater|drifting', toward('dreaminess', 0.82)); put('innocent|innocence|baby|newborn|child|kids|pure|toy', toward('innocence', 0.8));

// --- pictures
put('ocean|sea|waves|the beach|beach|tide', { ...image(0.66, { energy: 22, space: 90, pulse: 10, warmth: 52, full: 48 }), air: 'ocean' }); put('rain|raining|rainy', { ...image(0.6, { light: 32, energy: 16, space: 52, pulse: 12, warmth: 58 }), air: 'rain' }); put('storm|thunder|stormy|lightning|hurricane', { ...image(0.8, { light: 10, energy: 82, space: 84, tension: 82, full: 82, grit: 44, pulse: 48 }), air: 'rain' });
put('night|midnight|nighttime|at night|late night|moon|moonlight|moonlit', image(0.6, { light: 20, energy: 16, space: 74, pulse: 14 })); put('crickets|summer night|campfire night', { ...image(0.55, { light: 46, energy: 14, warmth: 78, space: 62 }), air: 'night' }); put('fire|campfire|fireplace|bonfire|embers|candle|candlelight', { ...image(0.62, { warmth: 95, light: 46, energy: 20, space: 30, pulse: 14 }), air: 'fire' }); put('wind|windy|breeze|desert|dust', { ...image(0.6, { space: 90, full: 24, energy: 20, warmth: 40, pulse: 8 }), air: 'wind' });
put('winter|snow|snowing|ice|icy|frozen|frost|frosty', image(0.74, { warmth: 8, space: 78, energy: 12, light: 48, full: 28, pulse: 6 })); put('summer|sunshine|sunlight|sun|golden hour|golden|honey|afternoon', image(0.68, { light: 82, warmth: 90, energy: 36, tension: 10 })); put('autumn|leaves|sunset|dusk|twilight|evening', image(0.62, { light: 46, warmth: 80, energy: 20, tension: 34 })); put('spring|morning|garden|flowers|birds|meadow', image(0.6, { light: 82, warmth: 70, energy: 34, tension: 8, full: 34 }));
put('forest|trees|woods|river|stream|lake', image(0.55, { warmth: 82, space: 62, energy: 20, grit: 14, light: 54 })); put('city|neon|streetlights|traffic|taxi', image(0.55, { light: 34, energy: 50, pulse: 60, warmth: 42, grit: 36 })); put('hospital|corridor|fluorescent|waiting room', image(0.8, { light: 26, warmth: 6, energy: 8, space: 66, tension: 66, full: 12, pulse: 3 })); put('train|walking|walk|heartbeat|footsteps', image(0.6, { pulse: 46, energy: 38 })); put('kitchen|grandmother|grandma|nan|nanna|christmas', image(0.68, { warmth: 95, light: 68, space: 22, energy: 24, tension: 14 })); put('goodbye|farewell|leaving|gone|lost|ghost|death|dying|passed away', image(0.72, { light: 18, energy: 14, tension: 62, space: 68, full: 28, pulse: 5 }));

// --- plain directions. These move from wherever the song already is.
put('dark|darker|black|gloomy|shadow|shadows|moody|moodier|deeper|deep', nudge({ light: -26, warmth: -3 }, 'darker')); put('bright|brighter|light|lighter|uplifting|lift it', nudge({ light: 26, tension: -8 }, 'brighter')); put('warm|warmer|wooden|earthy|organic|rounder|cosier', nudge({ warmth: 28 }, 'warmer')); put('cold|colder|cooler|glassy|metallic|crystal|icier', nudge({ warmth: -30 }, 'colder')); put('big|bigger|huge|massive|epic|grand|wide|wider|open|spacious|vast|cinematic feel|echo|echoey|reverb|far away|distant', nudge({ space: 26, full: 12 }, 'bigger')); put('small|smaller|close|closer|dry|drier|nearer|whisper|whispered', nudge({ space: -30, full: -8 }, 'closer'));
put('fuller|full|lush|lusher|rich|richer|thicker|layers|more layers|everything', nudge({ full: 28 }, 'fuller')); put('sparse|sparser|minimal|simple|simpler|bare|thinner|thin|less busy|empty it|emptier|cleaner space', nudge({ full: -30, pulse: -6 }, 'barer')); put('tension|tenser|dissonant|darker chords|uneasier|unresolved|bitter', nudge({ tension: 30 }, 'more unresolved')); put('resolve|resolved|settle|settled|sweeter|sweet|consonant|kinder', nudge({ tension: -30, light: 6 }, 'more settled')); put('dirty|dirtier|gritty|grit|distorted|crunchy|dusty|rough|raw|vintage|old|worn|tape|fuzzy', nudge({ grit: 36 }, 'rougher')); put('clean|cleaner|polished|crisp|clear|clearer', nudge({ grit: -36 }, 'cleaner'));
put('energy|energetic|intense|intensity|harder|louder|stronger|lively|livelier|alive|urgent', nudge({ energy: 26, pulse: 12, full: 8 }, 'more alive')); put('still|stiller|quiet|quieter|softer|gentler|less intense|slow down a bit|subtle', nudge({ energy: -26, pulse: -14, full: -6 }, 'stiller')); put('groove|groovy|groovier|rhythm|rhythmic|dance|dancing|danceable|move|bounce|funky|driving beat', nudge({ pulse: 34, energy: 12 }, 'more groove')); put('floaty|floatier|loose|free time|no rhythm|drift', nudge({ pulse: -40, energy: -10, space: 10 }, 'floating'));

// --- pieces that are a mood more than a beat
const style = (name) => ({ kind: 'toward', feel: STYLES[name].feel, name, amount: 0.8 });
put('lullaby|lullabies|bedtime|cradle|nursery', style('lullaby')); put('cinematic|film|movie|film score|soundtrack|score|trailer', style('cinematic')); put('ambient|brian eno|eno|soundscape', style('ambient')); put('ballad|slow song|torch song', style('ballad')); put('hymn|hallelujah', style('gospel'));

// --- commands
const cmd = (name) => ({ kind: 'cmd', name });
put('faster|speed up|quicker|pick it up|speed it up', { kind: 'speed', by: 1.12 }); put('slower|slow it down|slow down|slow|bring it down', { kind: 'speed', by: 0.88 }); put('half time|half speed', { kind: 'speed', by: 0.5 }); put('double time', { kind: 'speed', by: 2 });
put('higher|up a bit|up a key|key up|raise it', { kind: 'key', by: 2 }); put('lower|down a key|key down', { kind: 'key', by: -2 }); put('minor|make it minor', { kind: 'mode', name: 'minor' }); put('major|make it major', { kind: 'mode', name: 'major' });
put('build|build it|build up|build it up|grow|climb|bigger and bigger', { kind: 'lift', to: 1 }); put('drop it|the drop|let it drop|drop', { kind: 'drop' });
put('bring everything back|everyone in|all in|everything back in', cmd('all'));
put('different chords|new chords|change the chords|change chords|other chords|try something else|something else|something different|surprise me|another one', { kind: 'turn' });
put('go back|undo|undo that|not that|no go back|take that back|previous', cmd('undo')); put('keep that|keep it|keep this|save that|save it|save this|that\'s it|that\'s the one|remember this', cmd('keep')); put('export|export it|export this|export that|export the song|export this song|export the track|export the piece|export the whole song|export everything|export the sounds|export each sound|export all the sounds|export the stems|export stems|bounce it|bounce the song|bounce the track', cmd('export')); put('timeline|the timeline|open timeline|open the timeline|show timeline|show the timeline|show me the timeline|open it on a timeline|put it on a timeline|go to the timeline', cmd('timeline')); put('dictionary|the dictionary|open dictionary|open the dictionary|show dictionary|show the dictionary|show me the dictionary|open the sounds|show me the sounds', cmd('book')); put('close dictionary|close the dictionary|shut the dictionary|hide the dictionary', cmd('unbook')); put('bars|show bars|show me bars|show the bars|show me the bars|in bars|show it in bars|switch to bars|view in bars|bar view|bars view', cmd('bars')); put('minutes|show minutes|show me minutes|show the minutes|in minutes|show it in minutes|switch to minutes|view in minutes|show time|show the time', cmd('minutes')); put('close timeline|close the timeline|leave the timeline|go back to live|play live', cmd('live')); put('stop|stop it|silence|pause|stop the music', cmd('stop')); put('start again|start over|new song|clear it|clear everything|clear all|begin again|fresh start|from scratch|blank|remove everything|take everything out|delete everything', cmd('new')); put('play|start|go|play it', cmd('play')); 

const LONGEST = Math.max(...Object.keys(W).map((w) => w.split(' ').length));
const NOT = new Set(['not', 'no', "don't", 'dont', 'without', 'never', 'lose', 'kill', 'remove', 'mute', 'less', "isn't", 'fewer']), AWAY = new Set(['away', 'out', 'off']), VERY = new Set(['very', 'really', 'super', 'way', 'much', 'so', 'extremely', 'completely', 'totally', 'proper', 'lot']), BIT = new Set(['bit', 'slightly', 'little', 'touch', 'kind', 'kinda', 'sort', 'almost', 'hint']);
const STOP = new Set('a an and the it is its it\'s i i\'m im me my we you your he she they them this that these those to of for in on at by with from like as be been was were are am do does did can could would should want wants wanna need make makes made give gives get got let lets let\'s put add have has had more some something thing things sound sounds sounding feel feels feeling bit little kind kinda sort maybe just really very so too also then now okay ok yeah yes um uh oh ah hmm mm please again when where what how all one two three four up down but or if into about bring sing song music play playing turn change'.split(' '));

// The recogniser writes what it hears, not what a musician means.
export function tidy(text) {
  return text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?;:"“”…]+/g, ' ').replace(/\b(?:meg|mega|make) a (darker|dark a|dhaka|brighter|warmer|colder|softer|sadder|slower|faster|louder|quieter|bigger|smaller|lighter|disco)\b/g, 'make it $1').replace(/\b(?:mega )?dhaka\b|\bdark a\b/g, 'darker')
    .replace(/\b([a-g])\s*(?:minus|miner|mine|min)(?=\d|\b)\s*/g, '$1 minor ').replace(/\binter\s*([a-g])\b/g, 'into $1').replace(/\binter\b/g, 'into').replace(/\bbus(?:es)?\b/g, 'bars').replace(/\b(maj)\b/g, 'major')
    .replace(/\b(minor|major|maj)(7|9)\b/g, '$1 $2').replace(/\b([a-g])(7|9)\b/g, '$1 $2').replace(/\bseven(?:th)?\b/g, '7').replace(/\bnin(?:e|th)\b/g, '9').replace(/\b(\d) bar\b/g, '$1 bars')
    .replace(/\b(one|won) bars?\b/g, '1 bars').replace(/\b(two|to|too) bars?\b/g, '2 bars').replace(/\bthree bars?\b/g, '3 bars').replace(/\b(four|for) bars?\b/g, '4 bars').replace(/\bdisco[\s-]?(y|e|ey|ish)\b/g, 'disco').replace(/\s+/g, ' ').trim();
}
const ROOT = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function chordFrom(w, i, inList) {
  const L = w[i]; if (!(L in ROOT)) return null;
  let j = i + 1, root = ROOT[L], q = '', named = false;
  if (w[j] === 'flat') { root--; j++; named = true; } else if (w[j] === 'sharp') { root++; j++; named = true; }
  if (['minor', 'm'].includes(w[j])) { q = 'm'; j++; named = true; } else if (w[j] === 'major') { j++; named = true; q = 'maj'; } else if (['suspended', 'sus'].includes(w[j])) { q = 'sus4'; j++; named = true; } else if (w[j] === 'diminished') { q = 'dim'; j++; named = true; }
  if (['7', '9'].includes(w[j])) { q = (q === 'sus4' ? '7sus' : q + w[j]); j++; named = true; }
  if (q === 'maj') q = '';
  // A bare "a" or "e" is almost always just a word.
  if (!named && !(inList && L !== 'a')) return null;
  let bars = 1; if (/^[1-4]$/.test(w[j]) && w[j + 1] === 'bars') { bars = +w[j]; j += 2; } else if (w[j] === 'for' && /^[1-4]$/.test(w[j + 1])) { bars = +w[j + 1]; j += 3; }
  return { root: mod(root, 12), q: QUALITIES[q] ? q : '', bars, next: j };
}

export function read(text, { final = false } = {}) {
  const w = tidy(text).split(' ').filter(Boolean), out = [], unknown = [], chords = [];
  for (let i = 0; i < w.length;) {
    const c = chordFrom(w, i, chords.length > 0); if (c) { chords.push({ root: c.root, q: c.q, bars: c.bars }); i = c.next; continue; }
    if (/^\d{2,3}$/.test(w[i]) && +w[i] >= 45 && +w[i] <= 180 && (['bpm', 'beats'].includes(w[i + 1]) || w[i - 1] === 'at')) { out.push({ kind: 'bpm', to: +w[i], at: i, said: w[i] }); i++; continue; }
    let n = Math.min(LONGEST, w.length - i), hit = null; for (; n > 0; n--) { hit = W[w.slice(i, i + n).join(' ')]; if (hit) break; }
    if (!hit) { if (!STOP.has(w[i]) && !NOT.has(w[i]) && !AWAY.has(w[i]) && !VERY.has(w[i]) && !BIT.has(w[i]) && w[i].length > 2 && !/^\d+$/.test(w[i])) unknown.push(w[i]); i++; continue; }
    const before = w.slice(Math.max(0, i - 4), i), said = w.slice(i, i + n).join(' ');
    let no = before.slice(-3).some((x) => NOT.has(x)), strength = 1;
    if (hit.kind === 'cmd' && !['undo', 'new'].includes(hit.name) && n === 1 && w.length > 2) { i += n; continue; } // "stop" inside a sentence is not an order
    if (before.slice(-3).some((x) => VERY.has(x))) strength = 1.3; if (before.slice(-4).some((x) => BIT.has(x))) strength = 0.6; if (before.slice(-1)[0] === 'more' && hit.kind === 'toward') strength *= 1.1; if (before.slice(-1)[0] === 'too') { strength = 1.1; no = !no; }
    out.push({ ...hit, no, strength, at: i, said }); i += n;
  }
  if (chords.length) out.push({ kind: 'chords', list: chords, at: 0, said: 'your chords' });
  return { intents: out, unknown: [...new Set(unknown)], words: w };
}

export const commands = (r) => r.intents.filter((x) => x.kind === 'cmd' && !x.no).map((x) => x.name);

export function apply(base, intents, { scale = 1 } = {}) {
  const s = { ...base, feel: { ...base.feel } }, said = [];
  const go = (feel, amount) => { for (const a of AXES) if (feel[a] != null) s.feel[a] = clamp(s.feel[a] + (feel[a] - s.feel[a]) * clamp(amount)); };
  for (const x of intents) {
    const k = (x.strength ?? 1) * scale;
    switch (x.kind) {
      case 'toward': if (x.no) { for (const a of AXES) if (x.feel[a] != null) s.feel[a] = clamp(s.feel[a] - (x.feel[a] - 0.5) * 0.5); said.push(`less ${x.said}`); } else { go(x.feel, x.amount * k); said.push(x.said); } break;
      case 'nudge': { const g = (x.no ? -0.8 : 1) * k; for (const [a, d] of Object.entries(x.d)) s.feel[a] = clamp(s.feel[a] + d * g); said.push(x.no ? `less ${x.said}` : x.say); break; }
      case 'chords': s.named = true; s.chords = x.list; if (x.list.length === 1) s.chords = [{ ...x.list[0], bars: Math.max(2, x.list[0].bars) }]; s.key = x.list[0].root; s.mode = /^m(?!aj)|dim/.test(x.list[0].q) ? 'dorian' : 'major'; said.push('your chords'); break;
      case 'speed': s.speed = clamp(s.speed * (x.no ? 1 / x.by : 1 + (x.by - 1) * k), 0.45, 2.1); said.push(x.by > 1 !== !!x.no ? 'faster' : 'slower'); break;
      case 'bpm': s.bpm = x.to; s.paced = true; s.speed = 1; said.push(`${x.to} beats a minute`); break;
      case 'key': s.key = mod(s.key + x.by, 12); if (s.chords) s.chords = s.chords.map((c) => ({ ...c, root: mod(c.root + x.by, 12) })); said.push(x.by > 0 ? 'higher' : 'lower'); break;
      case 'mode': s.feel.light = x.name === 'minor' ? Math.min(s.feel.light, 0.3) : Math.max(s.feel.light, 0.68); s.chords = null; s.named = false; s.mode = null; said.push(x.name); break;
      case 'lift': if (!x.no) { s.lift = 1; said.push('building'); } break;
      case 'drop': if (!x.no) { s.lift = 0.6; s.feel.energy = clamp(s.feel.energy + 0.2); s.feel.pulse = clamp(Math.max(s.feel.pulse + 0.2, 0.7)); said.push('the drop'); } break;
      case 'turn': s.turn++; s.named = false; s.chords = null; s.mode = null; said.push('different chords'); break;
    }
  }
  return { state: s, said: [...new Set(said)] };
}

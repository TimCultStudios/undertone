// Harmony by feeling, not by name. Each line is chords as steps from home, tagged with where it sits:
// light (dark..bright), ache (settled..unresolved), push (still..driving).
import { parseLine } from './theory.js';
const P = (line, mode, light, ache, push, tags = '') => ({ line, mode, light: light / 100, ache: ache / 100, push: push / 100, tags: tags.split(' '), chords: parseLine(line) });
export const PROGRESSIONS = [
  P('0m9 8maj7 3add9 10add9', 'aeolian', 26, 48, 40), P('0madd9 10add9 8maj7 10sus4', 'aeolian', 22, 44, 45), P('0m9*2 5m9*2', 'aeolian', 20, 32, 12, 'still'),
  P('0madd9 7m7 8maj7 5m9', 'aeolian', 17, 56, 22), P('0madd9 0mmaj7 0m7 0m6', 'harmonic', 14, 76, 25, 'film'), P('8maj7 10add9 0m9*2', 'aeolian', 36, 46, 45, 'house'),
  P('8maj7 7m7 5m7 0m9', 'aeolian', 21, 52, 32, 'soul'), P('0m9 3maj7 8maj7 7:7sus', 'aeolian', 26, 60, 42), P('5m9 0m9 8maj7 7:7b9', 'harmonic', 12, 78, 34, 'jazz'),
  P('0m 1maj7 0m 10m7', 'phrygian', 8, 84, 40, 'film'), P('0m*2 1maj7*2', 'phrygian', 5, 92, 16, 'still techno'), P('0madd9 8maj7 1maj7 7:7b9', 'harmonic', 9, 88, 52, 'film'),
  P('0m9*2 0m11*2', 'dorian', 16, 26, 8, 'still ambient techno'), P('0m7 3add9 10add9 5add9', 'dorian', 40, 38, 72, 'disco house'), P('0m9 5:9', 'dorian', 40, 26, 62, 'disco lofi soul'),
  P('0m9 2m7 3maj7 2m7', 'dorian', 34, 34, 36, 'soul lofi bossa'), P('0m7 10add9 5add9*2', 'dorian', 46, 32, 56, 'folk'), P('0m 8 5m 7:7', 'harmonic', 11, 74, 70, 'film waltz'),
  P('0m9 5m9 8maj7 3maj7', 'aeolian', 30, 40, 26, 'waltz film'), P('0m7 3maj7 8maj7 2hdim', 'aeolian', 24, 66, 30, 'waltz jazz'),
  P('0sus2*2 10sus2 0sus2', 'dorian', 30, 28, 14, 'still ambient numb'), P('0:5 0:5 10:5 5:5', 'dorian', 14, 62, 88, 'heavy'), P('0:5 1:5 0:5 3:5', 'phrygian', 4, 94, 92, 'heavy techno'),
  P('0add9*2 5maj7*2', 'major', 70, 8, 12, 'still ambient lullaby'), P('0maj9 9m9 5maj9 7:9sus', 'major', 66, 24, 36, 'soul lofi'), P('0add9 7add9 9m7 5maj7', 'major', 78, 20, 66, 'folk disco'),
  P('5maj7 7add9 9m7 0add9', 'major', 64, 36, 58, 'house'), P('5maj7 4m7 2m7 0maj7', 'major', 58, 28, 24, 'soul lofi lullaby'), P('0add9 4m7 5maj7 5m6', 'major', 52, 52, 30, 'waltz film'),
  P('0maj7*2 5m6*2', 'major', 44, 50, 16, 'still film'), P('0maj7s11*2 2add9*2', 'lydian', 84, 16, 26, 'still ambient film'), P('0maj9 2:6 0maj9 11m7', 'lydian', 80, 24, 38, 'film'),
  P('0add9 10add9 5add9 0add9', 'mixolydian', 80, 16, 76, 'folk'), P('0add9 8add9 10add9 0add9', 'mixolydian', 74, 28, 84, 'film'), P('0maj7 3maj7 8maj7 10add9', 'major', 60, 42, 46, 'film ambient'),
  P('0add9 4add9 5maj7 5m6', 'major', 54, 62, 46, 'soul'), P('9m9 5maj7 0add9 7add9', 'major', 50, 40, 68, 'house disco'), P('2m9 7:13 0maj9 9m9', 'major', 64, 24, 46, 'jazz bossa disco'),
  P('0maj9 9:7b9 2m9 7:13', 'major', 66, 32, 44, 'jazz bossa'), P('0add9 0sus2 5maj7 0add9', 'major', 74, 4, 14, 'lullaby still waltz'), P('0 5 0 7', 'major', 84, 8, 56, 'folk gospel waltz'),
  P('0add9 5add9 9m7 7sus4', 'major', 74, 22, 54, 'gospel folk'), P('0maj7 2m7 4m7 5maj7', 'major', 74, 26, 50, 'disco soul'), P('5maj7 5m6 0add9*2', 'major', 50, 34, 20, 'gospel lullaby'),
  P('0 0:7 5 5m6', 'major', 66, 38, 40, 'gospel soul'), P('0add9 7m7 5add9 0add9', 'mixolydian', 68, 18, 40, 'folk ambient'), P('9m7 4m7 5maj7 0add9', 'major', 46, 34, 34, 'folk lofi'),
  P('0m*4', 'aeolian', 18, 56, 84, 'techno baile'), P('0m*3 10', 'aeolian', 24, 50, 80, 'techno baile'), P('0m9*2 8maj7*2', 'aeolian', 26, 48, 74, 'techno trance dnb'), P('0m*2 1*2', 'phrygian', 8, 78, 84, 'techno baile trap'), P('0m7*2 5m7*2', 'dorian', 32, 38, 78, 'techno house'),
  P('0m 8 3 10', 'aeolian', 40, 44, 84, 'edm trance synthwave dnb'), P('8 10 0m*2', 'aeolian', 38, 46, 84, 'edm trance'), P('0m 3 10 5', 'dorian', 48, 36, 84, 'edm synthwave'), P('5 7 9m 9m', 'major', 62, 34, 82, 'edm'), P('0 7 9m 5', 'major', 76, 18, 82, 'edm trance'), P('9m 5 0 7', 'major', 60, 30, 84, 'edm trance synthwave'),
  P('8maj7 10add9 0m7 3add9', 'aeolian', 42, 42, 76, 'trance dnb synthwave'), P('0m 7m 8 5m', 'aeolian', 26, 54, 80, 'trance'), P('0madd9 10add9 5add9 8maj7', 'aeolian', 36, 44, 76, 'trance dnb'), P('8maj7*2 0m9*2', 'aeolian', 32, 44, 70, 'dnb trap house'), P('5m9 7m7 0m9 0m7', 'aeolian', 28, 46, 72, 'house dnb'),
  P('0m9 0m9 5m9 7m7', 'aeolian', 30, 42, 72, 'house'), P('0m7 5m7 10:9 3maj7', 'aeolian', 38, 40, 74, 'house'), P('2m9*2 0maj9*2', 'major', 62, 24, 72, 'house'), P('5maj7 7:7 4m7 9m7', 'major', 64, 32, 76, 'house'), P('9m9 2m9 5maj9 4m7', 'major', 50, 38, 72, 'house'), P('0maj9*2 9m9*2', 'major', 68, 18, 68, 'house'),
  P('0m*2 8*2', 'aeolian', 18, 58, 66, 'trap'), P('0m 1 0m 10m', 'phrygian', 10, 80, 72, 'trap baile'), P('0m 5m 8 7', 'harmonic', 14, 72, 70, 'trap baile'), P('0m 0m 8 10', 'aeolian', 26, 50, 76, 'trap baile edm'), P('0m 7:7', 'harmonic', 18, 70, 80, 'baile'), P('0m9 8maj7 5m9 7m7', 'aeolian', 24, 50, 62, 'trap'),
  P('0m*2 0m7*2', 'aeolian', 12, 66, 70, 'dub'), P('0m*3 8', 'aeolian', 12, 64, 76, 'dub'), P('0m 1maj7 0m 3', 'phrygian', 10, 76, 76, 'dub'),
];
export function pick(feel, style, seed, avoid) {
  // Each kind of music draws its own luck, or house, garage and a plain piano would all land on the same chords.
  for (const ch of style?.name || style?.beat || '') seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  let best = null, cost = Infinity;
  PROGRESSIONS.forEach((p, i) => {
    let h = Math.imul((i + 1) * 374761393 ^ seed * 668265263, 1274126177); h = ((h ^ (h >>> 15)) >>> 0) / 4294967296;
    let c = Math.abs(p.light - feel.light) * 1.7 + Math.abs(p.ache - feel.tension) * 1.15 + Math.abs(p.push - feel.energy * 0.6 - feel.pulse * 0.4) * 0.75 + h * (style ? 1.05 : 0.95);
    if (style?.tag) c += p.tags.includes(style.tag) ? -0.9 : 0.3;
    if (p.tags.includes('heavy') && !(feel.energy > 0.75 && feel.grit > 0.5)) c += 0.6;
    if (p.tags.includes('still') && feel.energy < 0.25) c -= 0.06;
    if (p.line === avoid) c += 0.5;
    if (c < cost) { cost = c; best = p; }
  });
  return best;
}

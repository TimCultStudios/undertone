// The shape of one note: how fast it arrives, how loud it gets, how it lets go. Shared by the engine and the pictures.
import { clamp } from '../music/theory.js';

// `ease` is her say on how it starts, from a sharp edge to a slow fade in. `snip` is her say on how soon it lets go.
export const noteShape = (e, d, held, feel) => {
  const a = held ? clamp(e.swell ?? 0.05, 0.012, d * 0.7) : 0.003, rel = held ? 0.1 + feel.space * 0.22 : 0.09 + (1 - feel.pulse) * 0.16, k = e.ease || 0, n = e.snip || 0;
  return { lv: e.v ** 1.3, a: k > 0 ? Math.max(a, Math.min(k ** 1.6 * 2.2, Math.max(0.03, d * 0.85))) : k < 0 ? Math.max(0.004, a * (1 + k)) : a, rel: n ? rel * (n < 0 ? 2 ** (n * 1.6) : 1 + n * 2.5) : rel };
};
export const voiceLen = (e, d) => Math.min(d + 0.12, e.slice.len + 0.1), voiceFrom = (e, take) => Math.max(0, e.slice.at - take.t0 - 0.015);
export const drumRate = (e, d, secs) => (e.fit ? clamp(secs / d, 0.4, 2.5) : 2 ** ((e.tune || 0) / 12)), drumGain = (v) => v ** 1.35;
export const nearest = (zones, m) => { let z = zones[0]; for (const x of zones) if (Math.abs(x.midi - m) < Math.abs(z.midi - m)) z = x; return z; };

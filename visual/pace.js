// The speed, in beats a minute: shown, stepped with the buttons or the arrow keys, or typed.
import { SPEEDS } from '../music/timeline.js';
import { clamp } from '../music/theory.js';

export class Pace {
  // `set` is called once for a run of quick presses, so they are one change and one step back.
  constructor(box, set) {
    this.box = box; this.set = set; this.now = 0; this.want = null; const [less, more] = box.querySelectorAll('button'), f = this.f = box.querySelector('input');
    less.onclick = () => this.step(-1); more.onclick = () => this.step(1); f.onfocus = () => f.select(); f.onblur = () => { const v = parseFloat(f.value.replace(/[^\d.]/g, '')); if (this.want == null) this.ask(v); this.send(); };
    f.onkeydown = (e) => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); this.step(e.shiftKey ? d * 10 : d); } else if (e.key === 'Enter') { const v = parseFloat(f.value.replace(/[^\d.]/g, '')); this.ask(v); this.send(); f.blur(); } else if (e.key === 'Escape') { e.stopPropagation(); this.want = null; clearTimeout(this.t); f.value = this.now; f.blur(); } else if (/^\d$/.test(e.key)) { clearTimeout(this.t); this.want = null; } };
  }
  ask(v) { this.want = Number.isFinite(v) ? clamp(Math.round(v), ...SPEEDS) : null; this.f.value = this.want ?? this.now; this.ends(this.want ?? this.now); }
  step(d) { this.ask((this.want ?? this.now) + d); clearTimeout(this.t); this.t = setTimeout(() => this.send(), 260); }
  send() { clearTimeout(this.t); const v = this.want; this.want = null; if (v != null && v !== this.now) { this.now = v; this.set(v); } this.f.value = this.now; }
  ends(v) { const [less, more] = this.box.querySelectorAll('button'); less.disabled = v <= SPEEDS[0]; more.disabled = v >= SPEEDS[1]; }
  show(v) { v = Math.round(v); if (v === this.now) return; this.now = v; if (this.want == null && document.activeElement !== this.f) this.f.value = v; if (this.want == null) this.ends(v); }
}

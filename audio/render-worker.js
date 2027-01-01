import { sing } from './sing.js';
import { instrument, impulse, render } from './synth.js';
onmessage = ({ data: j }) => {
  let out;
  try {
    if (j.kind === 'zone') out = [{ midi: j.midi, ...instrument(j.name).make(j.midi, j.sr) }];
    else if (j.kind === 'impulse') out = [{ chans: impulse(j.sr, ...j.args) }];
    else if (j.kind === 'sing') out = [{ midi: 60, chans: sing(j.job, j.said, j.sr).chans }];
    else out = render(j.kind, j.name, j.sr);
  } catch (e) { postMessage({ id: j.id, error: String(e) }); return; }
  postMessage({ id: j.id, out }, [...new Set(out.flatMap((o) => o.chans.map((c) => c.buffer)))]);
};

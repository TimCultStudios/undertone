// A plate of sand. Real Chladni figures: grains are shaken wherever the plate moves and come to rest where it is
// still, so what you see is the chord. When she speaks, the grains gather into her word first.
const N = window.undertone.touch ? 60000 : 150000, W = 512;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec4 a; out vec4 b;
uniform float uT, uDt, uAsp, uWord, uShake, uFoot; uniform vec4 uM[7]; uniform sampler2D uGoal; uniform int uGoals; uniform float uCalm;
float h(uint n){ n = (n << 13U) ^ n; n = n * (n * n * 15731U + 789221U) + 1376312589U; return float(n & 0x7fffffffU) / 2147483647.0; }
void main(){
  uint id = uint(gl_VertexID), t = uint(uT * 1000.0); vec2 p = a.xy, v = a.zw; float r1 = h(id * 7U + t), r2 = h(id * 13U + t * 3U), r3 = h(id * 29U + t * 7U), me = h(id * 3U + 11U);
  float y = 0.0, tot = 0.0001; vec2 g = vec2(0.0); vec2 q = (p * 0.5 + 0.5) * 3.14159265;
  for (int i = 0; i < 7; i++) { vec4 m = uM[i]; if (m.z == 0.0) continue; float ca = cos(m.x*q.x), cb = cos(m.y*q.y), cc = cos(m.y*q.x), cd = cos(m.x*q.y); y += m.z * (ca*cb + m.w*cc*cd); g += m.z * 1.5708 * vec2(-m.x*sin(m.x*q.x)*cb - m.w*m.y*sin(m.y*q.x)*cd, -m.y*ca*sin(m.y*q.y) - m.w*m.x*cc*sin(m.x*q.y)); tot += abs(m.z); }
  y /= tot; g /= tot; float am = abs(y); vec2 dir = g / (length(g) + 0.6);
  float ang = r1 * 6.2831853; vec2 kick = vec2(cos(ang), sin(ang)) * (0.25 + r2);
  v *= exp(-uDt * 7.0); v -= dir * sign(y) * min(am, 0.5) * uDt * 9.0; v += kick * (am * (0.8 + uShake * 5.0) + 0.03 + uShake * 0.12) * uDt * 6.0 * uCalm;
  if (uGoals > 0 && uWord > 0.001 && me < 0.7) { int k = int(id) % uGoals; vec2 goal = texelFetch(uGoal, ivec2(k % ${W}, k / ${W}), 0).xy; vec2 to = goal - p; float w = uWord * smoothstep(0.0, 0.5, uWord * 1.5 - me * 0.6); v = mix(v, to * 7.0 + kick * 0.05, w * min(1.0, uDt * 14.0)); }
  p += v * uDt; 
  if (abs(p.x) > uAsp + 0.02 || p.y > 1.02 || p.y < uFoot || r3 < uDt * 0.07) { if (uWord < 0.3 || abs(p.x) > uAsp + 0.02) { p = vec2((r1 * 2.0 - 1.0) * uAsp, mix(uFoot, 1.0, r2)); v = vec2(0.0); } }
  b = vec4(p, v);
}`;
const DV = `#version 300 es
precision highp float; layout(location=0) in vec4 a; uniform float uAsp, uPx, uFoot; out float o; out vec2 vp;
float h(uint n){ n = (n << 13U) ^ n; n = n * (n * n * 15731U + 789221U) + 1376312589U; return float(n & 0x7fffffffU) / 2147483647.0; }
void main(){ float k = h(uint(gl_VertexID) * 5U + 3U); gl_Position = vec4(a.x / uAsp, a.y, 0.0, 1.0); gl_PointSize = uPx * (0.75 + k * k * 1.1); o = (0.3 + 0.6 * k) * smoothstep(uFoot, uFoot + 0.12, a.y); vp = a.xy; }`;
const DF = `#version 300 es
precision highp float; in float o; in vec2 vp; uniform vec3 uInk; out vec4 c; void main(){ vec2 d = gl_PointCoord - 0.5; float m = smoothstep(0.5, 0.28, length(d)); c = vec4(uInk, 1.0) * (o * m); }`;
// Vibration shapes in order of how fine they are, so higher notes draw finer figures.
const SHAPES = []; for (let n = 1; n <= 9; n++) for (let m = n + 1; m <= 10; m++) SHAPES.push([n, m]); SHAPES.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
export const shapeFor = (midi) => SHAPES[Math.max(0, Math.min(SHAPES.length - 1, Math.round((midi - 40) * 0.72)))];

export class Plate {
  constructor(canvas, { calm = false } = {}) {
    this.c = canvas; const g = this.g = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!g) throw new Error('no webgl2');
    this.calm = calm ? 0.25 : 1; this.modes = Array.from({ length: 7 }, () => ({ s: [2, 3], w: 0, to: 0, sg: 1 })); this.shake = 0; this.word = 0; this.wordTo = 0; this.goals = 0; this.ground = [0, 0, 0]; this.ink = [1, 1, 1]; this.toG = null; this.toI = null; this.foot = -0.75; this.level = 0; this.beat = 0;
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; }, prog = (v, f, tf) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, v)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); if (tf) g.transformFeedbackVaryings(p, tf, g.INTERLEAVED_ATTRIBS); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = g.getUniformLocation(p, n); } return { p, u }; };
    this.move = prog(VS, '#version 300 es\nprecision lowp float; out vec4 c; void main(){ c = vec4(0.0); }', ['b']); this.draw = prog(DV, DF);
    const seed = new Float32Array(N * 4); for (let i = 0; i < N; i++) { seed[i * 4] = (Math.random() * 2 - 1) * 1.8; seed[i * 4 + 1] = Math.random() * 1.75 - 0.75; }
    this.buf = [0, 1].map(() => { const b = g.createBuffer(), v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, seed, g.DYNAMIC_COPY); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); return { b, v }; }); g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, null);
    this.tf = g.createTransformFeedback(); this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, W, W, 0, g.RGBA, g.FLOAT, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    this.size(); new ResizeObserver(() => this.size()).observe(canvas); this.last = performance.now(); this.t = 0; const loop = (now) => { this.frame(now); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
  }
  size() { const d = Math.min(2, devicePixelRatio || 1), w = Math.max(2, this.c.clientWidth), h = Math.max(2, this.c.clientHeight); this.c.width = w * d; this.c.height = h * d; this.asp = w / h; this.px = 1.35 * d; this.foot = -1 + 2 * (this.c.clientWidth <= 860 ? 188 : 156) / h; }
  chord(notes) { const low = [...notes].sort((a, b) => a - b).slice(0, 5); this.modes.slice(0, 5).forEach((m, i) => { if (low[i] == null) { m.to = 0; return; } const s = shapeFor(low[i]); if (m.s[0] !== s[0] || m.s[1] !== s[1]) { m.s = s; m.w *= 0.2; } m.to = [1, 0.72, 0.6, 0.45, 0.36][i]; m.sg = low[i] % 2 ? -1 : 1; }); this.shake = Math.max(this.shake, 0.5); }
  voice(midi, level) { const m = this.modes[5]; if (midi) { const s = shapeFor(midi); m.s = s; m.sg = 1; } m.to = midi ? Math.min(1.6, level * 9) : 0; this.shake = Math.max(this.shake, Math.min(0.9, level * 5)); }
  say(text, hold = 1500) {
    const c = this.pad ||= Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), x = c.getContext('2d', { willReadFrequently: true }), H = Math.round(1024 / this.asp), words = text.trim(); if (!words) return; x.clearRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const lines = words.length > 13 && words.includes(' ') ? (() => { const w = words.split(' '), k = Math.ceil(w.length / 2); return [w.slice(0, k).join(' '), w.slice(k).join(' ')]; })() : [words]; let px = 300; const font = (p) => { x.font = `700 ${p}px "Funnel Display", sans-serif`; }; font(px); const wide = Math.max(...lines.map((l) => x.measureText(l).width)); px = Math.min(px * 820 / wide, H * 0.42 / lines.length ** 0.6); font(px);
    const mid = H * (1 - (this.foot + 1) / 2) / 2; lines.forEach((l, i) => x.fillText(l, 512, mid + px * 0.34 + (i - (lines.length - 1) / 2) * px * 0.98));
    const d = x.getImageData(0, 0, 1024, H).data, pts = []; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) pts.push(i >> 2); if (!pts.length) return; const out = new Float32Array(W * W * 4), n = Math.min(W * W, 130000); for (let i = 0; i < n; i++) { const p = pts[Math.floor(Math.random() * pts.length)]; out[i * 4] = ((p % 1024 + Math.random()) / 512 - 1) * this.asp; out[i * 4 + 1] = 1 - (Math.floor(p / 1024) + Math.random()) / H * 2; }
    const g = this.g; g.bindTexture(g.TEXTURE_2D, this.tex); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, W, W, g.RGBA, g.FLOAT, out); this.goals = n; this.wordTo = 1; clearTimeout(this.wt); this.wt = setTimeout(() => { this.wordTo = 0; this.shake = 1; }, hold);
  }
  colour(ground, ink, now) { this.toG = ground; this.toI = ink; if (now) { this.ground = [...ground]; this.ink = [...ink]; } }
  frame(now) {
    const g = this.g, dt = Math.min(0.033, (now - this.last) / 1000 || 0.016); this.last = now; this.t += dt; const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    for (const m of this.modes) m.w = ease(m.w, m.to, m === this.modes[5] ? 14 : 3.2); this.shake = ease(this.shake, 0.05 + this.level * 0.5, 2.6); this.word = ease(this.word, this.wordTo, this.wordTo ? 7 : 5); if (this.toG) for (let i = 0; i < 3; i++) { this.ground[i] = ease(this.ground[i], this.toG[i], 3); this.ink[i] = ease(this.ink[i], this.toI[i], 3); }
    g.useProgram(this.move.p); const u = this.move.u; g.uniform1f(u.uT, this.t); g.uniform1f(u.uDt, dt); g.uniform1f(u.uAsp, this.asp); g.uniform1f(u.uWord, this.word); g.uniform1f(u.uShake, this.shake); g.uniform1f(u.uFoot, this.foot); g.uniform1f(u.uCalm, this.calm); g.uniform1i(u.uGoals, this.goals); g.uniform4fv(u.uM, this.modes.flatMap((m) => [m.s[0], m.s[1], m.w, m.sg])); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.uGoal, 0);
    const [a, b] = this.buf; g.bindVertexArray(a.v); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, this.tf); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, b.b); g.enable(g.RASTERIZER_DISCARD); g.beginTransformFeedback(g.POINTS); g.drawArrays(g.POINTS, 0, N); g.endTransformFeedback(); g.disable(g.RASTERIZER_DISCARD); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null); this.buf = [b, a];
    g.viewport(0, 0, this.c.width, this.c.height); g.clearColor(...this.ground, 1); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.draw.p); g.uniform1f(this.draw.u.uAsp, this.asp); g.uniform1f(this.draw.u.uPx, this.px); g.uniform1f(this.draw.u.uFoot, this.foot); g.uniform3fv(this.draw.u.uInk, this.ink); g.bindVertexArray(this.buf[0].v); g.drawArrays(g.POINTS, 0, N); g.disable(g.BLEND); g.bindVertexArray(null);
  }
}

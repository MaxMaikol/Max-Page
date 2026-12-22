// Motor de audio: contexto, efectos, reproducción en directo y mezcla fuera de línea con el mismo grafo.
import { SR } from './config.js';
import { t, clamp, asset, Pool, isFile } from './core.js';
import { Comp, Limiter, Gate } from './workers/dspfx.js';
export const dsp = new Pool('dsp'), ff = new Pool('ffmpeg');
export const db2 = d => d <= -60 ? 0 : 10 ** (d / 20), todb = v => 20 * Math.log10(Math.max(v, 1e-6));
export const EQ = [60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000];
let ctx, wl = new WeakMap();
export function ac() { if (!ctx) { ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' }); } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
const worklet = c => { if (isFile) return Promise.resolve(); if (!wl.has(c)) wl.set(c, c.audioWorklet.addModule(asset('js/worklets/fx.js'))); return wl.get(c); };
export const ready = () => worklet(ac());
export const mkBuf = (ch, sr = SR) => { const b = new AudioBuffer({ numberOfChannels: ch.length, length: Math.max(1, ch[0].length), sampleRate: sr }); ch.forEach((c, i) => b.copyToChannel(c, i)); return b; };
export const chans = (b, a = 0, z = b.length) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice(a, z));

/* ---------- Efectos: parámetros [clave, etiqueta, mín, máx, paso, inicial, unidad] ---------- */
const g = (c, v = 1) => { const n = c.createGain(); n.gain.value = v; return n; }, bq = (c, type, f, q = .7071, gain = 0) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
const set = (p, v, c) => p.setTargetAtTime(v, c.currentTime, .015);
/* Nodo de dinámica. Al abrir index.html como archivo, el navegador no admite AudioWorklet y se usa el mismo núcleo en un ScriptProcessor. */
const wn = (c, name, p) => {
  if (!isFile) return new AudioWorkletNode(c, name, { processorOptions: p, numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
  const n = c.createScriptProcessor(512, 2, 2), k = new { 'max-comp': Comp, 'max-limiter': Limiter, 'max-gate': Gate }[name](c.sampleRate); k.set(p); n.onaudioprocess = e => k.run([e.inputBuffer.getChannelData(0), e.inputBuffer.getChannelData(1)], [e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)], 512); n.port = { postMessage: q => k.set(q) }; return n;
};
const simple = n => ({ in: n, out: n });
const delayLine = (c, p, ping) => { const i = g(c), o = g(c), dry = g(c), wet = g(c, p.mix / 100), fb = g(c, p.fb / 100), d1 = c.createDelay(3), lp = bq(c, 'lowpass', ping ? 14000 : 4200); d1.delayTime.value = p.time / 1000; i.connect(dry).connect(o); let d2; if (ping) { d2 = c.createDelay(3); d2.delayTime.value = p.time / 1000; const a = c.createStereoPanner(), b = c.createStereoPanner(); a.pan.value = -.8; b.pan.value = .8; i.connect(d1); d1.connect(a).connect(wet); d1.connect(d2); d2.connect(b).connect(wet); d2.connect(fb).connect(d1); } else { i.connect(d1); d1.connect(lp).connect(wet); lp.connect(fb).connect(d1); } wet.connect(o); return { in: i, out: o, set(q) { set(d1.delayTime, q.time / 1000, c); d2 && set(d2.delayTime, q.time / 1000, c); set(fb.gain, q.fb / 100, c); set(wet.gain, q.mix / 100, c); } }; };
function impulse(c, sec, damp) { const n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate); let s = 22222; const r = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1; let e = 0; for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const x = i / n, a = .02 + (1 - damp / 100) * .9 * (1 - x * .8); lp += (r() - lp) * a; d[i] = lp * (1 - x) ** 2 * Math.exp(-4.5 * x) * Math.min(1, i / (c.sampleRate * .008)); e += d[i] * d[i]; } } const k = 1 / Math.sqrt(e / 2); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); for (let i = 0; i < n; i++) d[i] *= k; } return b; }
export const FX = {
  bass: { l: 'Refuerzo de graves', p: [['freq', 'Frecuencia', 40, 250, 5, 110, ' Hz'], ['gain', 'Ganancia', 0, 18, .5, 6, ' dB']], make(c, p) { const n = bq(c, 'lowshelf', p.freq, .7, p.gain); return { ...simple(n), set(q) { set(n.frequency, q.freq, c); set(n.gain, q.gain, c); } }; } },
  treble: { l: 'Refuerzo de agudos', p: [['freq', 'Frecuencia', 2000, 12000, 100, 6000, ' Hz'], ['gain', 'Ganancia', 0, 18, .5, 5, ' dB']], make(c, p) { const n = bq(c, 'highshelf', p.freq, .7, p.gain); return { ...simple(n), set(q) { set(n.frequency, q.freq, c); set(n.gain, q.gain, c); } }; } },
  reverb: { l: 'Reverberación', tail: p => p.size, p: [['size', 'Duración', .2, 8, .1, 1.8, ' s'], ['damp', 'Amortiguación', 0, 100, 1, 50, ' %'], ['mix', 'Mezcla', 0, 100, 1, 25, ' %']], make(c, p) { const i = g(c), o = g(c), dry = g(c, 1 - p.mix / 200), wet = g(c, p.mix / 100 * 1.4), cv = c.createConvolver(); cv.normalize = false; cv.buffer = impulse(c, p.size, p.damp); i.connect(dry).connect(o); i.connect(cv).connect(wet).connect(o); let k = p.size + '|' + p.damp, h; return { in: i, out: o, set(q) { set(dry.gain, 1 - q.mix / 200, c); set(wet.gain, q.mix / 100 * 1.4, c); const n = q.size + '|' + q.damp; if (n !== k) { k = n; clearTimeout(h); h = setTimeout(() => { cv.buffer = impulse(c, q.size, q.damp); }, 120); } } }; } },
  echo: { l: 'Eco', tail: p => p.time / 1000 * 6, p: [['time', 'Tiempo', 40, 1500, 10, 320, ' ms'], ['fb', 'Repeticiones', 0, 90, 1, 45, ' %'], ['mix', 'Mezcla', 0, 100, 1, 35, ' %']], make: (c, p) => delayLine(c, p, false) },
  delay: { l: 'Delay estéreo', tail: p => p.time / 1000 * 6, p: [['time', 'Tiempo', 20, 1500, 10, 250, ' ms'], ['fb', 'Repeticiones', 0, 90, 1, 30, ' %'], ['mix', 'Mezcla', 0, 100, 1, 30, ' %']], make: (c, p) => delayLine(c, p, true) },
  chorus: { l: 'Chorus', p: [['rate', 'Velocidad', .1, 6, .1, 1.1, ' Hz'], ['depth', 'Profundidad de modulación', .5, 12, .5, 4, ' ms'], ['mix', 'Mezcla', 0, 100, 1, 45, ' %']], make(c, p) { const i = g(c), o = g(c), dry = g(c), wet = g(c, p.mix / 100), L = []; i.connect(dry).connect(o); [[-.7, 1, 0], [.7, 1.13, 1]].forEach(([pan, k, inv]) => { const d = c.createDelay(.1), lf = c.createOscillator(), am = g(c, (inv ? -1 : 1) * p.depth / 2000), pn = c.createStereoPanner(); d.delayTime.value = .018; lf.frequency.value = p.rate * k; lf.connect(am).connect(d.delayTime); lf.start(); pn.pan.value = pan; i.connect(d).connect(pn).connect(wet); L.push([lf, am, k, inv]); }); wet.connect(o); return { in: i, out: o, set(q) { set(wet.gain, q.mix / 100, c); L.forEach(([lf, am, k, inv]) => { set(lf.frequency, q.rate * k, c); set(am.gain, (inv ? -1 : 1) * q.depth / 2000, c); }); }, end() { L.forEach(([lf]) => lf.stop()); } }; } },
  dist: { l: 'Distorsión', p: [['drive', 'Saturación', 1, 100, 1, 30, ' %'], ['tone', 'Tono', 800, 16000, 100, 6000, ' Hz'], ['mix', 'Mezcla', 0, 100, 1, 60, ' %']], make(c, p) { const i = g(c), o = g(c), dry = g(c, 1 - p.mix / 100), wet = g(c, p.mix / 100), ws = c.createWaveShaper(), lp = bq(c, 'lowpass', p.tone), cu = d => { const k = 1 + d * .5, a = new Float32Array(2049); for (let q = 0; q < 2049; q++) { const x = q / 1024 - 1; a[q] = Math.tanh(k * x) / Math.tanh(k) * (1 - d / 220); } return a; }; ws.oversample = '4x'; ws.curve = cu(p.drive); i.connect(dry).connect(o); i.connect(ws).connect(lp).connect(wet).connect(o); let k = p.drive; return { in: i, out: o, set(q) { set(dry.gain, 1 - q.mix / 100, c); set(wet.gain, q.mix / 100, c); set(lp.frequency, q.tone, c); if (q.drive !== k) { k = q.drive; ws.curve = cu(k); } } }; } },
  comp: { l: 'Compresor', p: [['threshold', 'Umbral', -60, 0, 1, -22, ' dB'], ['ratio', 'Relación', 1, 20, .5, 4, ':1'], ['attack', 'Ataque', .1, 100, .1, 8, ' ms'], ['release', 'Relajación', 10, 1000, 10, 140, ' ms'], ['makeup', 'Compensación', 0, 24, .5, 4, ' dB']], make(c, p) { const n = wn(c, 'max-comp', p); return { ...simple(n), set: q => n.port.postMessage({ ...q }) }; } },
  limiter: { l: 'Limitador', p: [['gain', 'Entrada', 0, 24, .5, 0, ' dB'], ['ceiling', 'Techo', -12, 0, .1, -1, ' dB'], ['release', 'Relajación', 10, 500, 10, 80, ' ms']], make(c, p) { const n = wn(c, 'max-limiter', p); return { ...simple(n), set: q => n.port.postMessage({ ...q }) }; } },
  gate: { l: 'Puerta de ruido', p: [['threshold', 'Umbral', -80, 0, 1, -45, ' dB'], ['attack', 'Ataque', .1, 50, .1, 2, ' ms'], ['hold', 'Espera', 0, 500, 10, 80, ' ms'], ['release', 'Relajación', 10, 1000, 10, 150, ' ms'], ['range', 'Atenuación', -80, 0, 1, -60, ' dB']], make(c, p) { const n = wn(c, 'max-gate', p); return { ...simple(n), set: q => n.port.postMessage({ ...q }) }; } },
  hp: { l: 'Paso alto', p: [['freq', 'Frecuencia', 20, 2000, 5, 90, ' Hz']], make: (c, p) => casc(c, 'highpass', p) },
  lp: { l: 'Paso bajo', p: [['freq', 'Frecuencia', 200, 20000, 50, 9000, ' Hz']], make: (c, p) => casc(c, 'lowpass', p) }
};
const casc = (c, type, p) => { const a = bq(c, type, p.freq, -5.33), b = bq(c, type, p.freq, 2.32); /* Butterworth de 24 dB/oct: Q en dB */ a.connect(b); return { in: a, out: b, set(q) { set(a.frequency, q.freq, c); set(b.frequency, q.freq, c); } }; };
export const defaults = k => Object.fromEntries(FX[k].p.map(([a, , , , , v]) => [a, v]));
const X = (type, p) => ({ type, on: true, p });
export const PRESETS = { // cadenas completas: ecualizador + efectos
  Gaming: { eq: [3, 2, -1, -2, 0, 2, 4, 4, 2], fx: [X('comp', { threshold: -24, ratio: 3, makeup: 4 }), X('limiter', {})] }, Podcast: { eq: [-6, 0, 1, -2, 0, 2, 3, 1, 0], fx: [X('hp', { freq: 80 }), X('gate', { threshold: -52, range: -18 }), X('comp', { threshold: -24, ratio: 3.5, makeup: 6 }), X('limiter', { ceiling: -1 })] },
  Voz: { eq: [-9, -2, 0, -2, 0, 2, 4, 2, 1], fx: [X('hp', { freq: 90 }), X('comp', { threshold: -22, ratio: 3, makeup: 4 })] }, Música: { eq: [2, 2, 0, -1, -1, 0, 1, 2, 3], fx: [X('comp', { threshold: -16, ratio: 2, attack: 20, release: 200, makeup: 2 }), X('limiter', { ceiling: -.8 })] },
  Cine: { eq: [5, 3, 0, -2, -1, 0, 1, 2, 2], fx: [X('reverb', { size: 2.8, mix: 18, damp: 40 }), X('comp', { threshold: -20, ratio: 2.5, makeup: 3 }), X('limiter', {})] }, Graves: { eq: [8, 6, 3, 0, 0, 0, 0, 1, 1], fx: [X('bass', { freq: 90, gain: 5 }), X('limiter', {})] },
  'Voz clara': { eq: [-12, -4, -3, -2, 1, 3, 5, 4, 2], fx: [X('hp', { freq: 110 }), X('comp', { threshold: -26, ratio: 4, makeup: 6 }), X('treble', { freq: 8000, gain: 2 }), X('limiter', {})] }, Streaming: { eq: [-4, 1, 0, -2, 0, 2, 3, 2, 1], fx: [X('hp', { freq: 80 }), X('gate', { threshold: -48, range: -24 }), X('comp', { threshold: -22, ratio: 4, makeup: 6 }), X('limiter', { ceiling: -1.5 })] }
};
export const presetChain = p => p.fx.map(f => ({ type: f.type, on: f.on !== false, p: { ...defaults(f.type), ...f.p } }));

/* ---------- Tira de canal: EQ → efectos → panorama → volumen ---------- */
function strip(c, m, dest) {
  const i = g(c), eq = EQ.map((f, k) => bq(c, k === 0 ? 'lowshelf' : k === 8 ? 'highshelf' : 'peaking', f, 1.2, m.eqOn === false ? 0 : m.eq?.[k] || 0)); let n = i; for (const e of eq) { n.connect(e); n = e; }
  const nodes = []; for (const f of m.fx || []) if (f.on) { const x = FX[f.type].make(c, f.p); n.connect(x.in); n = x.out; nodes.push([f.id, x]); } const pan = c.createStereoPanner(), vol = g(c, m.gain); pan.pan.value = (m.pan || 0) / 100; n.connect(pan).connect(vol).connect(dest); return { in: i, eq, nodes, pan, vol };
}
const heard = (P, k) => { const solo = P.tracks.some(q => q.solo); return !k.mute && (!solo || k.solo); };
function schedule(c, P, buf, S, from, t0, end) {
  const L = []; for (const k of P.tracks) for (const cl of k.clips) {
    const b = buf(cl.buf); if (!b || cl.mute) continue; const a = cl.start, z = a + cl.dur; if (z <= from || a >= end) continue; const s = c.createBufferSource(), v = g(c, 0), A = db2(cl.gain || 0) || 0, w = t0 + Math.max(0, a - from), sk = Math.max(0, from - a), at = x => { let q = 1; if (cl.fi > 0) q = Math.min(q, x / cl.fi); if (cl.fo > 0) q = Math.min(q, (cl.dur - x) / cl.fo); return clamp(q, 0, 1) * A; };
    s.buffer = b; v.gain.setValueAtTime(at(sk), w); for (const x of [cl.fi, cl.dur - (cl.fo || 0), cl.dur].filter(x => x > sk + 1e-4)) v.gain.linearRampToValueAtTime(at(x), t0 + a + x - from); s.connect(v).connect(S[k.id].in); s.start(w, cl.off + sk, Math.min(cl.dur, end - a) - sk); L.push(s);
  } return L;
}
/* ---------- Transporte ---------- */
export const tp = { playing: false, pos: 0, loop: null, t0: 0, from: 0, strips: {}, master: null, meter: null }; let srcs = [], P = null, getBuf = null, raf = 0; const subs = new Set(); export const onTick = f => subs.add(f);
export const bindProject = (p, b) => { P = p; getBuf = b; };
export const length = p => Math.max(0, ...p.tracks.flatMap(k => k.clips.map(c => c.start + c.dur)));
export const now = () => tp.playing ? Math.max(tp.from, tp.from + ctx.currentTime - tp.t0) : tp.pos;
function graph(c, p, dest) { const m = strip(c, { ...p.master, gain: db2(p.master.vol) }, dest), S = {}; for (const k of p.tracks) { const s = S[k.id] = strip(c, { ...k, gain: heard(p, k) ? db2(k.vol) : 0 }, m.in); } return { m, S }; }
export async function play(from = tp.pos) {
  const c = ac(); await c.resume(); await ready(); stopNodes(); const out = c.createGain(), sp = c.createChannelSplitter(2), L = c.createAnalyser(), R = c.createAnalyser(), A = c.createAnalyser(); L.fftSize = R.fftSize = 2048; A.fftSize = 4096; A.smoothingTimeConstant = .75; const st = c.createGain(); st.channelCount = 2; st.channelCountMode = 'explicit'; out.connect(st).connect(sp); sp.connect(L, 0); sp.connect(R, 1); out.connect(A); out.connect(c.destination);
  const { m, S } = graph(c, P, out); for (const k of P.tracks) { const a = c.createAnalyser(); a.fftSize = 1024; S[k.id].vol.connect(a); S[k.id].an = a; } const t0 = c.currentTime + .06; Object.assign(tp, { strips: S, master: m, out, meter: { L, R, A }, from, t0, playing: true }); srcs = schedule(c, P, getBuf, S, from, t0, tp.loop && from < tp.loop[1] ? tp.loop[1] : 1e9); cancelAnimationFrame(raf); tick(); emitState();
}
function tick() { if (!tp.playing) return; const p = now(), L = tp.loop, end = length(P); if (L && tp.from < L[1] && p >= L[1]) { play(L[0]); return; } if (!tp.rec && p >= end + tail(P) + .05) { pause(); tp.pos = 0; subs.forEach(f => f(0)); return; } subs.forEach(f => f(p)); raf = requestAnimationFrame(tick); }
const tail = p => Math.min(8, Math.max(0, ...[p.master, ...p.tracks].flatMap(k => (k.fx || []).filter(f => f.on && FX[f.type].tail).map(f => FX[f.type].tail(f.p)))));
function stopNodes() { srcs.forEach(s => { try { s.stop(); } catch { /* ya terminó */ } s.disconnect(); }); srcs = []; if (tp.out) { const o = tp.out; tp.out = null; o.disconnect(); for (const s of [tp.master, ...Object.values(tp.strips)]) { s.vol.disconnect(); s.nodes.forEach(([, x]) => x.end?.()); } } }
export function pause() { if (!tp.playing) return; tp.pos = now(); tp.playing = false; stopNodes(); cancelAnimationFrame(raf); subs.forEach(f => f(tp.pos)); emitState(); }
export function stop() { const was = tp.playing; if (was) pause(); tp.pos = tp.loop ? tp.loop[0] : 0; subs.forEach(f => f(tp.pos)); emitState(); }
export function seek(p) { p = Math.max(0, p); if (tp.playing) play(p); else { tp.pos = p; subs.forEach(f => f(p)); } }
const st = new Set(); export const onState = f => st.add(f); const emitState = () => st.forEach(f => f());
/** Cambios en directo sin cortar el sonido. Si cambia la estructura, se reinicia desde el mismo punto. */
export function liveMix() { if (!tp.playing) return; for (const k of P.tracks) { const s = tp.strips[k.id]; if (!s) return refresh(); set(s.vol.gain, heard(P, k) ? db2(k.vol) : 0, ctx); set(s.pan.pan, k.pan / 100, ctx); s.eq.forEach((e, i) => set(e.gain, k.eqOn === false ? 0 : k.eq[i], ctx)); } const m = tp.master; set(m.vol.gain, db2(P.master.vol), ctx); m.eq.forEach((e, i) => set(e.gain, P.master.eqOn === false ? 0 : P.master.eq[i], ctx)); }
export function liveFx(id, p) { if (!tp.playing) return; for (const s of [tp.master, ...Object.values(tp.strips)]) for (const [k, x] of s.nodes) if (k === id) x.set(p); }
let rf; export const refresh = () => { if (!tp.playing) return; clearTimeout(rf); rf = setTimeout(() => { if (tp.playing) play(now()); }, 40); };

/* ---------- Mezcla fuera de línea con progreso real ---------- */
export async function render(p, buf, { a = 0, b = length(p), sr = SR, ch = 2, on, signal, tails = true } = {}) {
  const T = tails ? tail(p) : 0, dur = b - a + T; if (!(b - a > 0)) throw new Error(t('No hay audio para exportar.')); const c = new OfflineAudioContext(ch, Math.ceil(dur * sr), sr); await worklet(c); const { S } = graph(c, p, c.destination); schedule(c, p, buf, S, a, 0, b);
  const st = Math.max(.5, dur / 60); let no; const ab = new Promise((_, r) => { no = r; }); for (let q = st; q < dur; q += st) c.suspend(q).then(() => { if (signal?.aborted) return no(new DOMException('abort', 'AbortError')); on?.(q / dur); c.resume(); }).catch(() => {});
  const r = await Promise.race([c.startRendering(), ab]); on?.(1); if (!T) return r; const D = chans(r); let e = r.length, min = Math.ceil((b - a) * sr); while (e > min && D.every(d => Math.abs(d[e - 1]) < 3e-4)) e--; return e === r.length ? r : mkBuf(D.map(d => d.subarray(0, e)), sr);
}
/* ---------- Leer y escribir archivos ---------- */
export const EXTS = 'audio/*,video/webm,.mp3,.wav,.ogg,.oga,.opus,.flac,.m4a,.aac,.webm';
export async function decode(file, on) {
  if (!file?.size) throw new Error(t('El archivo está vacío.')); if (file.size > 1.5e9) throw new Error(t('{f} supera los 1,5 GB.', { f: file.name || '' })); const ab = await file.arrayBuffer(); try { return await ac().decodeAudioData(ab.slice(0)); } catch { /* el navegador no lo admite: se intenta con FFmpeg */ }
  if (location.protocol === 'file:') throw new Error(t('No se pudo leer {f}. El archivo está dañado o no contiene audio.', { f: file.name || '' }));
  try { const raw = await ff.run('run', { files: [['in', new Uint8Array(ab)]], cmd: ['-i', 'in', '-vn', '-f', 'f32le', '-ac', '2', '-ar', String(SR), 'out.raw'], out: 'out.raw' }, [], { on }), f = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2), n = f.length >> 1, L = new Float32Array(n), R = new Float32Array(n); if (!n) throw 0; for (let i = 0; i < n; i++) { L[i] = f[i * 2]; R[i] = f[i * 2 + 1]; } return mkBuf([L, R]); } catch { throw new Error(t('No se pudo leer {f}. El archivo está dañado o no contiene audio.', { f: file.name || '' })); }
}
export function wav(b, bits = 16) { // PCM de 16/24 bits con dither o coma flotante de 32 bits
  const C = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), n = b.length, k = C.length, B = bits / 8, fl = bits === 32, h = 44, ab = new ArrayBuffer(h + n * k * B), v = new DataView(ab), S = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  S(0, 'RIFF'); v.setUint32(4, 36 + n * k * B, true); S(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, fl ? 3 : 1, true); v.setUint16(22, k, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * k * B, true); v.setUint16(32, k * B, true); v.setUint16(34, bits, true); S(36, 'data'); v.setUint32(40, n * k * B, true); let o = h; const m = 2 ** (bits - 1) - 1;
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) { let x = C[c][i]; if (fl) { v.setFloat32(o, x, true); o += 4; continue; } x = Math.max(-1, Math.min(1, x)) * m; if (bits === 16) { x = Math.round(x + (x ? Math.random() - Math.random() : 0) * .5); v.setInt16(o, Math.max(-32768, Math.min(32767, x)), true); o += 2; } else { x = Math.round(x); v.setUint8(o, x & 255); v.setUint8(o + 1, x >> 8 & 255); v.setUint8(o + 2, x >> 16 & 255); o += 3; } } return new Blob([ab], { type: 'audio/wav' });
}
export const FMT = { wav: { l: 'WAV', mime: 'audio/wav' }, mp3: { l: 'MP3', mime: 'audio/mpeg', br: true, args: b => ['-c:a', 'libmp3lame', '-b:a', b + 'k'] }, ogg: { l: 'OGG', mime: 'audio/ogg', br: true, args: (b, ch) => ['-c:a', 'libvorbis', '-b:a', Math.min(b, ch === 1 ? 192 : 320) + 'k'] }, flac: { l: 'FLAC', mime: 'audio/flac', args: () => ['-c:a', 'flac'] }, m4a: { l: 'M4A', mime: 'audio/mp4', br: true, args: b => ['-c:a', 'aac', '-b:a', b + 'k', '-movflags', '+faststart'] }, opus: { l: 'OPUS', mime: 'audio/ogg', br: true, rate: 48000, args: (b, ch) => ['-c:a', 'libopus', '-b:a', Math.min(b, ch === 1 ? 192 : 320) + 'k'] }, webm: { l: 'WEBM', mime: 'audio/webm', br: true, rate: 48000, args: (b, ch) => ['-c:a', 'libopus', '-b:a', Math.min(b, ch === 1 ? 192 : 320) + 'k'] } };
export const BR = [96, 128, 192, 256, 320], RATES = [22050, 32000, 44100, 48000, 96000];
const okRate = (f, sr) => FMT[f].rate || (f === 'mp3' && sr > 48000 ? 48000 : sr);
/** Codifica un AudioBuffer. WAV se escribe aquí; los demás formatos, con FFmpeg. */
export async function encode(b, { f, br = 192, bits = 16, sr = b.sampleRate }, opt = {}) {
  if (f === 'wav') return wav(b, bits); const k = b.numberOfChannels, n = b.length, x = new Float32Array(n * k); for (let c = 0; c < k; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) x[i * k + c] = d[i]; } const o = 'out.' + f, u = new Uint8Array(x.buffer);
  const r = await ff.run('run', { files: [['in.raw', u]], cmd: ['-f', 'f32le', '-ar', String(b.sampleRate), '-ac', String(k), '-i', 'in.raw', '-ar', String(okRate(f, sr)), ...FMT[f].args(br, k), ...(f === 'flac' ? ['-sample_fmt', bits > 16 ? 's32' : 's16'] : []), o], out: o, dur: b.duration }, [u.buffer], opt); return new Blob([r], { type: FMT[f].mime });
}
ff.hard = true;

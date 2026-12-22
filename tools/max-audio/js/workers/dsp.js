// Trabajador de audio: medidas, limpieza y transformaciones sin bloquear la interfaz.
import * as X from './dspfx.js';
const wait = () => new Promise(r => setTimeout(r)), cancelled = new Set();
let rn; // RNNoise: red neuronal recurrente para voz (48 kHz)
async function rnnoise(ch, sr, mix, on) {
  if (sr !== 48000) throw new Error('RNNoise 48 kHz'); rn ||= (await import('../../vendor/rnnoise.js')).Rnnoise.load(); const R = await rn, F = R.frameSize, D = 2 * F - 1; // retardo del modelo, medido por correlación
  const out = []; let done = 0; const T = ch.length * ch[0].length; let voice = 0, fr = 0;
  for (const c of ch) { const st = R.createDenoiseState(), n = c.length, o = new Float32Array(n + 4 * F), f = new Float32Array(F); for (let i = 0; i < n + 2 * F; i += F) { for (let j = 0; j < F; j++) f[j] = (c[i + j] || 0) * 32768; voice += st.processFrame(f); fr++; for (let j = 0; j < F; j++) o[i + j] = f[j] / 32768; if ((i / F) % 400 === 0) { on((done + i) / T); await wait(); } } st.destroy(); done += n; const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = o[i + D] * mix + c[i] * (1 - mix); out.push(r); }
  return { ch: out, voice: voice / fr };
}
const eq = (ch, sr, L) => ch.map(c => { const x = c.slice(); for (const [t, f, q, g] of L) X.filt(x, X.biquad(t, sr, f, q, g)); return x; });
const STEP = {
  hum: (ch, sr, p, o) => { const b = p.base || X.detectHum(ch[0], sr).base; o.info.hum = b; return b ? X.dehum(ch, sr, b, 8, 1) : ch; },
  nr: async (ch, sr, p, o) => { const r = []; for (let i = 0; i < ch.length; i++) { const f = X.noiseProfile(ch[i], sr, p.a, p.b); r.push(f ? X.denoise(ch[i], f, p.strength / 100, q => o.on((i + q) / ch.length)) : ch[i]); await wait(); } return r; },
  ai: async (ch, sr, p, o) => { const r = await rnnoise(ch, sr, p.mix / 100, o.on); o.info.voice = r.voice; return r.ch; },
  gate: (ch, sr, p) => X.kernel(X.Gate, ch, sr, { attack: 2, release: 160, hold: 120, range: -40, ...p }),
  clarity: (ch, sr, p) => { const k = p.amount / 100; return eq(ch, sr, [['hp', 80, .71, 0], ['peak', 280, 1, -4 * k], ['peak', 3200, .9, 5 * k], ['hs', 9000, .7, 3.5 * k]]); },
  eq: (ch, sr, p) => eq(ch, sr, p.bands.map((g, i) => ['peak', [60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000][i], 1.4, g]).filter(b => b[3])),
  tilt: (ch, sr, p) => eq(ch, sr, [['ls', 120, .7, p.bass || 0], ['hs', 7000, .7, p.treble || 0]].filter(b => b[3])),
  comp: (ch, sr, p) => X.kernel(X.Comp, ch, sr, { attack: 8, release: 140, knee: 8, makeup: 0, ...p }),
  level: (ch, sr, p) => X.level(ch, sr, p.amount / 100),
  peaks: (ch, sr, p) => X.limit(ch, sr, { ceiling: p.ceiling, release: 60 }),
  silence: (ch, sr, p, o) => { const R = X.voiced(ch, sr, p.threshold, p.min, p.keep), n = R.reduce((s, [a, b]) => s + b - a, 0); o.info.cut = (ch[0].length - n) / sr; if (!n) throw new Error('allsilent'); return X.joinRegions(ch, sr, R); },
  loud: (ch, sr, p, o) => { const L = X.lufs(ch, sr); if (!Number.isFinite(L)) return ch; const g = X.db2(p.target - L); let r = X.limit(ch.map(c => c.map(v => v * g)), sr, { ceiling: p.ceiling ?? -1 }); const L2 = X.lufs(r, sr); if (p.target - L2 > .3) r = X.limit(r.map(c => c.map(v => v * X.db2(p.target - L2))), sr, { ceiling: p.ceiling ?? -1 }); o.info.from = L; return r; },
  peakn: (ch, sr, p) => { const m = X.peakOf(ch); return m ? ch.map(c => c.map(v => v * X.db2(p.target) / m)) : ch; }
};
const stats = (ch, sr) => ({ peak: X.todb(X.peakOf(ch)), rms: X.todb(X.rmsOf(ch)), lufs: X.lufs(ch, sr) });
const ops = {
  peaks: ({ ch, step }) => { const o = X.peaks(ch, step); return [o, [o.buffer]]; },
  spectro: ({ ch, sr, w, h }) => { const p = X.spectro(ch, sr, w, h), c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(new ImageData(p, w, h), 0, 0); const b = c.transferToImageBitmap(); return [b, [b]]; },
  stats: ({ ch, sr }) => [stats(ch, sr), []],
  speed: ({ ch, sr, speed, semi }, on) => { const o = X.speedPitch(ch, sr, speed, semi, on); return [o, o.map(c => c.buffer)]; },
  reverse: ({ ch }) => { ch.forEach(c => c.reverse()); return [ch, ch.map(c => c.buffer)]; },
  async chain({ ch, sr, steps }, on, id) { const info = {}; info.before = stats(ch, sr); for (let i = 0; i < steps.length; i++) { if (cancelled.delete(id)) throw new DOMException('abort', 'AbortError'); const { k, ...p } = steps[i]; on(i / steps.length, k); await wait(); ch = await STEP[k](ch, sr, p, { on: f => on((i + f) / steps.length, k), info }); } info.after = stats(ch, sr); on(1); return [{ ch, info }, ch.map(c => c.buffer)]; }
};
onmessage = async ({ data: { id, op, args, cancel } }) => { if (cancel) return cancelled.add(id); try { const [out, tr] = await ops[op](args, (progress, msg) => postMessage({ id, progress, msg }), id); postMessage({ id, out }, tr); } catch (e) { postMessage({ id, error: e.message || String(e), name: e.name }); } };

// Procesado de audio puro (sin DOM ni Web Audio). Lo comparten el trabajador y los AudioWorklet.
export const db2 = d => 10 ** (d / 20), todb = v => 20 * Math.log10(Math.max(v, 1e-9));
/* ---------- Filtro biquad (fórmulas RBJ) ---------- */
export function biquad(type, sr, f, q = .7071, g = 0) {
  const w = 2 * Math.PI * Math.min(f, sr * .49) / sr, c = Math.cos(w), s = Math.sin(w), A = 10 ** (g / 40), al = s / (2 * q); let b0, b1, b2, a0, a1, a2;
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'notch') { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const t = 2 * Math.sqrt(A) * al, k = type === 'ls' ? 1 : -1; b0 = A * (A + 1 - k * (A - 1) * c + t); b1 = 2 * k * A * (A - 1 - k * (A + 1) * c); b2 = A * (A + 1 - k * (A - 1) * c - t); a0 = A + 1 + k * (A - 1) * c + t; a1 = -2 * k * (A - 1 + k * (A + 1) * c); a2 = A + 1 + k * (A - 1) * c - t; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filt(x, k) { let z1 = 0, z2 = 0; const [b0, b1, b2, a1, a2] = k; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } return x; }
/* ---------- Dinámica: los mismos núcleos en directo y al exportar ---------- */
export class Comp { // compresor con detección enlazada entre canales
  constructor(sr) { this.sr = sr; this.g = 0; } set(p) { this.p = p; this.a = Math.exp(-1 / (this.sr * Math.max(.05, p.attack) / 1000)); this.r = Math.exp(-1 / (this.sr * Math.max(1, p.release) / 1000)); this.mk = db2(p.makeup || 0); }
  run(I, O, n) { const { threshold: T, ratio: R, knee: K = 6 } = this.p, k = 1 / R - 1; for (let i = 0; i < n; i++) { let m = 0; for (const c of I) { const v = Math.abs(c[i]); if (v > m) m = v; } const o = todb(m) - T; let g = 0; if (2 * o > K) g = k * o; else if (2 * o > -K) g = k * (o + K / 2) ** 2 / (2 * K); this.g = g < this.g ? this.a * this.g + (1 - this.a) * g : this.r * this.g + (1 - this.r) * g; const q = db2(this.g) * this.mk; for (let c = 0; c < I.length; c++) O[c][i] = I[c][i] * q; } }
}
export class Limiter { // limitador con anticipación: el techo no se supera nunca
  constructor(sr) { this.sr = sr; this.L = Math.round(sr * .005); this.i = 0; this.g = 1; this.buf = []; this.win = new Float32Array(this.L + 1).fill(1); this.box = new Float32Array(this.L).fill(1); this.sum = this.L; this.dq = []; } set(p) { this.c = db2(p.ceiling); this.in = db2(p.gain || 0); this.r = 1 - Math.exp(-1 / (this.sr * Math.max(5, p.release) / 1000)); }
  run(I, O, n) {
    const L = this.L; while (this.buf.length < I.length) this.buf.push(new Float32Array(L));
    for (let k = 0; k < n; k++) {
      let m = 0; for (const c of I) { const v = Math.abs(c[k]) * this.in; if (v > m) m = v; } const need = m > this.c ? this.c / m : 1, dq = this.dq, t = this.i; while (dq.length && dq[dq.length - 1][1] >= need) dq.pop(); dq.push([t, need]); if (dq[0][0] <= t - L) dq.shift();
      const mn = dq[0][1]; this.g = mn < this.g ? mn : this.g + (mn - this.g) * this.r; const p = t % L; this.sum += this.g - this.box[p]; this.box[p] = this.g; const g = Math.min(this.sum / L, 1);
      for (let c = 0; c < I.length; c++) { const b = this.buf[c], x = b[p]; b[p] = I[c][k] * this.in; const y = x * g; O[c][k] = y > this.c ? this.c : y < -this.c ? -this.c : y; } this.i++; if (this.i % 480000 === 0) { let s = 0; for (const v of this.box) s += v; this.sum = s; }
    }
  }
}
export class Gate {
  constructor(sr) { this.sr = sr; this.e = 0; this.g = 0; this.h = 0; } set(p) { this.t = db2(p.threshold); this.f = db2(p.range ?? -60); this.a = 1 - Math.exp(-1 / (this.sr * Math.max(.1, p.attack) / 1000)); this.r = 1 - Math.exp(-1 / (this.sr * Math.max(5, p.release) / 1000)); this.H = this.sr * (p.hold ?? 60) / 1000; this.d = Math.exp(-1 / (this.sr * .01)); }
  run(I, O, n) { for (let i = 0; i < n; i++) { let m = 0; for (const c of I) { const v = Math.abs(c[i]); if (v > m) m = v; } this.e = Math.max(m, this.e * this.d); if (this.e > this.t) this.h = this.H; else if (this.h > 0) this.h--; const o = this.h > 0 ? 1 : this.f; this.g += (o - this.g) * (o > this.g ? this.a : this.r); for (let c = 0; c < I.length; c++) O[c][i] = I[c][i] * this.g; } }
}
export function kernel(K, ch, sr, p, flush = 0) { const k = new K(sr); k.set(p); const n = ch[0].length, o = ch.map(() => new Float32Array(n + flush)); const I = flush ? ch.map(c => { const x = new Float32Array(n + flush); x.set(c); return x; }) : ch; k.run(I, o, n + flush); return flush ? o.map(c => c.slice(flush)) : o; }
export const limit = (ch, sr, p) => kernel(Limiter, ch, sr, { release: 80, ...p }, Math.round(sr * .005));
/* ---------- Medidas ---------- */
export const peakOf = ch => { let m = 0; for (const c of ch) for (let i = 0; i < c.length; i++) { const v = c[i] < 0 ? -c[i] : c[i]; if (v > m) m = v; } return m; };
export const rmsOf = ch => { let s = 0, n = 0; for (const c of ch) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } return Math.sqrt(s / (n || 1)); };
/** Sonoridad integrada según ITU-R BS.1770-4 (LUFS). */
export function lufs(ch, sr) {
  const K = (() => { // coeficientes de la curva K recalculados para cualquier frecuencia de muestreo
    let f0 = 1681.974450955533, G = 3.999843853973347, Q = .7071752369554196, k = Math.tan(Math.PI * f0 / sr); const Vh = 10 ** (G / 20), Vb = Vh ** .4996667741545416, a0 = 1 + k / Q + k * k; const s1 = [(Vh + Vb * k / Q + k * k) / a0, 2 * (k * k - Vh) / a0, (Vh - Vb * k / Q + k * k) / a0, 2 * (k * k - 1) / a0, (1 - k / Q + k * k) / a0];
    f0 = 38.13547087602444; Q = .5003270373238773; k = Math.tan(Math.PI * f0 / sr); const d = 1 + k / Q + k * k; return [s1, [1, -2, 1, 2 * (k * k - 1) / d, (1 - k / Q + k * k) / d]]; })();
  const step = Math.round(sr * .1), n = Math.floor(ch[0].length / step), E = new Float64Array(n); for (const c of ch) { const x = filt(filt(c.slice(), K[0]), K[1]); for (let b = 0; b < n; b++) { let s = 0; for (let i = b * step, e = i + step; i < e; i++) s += x[i] * x[i]; E[b] += s / step; } }
  if (n < 4) return -Infinity; const B = []; for (let b = 0; b + 4 <= n; b++) B.push((E[b] + E[b + 1] + E[b + 2] + E[b + 3]) / 4); const L = v => -.691 + 10 * Math.log10(Math.max(v, 1e-12)), av = a => a.reduce((s, v) => s + v, 0) / a.length; let g = B.filter(v => L(v) > -70); if (!g.length) return -Infinity; const th = L(av(g)) - 10; g = g.filter(v => L(v) > th); return g.length ? L(av(g)) : -Infinity;
}
/* ---------- FFT real sencilla (radix 2) ---------- */
export class FFT {
  constructor(n) { this.n = n; this.c = new Float32Array(n / 2); this.s = new Float32Array(n / 2); for (let i = 0; i < n / 2; i++) { this.c[i] = Math.cos(2 * Math.PI * i / n); this.s[i] = Math.sin(2 * Math.PI * i / n); } this.r = new Uint32Array(n); const b = Math.log2(n); for (let i = 0; i < n; i++) { let x = i, r = 0; for (let j = 0; j < b; j++) { r = r << 1 | x & 1; x >>= 1; } this.r[i] = r >>> 0; } }
  go(re, im, inv) { const n = this.n, R = this.r; for (let i = 0; i < n; i++) { const j = R[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let z = 2; z <= n; z <<= 1) { const h = z >> 1, st = n / z; for (let i = 0; i < n; i += z) for (let j = 0, k = 0; j < h; j++, k += st) { const c = this.c[k], s = inv ? this.s[k] : -this.s[k], a = i + j, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } }
}
/* ---------- Reducción de ruido espectral: resta el perfil medido del propio ruido ---------- */
export function noiseProfile(x, sr, a, b) { // sin zona indicada, promedia el 12 % de tramos más silenciosos
  const N = 2048, H = 512, F = new FFT(N), w = hann(N), P = [], from = Math.max(0, a | 0), to = Math.min(x.length, b || x.length); let L = [];
  const st = Math.max(H, Math.floor((to - from - N) / 4000)); for (let i = from; i + N <= to; i += st) { let s = 0; for (let j = 0; j < N; j++) s += x[i + j] ** 2; if (s > 1e-10) L.push([s, i]); } if (!L.length) return null; if (!b) { L.sort((p, q) => p[0] - q[0]); L = L.slice(0, Math.max(4, Math.ceil(L.length * .12))); }
  const m = new Float32Array(N / 2 + 1), re = new Float32Array(N), im = new Float32Array(N); for (const [, i] of L) { for (let j = 0; j < N; j++) { re[j] = x[i + j] * w[j]; im[j] = 0; } F.go(re, im); for (let k = 0; k <= N / 2; k++) m[k] += re[k] ** 2 + im[k] ** 2; } for (let k = 0; k <= N / 2; k++) m[k] /= L.length; return m;
}
export const hann = N => Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
export function denoise(x, prof, strength, on) {
  const N = 2048, H = 512, F = new FFT(N), w = hann(N), n = x.length, o = new Float32Array(n + N), re = new Float32Array(N), im = new Float32Array(N), pad = new Float32Array(n + 2 * N); pad.set(x, N); const B = N / 2 + 1, G = new Float32Array(B).fill(1), Ps = new Float32Array(B), raw = new Float32Array(B), over = 1 + strength * 2.2, floor = db2(-6 - strength * 26), T = Math.ceil((n + N) / H); const out = new Float32Array(n + 2 * N);
  for (let t = 0; t < T; t++) {
    const p = t * H; for (let j = 0; j < N; j++) { re[j] = pad[p + j] * w[j]; im[j] = 0; } F.go(re, im);
    for (let k = 0; k < B; k++) { const e = re[k] ** 2 + im[k] ** 2, post = e / (prof[k] * over + 1e-14), prio = .96 * Ps[k] + .04 * Math.max(0, post - 1); raw[k] = Math.max(floor, prio / (1 + prio)); Ps[k] = raw[k] * raw[k] * post; }
    for (let k = 0; k < B; k++) { const s = (raw[Math.max(0, k - 1)] + raw[k] * 2 + raw[Math.min(B - 1, k + 1)]) / 4; G[k] = s > G[k] ? s * .8 + G[k] * .2 : s * .35 + G[k] * .65; re[k] *= G[k]; im[k] *= G[k]; if (k && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } } im[0] = im[N / 2] = 0;
    F.go(re, im, true); for (let j = 0; j < N; j++) out[p + j] += re[j] * w[j] * (2 / 3); if (on && t % 200 === 0) on(t / T);
  }
  return out.slice(N, N + n);
}
/* ---------- Zumbido de red: detecta 50 o 60 Hz y atenúa sus armónicos ---------- */
const goertzel = (x, sr, f, a, n) => { const c = 2 * Math.cos(2 * Math.PI * f / sr); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const s = x[a + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)) + c * s1 - s2; s2 = s1; s1 = s; } return (s1 * s1 + s2 * s2 - c * s1 * s2) / (n * n); };
export function detectHum(x, sr) { const n = Math.min(x.length, sr * 2), res = {}; if (n < sr / 2) return { base: 0, res }; const W = [0, .25, .5, .75].map(p => Math.floor(p * Math.max(0, x.length - n))); for (const b of [50, 60]) { let best = 0; for (const h of [1, 2, 3]) { let e = 1e9, q = 0; for (const a of W) { const v = goertzel(x, sr, b * h, a, n); if (v < e) { e = v; q = (goertzel(x, sr, b * h - 4, a, n) + goertzel(x, sr, b * h + 4, a, n)) / 2; } } best = Math.max(best, 10 * Math.log10((e + 1e-14) / (q + 1e-14)) * (e > 1e-9 ? 1 : 0)); } res[b] = best; } const b = res[50] >= res[60] ? 50 : 60; return { base: res[b] > 12 ? b : 0, res }; }
export function dehum(ch, sr, base, harm = 8, depth = 1) { return ch.map(c => { const x = c.slice(); for (let h = 1; h <= harm; h++) { const f = base * h; if (f > sr * .45) break; const y = filt(x.slice(), biquad('notch', sr, f, 14 + h * 7)); for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * depth; } return x; }); }
/* ---------- Silencios ---------- */
export function voiced(ch, sr, thr, minMs, keepMs) { // devuelve los tramos que se conservan, en muestras
  const w = Math.round(sr * .01), n = Math.ceil(ch[0].length / w), t = db2(thr), mn = Math.ceil(minMs / 10), kp = Math.ceil(keepMs / 10), loud = new Uint8Array(n); for (let b = 0; b < n; b++) { let s = 0, c = 0; for (const x of ch) for (let i = b * w; i < Math.min(x.length, (b + 1) * w); i++) { s += x[i] * x[i]; c++; } loud[b] = Math.sqrt(s / (c || 1)) > t ? 1 : 0; }
  const R = []; let i = 0; while (i < n) { if (loud[i]) { i++; continue; } let j = i; while (j < n && !loud[j]) j++; if (j - i >= mn) { const a = i === 0 ? 0 : i + kp, b = j === n ? n : j - kp; if (b > a) R.push([a, b]); } i = j; }
  const out = []; let p = 0; for (const [a, b] of R) { if (a > p) out.push([p * w, a * w]); p = b; } if (p < n) out.push([p * w, ch[0].length]); return out.map(([a, b]) => [a, Math.min(b, ch[0].length)]).filter(([a, b]) => b > a);
}
export function joinRegions(ch, sr, R) { const f = Math.round(sr * .005), L = R.reduce((s, [a, b]) => s + b - a, 0), o = ch.map(() => new Float32Array(L)); let p = 0; for (const [a, b] of R) { const n = b - a; ch.forEach((c, k) => { for (let i = 0; i < n; i++) { const e = Math.min(1, (i + 1) / f, (n - i) / f); o[k][p + i] = c[a + i] * e; } }); p += n; } return o; }
/* ---------- Nivelador de voz: acerca las voces bajas y altas al mismo nivel ---------- */
export function level(ch, sr, amount, target = -20, maxGain = 18) {
  const w = Math.round(sr * .05), N = ch[0].length, n = Math.ceil(N / w), E = new Float32Array(n); for (let b = 0; b < n; b++) { let s = 0, c = 0; for (const x of ch) for (let i = b * w; i < Math.min(N, (b + 1) * w); i++) { s += x[i] ** 2; c++; } E[b] = todb(Math.sqrt(s / (c || 1))); }
  const srt = Float32Array.from(E).sort(), nz = Math.max(-60, Math.min(srt[Math.floor(n * .08)] + 8, srt[n >> 1] - 28)), g = new Float32Array(n); let last = null; for (let b = 0; b < n; b++) { let s = 0, c = 0; for (let j = Math.max(0, b - 8); j <= Math.min(n - 1, b + 8); j++) if (E[j] > nz) { s += 10 ** (E[j] / 10); c++; } if (c > 2) last = Math.max(-18, Math.min(maxGain, (target - 10 * Math.log10(s / c)) * amount)); g[b] = last ?? NaN; } let f = g.find(v => !Number.isNaN(v)) ?? 0; for (let b = 0; b < n; b++) if (Number.isNaN(g[b])) g[b] = f;
  const sm = new Float32Array(n); for (let b = 0; b < n; b++) { let s = 0, c = 0; for (let j = Math.max(0, b - 5); j <= Math.min(n - 1, b + 5); j++) { s += g[j]; c++; } sm[b] = s / c; } return ch.map(x => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { const q = i / w - .5, b = Math.max(0, Math.floor(q)), e = Math.min(n - 1, b + 1), t = Math.min(1, Math.max(0, q - b)); o[i] = x[i] * db2(sm[Math.min(b, n - 1)] * (1 - t) + sm[e] * t); } return o; });
}
/* ---------- Velocidad y tono ---------- */
export function resample(x, r) { // interpolación sinc con ventana; r > 1 acorta
  const n = Math.max(1, Math.floor(x.length / r)), o = new Float32Array(n), Z = 16, c = Math.min(1, 1 / r), W = Math.ceil(Z / c), Q = 512, T = new Float32Array(Z * Q + 2); for (let i = 0; i < T.length; i++) { const t = i / Q; T[i] = (t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t)) * (t < Z ? .5 + .5 * Math.cos(Math.PI * t / Z) : 0); }
  for (let i = 0; i < n; i++) { const p = i * r, a = Math.max(0, Math.ceil(p - W)), b = Math.min(x.length - 1, Math.floor(p + W)); let s = 0; for (let j = a; j <= b; j++) { const t = Math.abs(p - j) * c * Q, k = t | 0; if (k < T.length - 1) s += x[j] * (T[k] + (T[k + 1] - T[k]) * (t - k)); } o[i] = s * c; } return o;
}
export function stretch(ch, sr, speed, on) { // WSOLA: cambia la duración y conserva el tono
  const N = Math.round(sr * .046) & ~1, H = N / 2, S = Math.round(sr * .012), n = ch[0].length, L = Math.max(1, Math.round(n / speed)), w = hann(N), o = ch.map(() => new Float32Array(L + N)), mono = new Float32Array(n); for (const c of ch) for (let i = 0; i < n; i++) mono[i] += c[i]; let pos = 0; const T = Math.ceil(L / H);
  for (let t = 0; t < T; t++) {
    const ideal = Math.round(t * H * speed); let best = ideal; if (t) { const tgt = pos + H; let bs = -1e9; const a = Math.max(0, ideal - S), b = Math.min(n - N, ideal + S), sc = (p, st) => { let s = 0, e = 1e-6; for (let i = 0; i < H; i += st) { const v = mono[p + i] || 0; s += v * (mono[tgt + i] || 0); e += v * v; } return s / Math.sqrt(e); }; for (let p = a; p <= b; p += 6) { const s = sc(p, 6); if (s > bs) { bs = s; best = p; } } const q = best; bs = -1e9; for (let p = Math.max(a, q - 6); p <= Math.min(b, q + 6); p++) { const s = sc(p, 2); if (s > bs) { bs = s; best = p; } } }
    pos = best; ch.forEach((c, k) => { const d = o[k], base = t * H; for (let i = 0; i < N; i++) { const v = c[pos + i]; if (v !== undefined && base + i < d.length) d[base + i] += v * (t === 0 && i < H ? 1 : w[i]); } }); if (on && t % 64 === 0) on(t / T);
  }
  return o.map(c => c.slice(0, L));
}
export function speedPitch(ch, sr, speed, semi, on) { const r = 2 ** (semi / 12); let x = ch; if (Math.abs(speed / r - 1) > 1e-4) x = stretch(ch, sr, speed / r, on); return Math.abs(r - 1) > 1e-4 ? x.map(c => resample(c, r)) : x; }
/* ---------- Dibujo ---------- */
export function peaks(ch, step) { const n = Math.ceil(ch[0].length / step), o = new Int8Array(n * 2 * ch.length); ch.forEach((c, k) => { for (let b = 0; b < n; b++) { let lo = 1, hi = -1; const e = Math.min(c.length, (b + 1) * step); for (let i = b * step; i < e; i++) { const v = c[i]; if (v < lo) lo = v; if (v > hi) hi = v; } const q = (k * n + b) * 2; o[q] = Math.max(-127, Math.round(lo * 127)); o[q + 1] = Math.min(127, Math.round(hi * 127)); } }); return o; }
export function spectro(ch, sr, W, HH) { // espectrograma con eje logarítmico de 40 Hz a 20 kHz
  const N = 2048, F = new FFT(N), w = hann(N), n = ch[0].length, x = new Float32Array(n); for (const c of ch) for (let i = 0; i < n; i++) x[i] += c[i] / ch.length; const px = new Uint8ClampedArray(W * HH * 4), re = new Float32Array(N), im = new Float32Array(N), S = [[9, 6, 16], [42, 18, 92], [99, 34, 216], [139, 69, 255], [224, 183, 255], [255, 255, 255]], bins = Array.from({ length: HH }, (_, y) => Math.min(N / 2 - 1, 40 * (Math.min(20000, sr / 2) / 40) ** (1 - y / (HH - 1)) * N / sr));
  for (let X = 0; X < W; X++) { const c = Math.floor((X + .5) / W * n) - N / 2; for (let j = 0; j < N; j++) { re[j] = (x[c + j] || 0) * w[j]; im[j] = 0; } F.go(re, im); for (let y = 0; y < HH; y++) { const b = bins[y], k = b | 0, f = b - k, m = Math.hypot(re[k], im[k]) * (1 - f) + Math.hypot(re[k + 1], im[k + 1]) * f, v = Math.min(.999, Math.max(0, (todb(m * 4 / N) + 96) / 84)) * 5, q = v | 0, t = v - q, i = (y * W + X) * 4; for (let z = 0; z < 3; z++) px[i + z] = S[q][z] + (S[q + 1][z] - S[q][z]) * t; px[i + 3] = 255; } } return px;
}

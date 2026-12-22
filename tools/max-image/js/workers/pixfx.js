// Procesado de píxeles puro (sin DOM). Todas las funciones trabajan sobre RGBA de 8 bits.
const C = v => v < 0 ? 0 : v > 255 ? 255 : v;
const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
export const NEUTRAL = { exposure: 0, brightness: 0, contrast: 0, saturation: 0, temperature: 0, hue: 0, shadows: 0, highlights: 0, sharpness: 0, blur: 0, mono: '' };

/* Desenfoque: tres pasadas de media móvil con alfa premultiplicado (aproxima una gaussiana, coste independiente del radio). */
export function blur(src, w, h, radius) {
  const r = Math.max(0, Math.round(radius)); if (!r) return src.slice();
  const n = w * h, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) { const a = src[i + 3] / 255; A[i] = src[i] * a; A[i + 1] = src[i + 1] * a; A[i + 2] = src[i + 2] * a; A[i + 3] = src[i + 3]; }
  const pass = (s, d, len, lines, step, jump, rr) => {
    const k = 1 / (2 * rr + 1);
    for (let l = 0; l < lines; l++) {
      const o = l * jump; let a = 0, b = 0, c = 0, e = 0;
      for (let i = -rr; i <= rr; i++) { const p = o + (i < 0 ? 0 : i >= len ? len - 1 : i) * step; a += s[p]; b += s[p + 1]; c += s[p + 2]; e += s[p + 3]; }
      for (let i = 0; i < len; i++) {
        const q = o + i * step; d[q] = a * k; d[q + 1] = b * k; d[q + 2] = c * k; d[q + 3] = e * k;
        const p1 = o + (i + rr + 1 >= len ? len - 1 : i + rr + 1) * step, p0 = o + (i - rr < 0 ? 0 : i - rr) * step;
        a += s[p1] - s[p0]; b += s[p1 + 1] - s[p0 + 1]; c += s[p1 + 2] - s[p0 + 2]; e += s[p1 + 3] - s[p0 + 3];
      }
    }
  };
  const box = Math.max(1, Math.round(r * .58));
  for (let i = 0; i < 3; i++) { pass(A, B, w, h, 4, w * 4, box); pass(B, A, h, w, w * 4, 4, box); }
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n * 4; i += 4) { const a = A[i + 3]; if (a > .5) { const k = 255 / a; out[i] = A[i] * k; out[i + 1] = A[i + 1] * k; out[i + 2] = A[i + 2] * k; } out[i + 3] = a; }
  return out;
}
export function sharpen(d, w, h, k, r = 1) { const b = blur(d, w, h, r), o = new Uint8ClampedArray(d.length); for (let i = 0; i < d.length; i += 4) { o[i] = d[i] + (d[i] - b[i]) * k; o[i + 1] = d[i + 1] + (d[i + 1] - b[i + 1]) * k; o[i + 2] = d[i + 2] + (d[i + 2] - b[i + 2]) * k; o[i + 3] = d[i + 3]; } return o; }

function tone(d, a) {
  const L = [0, 1, 2].map(ch => {
    const t = new Float32Array(256), ex = 2 ** (a.exposure / 50), c = a.contrast / 100, k = c >= 0 ? 1 + c * 1.1 : 1 + c * .85, tm = a.temperature / 100;
    for (let i = 0; i < 256; i++) { let v = i * ex + a.brightness * 1.1; v = (v - 128) * k + 128; v *= ch === 0 ? 1 + tm * .28 : ch === 2 ? 1 - tm * .28 : 1 + tm * .04; t[i] = v; }
    return t;
  });
  const s = 1 + a.saturation / 100, H = a.hue * Math.PI / 180, cs = Math.cos(H), sn = Math.sin(H), sh = a.shadows / 100, hi = a.highlights / 100;
  const m = [.213 + cs * .787 - sn * .213, .715 - cs * .715 - sn * .715, .072 - cs * .072 + sn * .928, .213 - cs * .213 + sn * .143, .715 + cs * .285 + sn * .14, .072 - cs * .072 - sn * .283, .213 - cs * .213 - sn * .787, .715 - cs * .715 + sn * .715, .072 + cs * .928 + sn * .072];
  const [R, G, B] = L, doH = a.hue !== 0, doS = s !== 1, doT = sh !== 0 || hi !== 0;
  for (let i = 0; i < d.length; i += 4) {
    let r = R[d[i]], g = G[d[i + 1]], b = B[d[i + 2]];
    if (doT) { const l = Math.min(1.5, Math.max(0, lum(r, g, b) / 255)), q = Math.max(0, 1 - l), ws = q * q * Math.min(1, l * 6 + .25), wh = Math.min(1.2, l * l), dl = (sh * ws * 95 + hi * wh * 110) / 255, f = Math.min(4, Math.max(0, (l + dl) / Math.max(l, .02))); r *= f; g *= f; b *= f; }
    if (doH) { const x = r, y = g, z = b; r = m[0] * x + m[1] * y + m[2] * z; g = m[3] * x + m[4] * y + m[5] * z; b = m[6] * x + m[7] * y + m[8] * z; }
    if (doS) { const l = lum(r, g, b); r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
}
/* ---------- Filtros. `k` es la intensidad de 0 a 1 ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mix = (d, o, k) => { for (let i = 0; i < d.length; i += 4) { d[i] += (o[i] - d[i]) * k; d[i + 1] += (o[i + 1] - d[i + 1]) * k; d[i + 2] += (o[i + 2] - d[i + 2]) * k; } return d; };
const each = (d, f) => { const o = new Uint8ClampedArray(d.length), p = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { f(p, d[i], d[i + 1], d[i + 2], i >> 2); o[i] = p[0]; o[i + 1] = p[1]; o[i + 2] = p[2]; o[i + 3] = d[i + 3]; } return o; };
const con = (v, k) => (v - 128) * k + 128;
export const FILTERS = {
  vintage(d, w, h, k) { seed = 7; const cx = w / 2, cy = h / 2, R = cx * cx + cy * cy; return mix(d, each(d, (p, r, g, b, i) => { const x = i % w - cx, y = (i / w | 0) - cy, v = 1 - .42 * ((x * x + y * y) / R) ** 1.3, n = (rnd() - .5) * 14; const R1 = .55 * r + .42 * g + .1 * b, G1 = .24 * r + .66 * g + .1 * b, B1 = .2 * r + .34 * g + .38 * b; p[0] = (R1 * .86 + 34) * v + n; p[1] = (G1 * .84 + 24) * v + n; p[2] = (B1 * .78 + 34) * v + n; }), k); },
  cinematic(d, w, h, k) { return mix(d, each(d, (p, r, g, b) => { const l = lum(r, g, b) / 255, s = (1 - l) ** 1.5, u = l ** 1.4; p[0] = con(lum(r, g, b) * .18 + r * .82 - 26 * s + 30 * u, 1.16); p[1] = con(lum(r, g, b) * .18 + g * .82 + 4 * s + 6 * u, 1.12); p[2] = con(lum(r, g, b) * .18 + b * .82 + 24 * s - 30 * u, 1.08); }), k); },
  cyberpunk(d, w, h, k) { return mix(d, each(d, (p, r, g, b) => { const l = lum(r, g, b) / 255, c = Math.min(1, l * 2), u = Math.max(0, l * 2 - 1), cool = Math.min(1, Math.max(0, (b - r + 18) / 60)), R1 = 14 + 176 * c + (20 - 60 * cool) * u, G1 = 6 + 40 * c + 190 * u, B1 = 58 + 160 * c + 37 * u; p[0] = con(R1 * (.55 - .3 * cool) + r * .48, 1.18); p[1] = con(G1 * (.5 + .3 * cool) + g * .46, 1.16); p[2] = con(B1 * .56 + b * .5, 1.08); }), k); },
  neon(d, w, h, k) {
    const n = w * h, L = new Float32Array(n), e = new Uint8ClampedArray(d.length); for (let i = 0; i < n; i++) L[i] = lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1], gy = L[i + w - 1] + 2 * L[i + w] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - w] - L[i - w + 1], m = Math.min(1, Math.hypot(gx, gy) / 260), j = i * 4, mx = Math.max(d[j], d[j + 1], d[j + 2], 40); e[j] = m * 255 * (.35 + .65 * d[j] / mx); e[j + 1] = m * 215 * (.12 + .88 * d[j + 1] / mx); e[j + 2] = m * 255 * (.55 + .45 * d[j + 2] / mx); e[j + 3] = 255; }
    const g1 = blur(e, w, h, Math.max(2, Math.min(w, h) / 160)), g2 = blur(e, w, h, Math.max(4, Math.min(w, h) / 45)), o = new Uint8ClampedArray(d.length);
    for (let i = 0; i < d.length; i += 4) { for (let c = 0; c < 3; c++) o[i + c] = d[i + c] * .14 + e[i + c] * .95 + g1[i + c] * 1.05 + g2[i + c] * .9; o[i + 2] = o[i + 2] + 14; }
    return mix(d, o, k);
  },
  retro(d, w, h, k) { const pal = [[33, 20, 44], [94, 38, 74], [176, 62, 66], [226, 124, 62], [246, 196, 98], [244, 238, 206], [58, 108, 120], [34, 60, 92], [122, 168, 128]], s = Math.max(2, Math.round(h / 270)), M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; return mix(d, each(d, (p, r, g, b, i) => { const x = i % w, y = i / w | 0, t = (M[(y / s & 3) * 4 + (x / s & 3)] / 16 - .5) * 46; r += t; g += t; b += t; let bd = 1e9, q = pal[0]; for (const c of pal) { const e = (r - c[0]) ** 2 * .9 + (g - c[1]) ** 2 * 1.4 + (b - c[2]) ** 2 * .7; if (e < bd) { bd = e; q = c; } } const sc = (y / s | 0) % 2 ? .86 : 1; p[0] = q[0] * sc; p[1] = q[1] * sc; p[2] = q[2] * sc; }), k); },
  hdr(d, w, h, k) { const b = blur(d, w, h, Math.max(4, Math.min(w, h) / 28)), o = new Uint8ClampedArray(d.length); for (let i = 0; i < d.length; i += 4) { const l = lum(b[i], b[i + 1], b[i + 2]) / 255, lift = (.5 - l) * 74, v = lum(d[i], d[i + 1], d[i + 2]); for (let c = 0; c < 3; c++) { const x = d[i + c] + (d[i + c] - b[i + c]) * .75 + lift; o[i + c] = x + (d[i + c] - v) * .38; } o[i + 3] = d[i + 3]; } return mix(d, sharpen(o, w, h, .5, 1), k); },
  blur(d, w, h, k) { return blur(d, w, h, 1 + k * Math.min(w, h) / 30); },
  pixel(d, w, h, k) {
    const s = Math.max(2, Math.round(2 + k * Math.min(w, h) / 26)), o = new Uint8ClampedArray(d.length), q = v => Math.round(v / 36.43) * 36.43;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { let r = 0, g = 0, b = 0, a = 0, n = 0; const X = Math.min(w, x + s), Y = Math.min(h, y + s); for (let j = y; j < Y; j++) for (let i = x; i < X; i++) { const p = (j * w + i) * 4, A = d[p + 3]; r += d[p] * A; g += d[p + 1] * A; b += d[p + 2] * A; a += A; n++; } const A = a / n; if (a) { r = q(r / a); g = q(g / a); b = q(b / a); } for (let j = y; j < Y; j++) for (let i = x; i < X; i++) { const p = (j * w + i) * 4; o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = A < 128 ? 0 : 255; } }
    return o;
  },
  glitch(d, w, h, k) {
    seed = 1234; const o = new Uint8ClampedArray(d.length), off = new Int32Array(h), sh = Math.max(1, Math.round(w * .022 * k)); let y = 0;
    while (y < h) { const n = Math.ceil(rnd() * h * .06) + 1, on = rnd() < .16 + .4 * k ? Math.round((rnd() - .5) * w * .2 * k) : 0; for (let i = 0; i < n && y < h; i++) off[y++] = on; }
    const at = (x, yy) => (yy * w + ((x % w) + w) % w) * 4;
    for (let yy = 0; yy < h; yy++) { const f = off[yy], ln = yy % 3 === 0 ? 1 - .28 * k : 1; for (let x = 0; x < w; x++) { const i = (yy * w + x) * 4, a = at(x + f - sh, yy), b = at(x + f, yy), c = at(x + f + sh, yy); o[i] = d[a] * ln; o[i + 1] = d[b + 1] * ln; o[i + 2] = d[c + 2] * ln; o[i + 3] = Math.max(d[a + 3], d[b + 3], d[c + 3]); } }
    return o;
  },
  sharpen(d, w, h, k) { return sharpen(d, w, h, k * 2.4, 1.6); },
  bw(d, w, h, k) { return mix(d, each(d, (p, r, g, b) => { p[0] = p[1] = p[2] = con(.36 * r + .54 * g + .1 * b, 1.32); }), k); }
};
export function process(src, w, h, a, scale = 1) {
  let d = src; a = { ...NEUTRAL, ...a };
  if (['exposure', 'brightness', 'contrast', 'saturation', 'temperature', 'hue', 'shadows', 'highlights'].some(k => a[k])) tone(d, a);
  if (a.mono === 'gray') for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = lum(d[i], d[i + 1], d[i + 2]);
  else if (a.mono === 'bw') for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = lum(d[i], d[i + 1], d[i + 2]) > 127 ? 255 : 0;
  if (a.blur) d = blur(d, w, h, Math.max(1, a.blur * scale * Math.min(w, h) / scale / 1600));
  if (a.sharpness) d = sharpen(d, w, h, a.sharpness / 40, 1.3);
  if (a.filter && FILTERS[a.filter] && a.amount > 0) d = FILTERS[a.filter](d, w, h, a.amount / 100);
  return d;
}
/* ---------- Perspectiva: transforma un cuadrilátero de la imagen en un rectángulo ---------- */
export function homography(s, d) { // d[i] → s[i]
  const A = []; for (let i = 0; i < 4; i++) { const [x, y] = d[i], [u, v] = s[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const q = A[c][c]; if (Math.abs(q) < 1e-9) throw new Error('quad'); for (let j = c; j < 9; j++) A[c][j] /= q; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c]; if (f) for (let j = c; j < 9; j++) A[r][j] -= f * A[c][j]; } }
  return A.map(r => r[8]);
}
export function warp(d, w, h, quad, W, H) {
  const m = homography(quad, [[0, 0], [W, 0], [W, H], [0, H]]), o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = m[6] * x + m[7] * y + 1, u = (m[0] * x + m[1] * y + m[2]) / q, v = (m[3] * x + m[4] * y + m[5]) / q; if (u < 0 || v < 0 || u > w - 1 || v > h - 1) continue;
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, a = (y0 * w + x0) * 4, b = x0 + 1 < w ? a + 4 : a, c = y0 + 1 < h ? a + w * 4 : a, e = c + (b - a), i = (y * W + x) * 4;
    for (let k = 0; k < 4; k++) o[i + k] = (d[a + k] * (1 - fx) + d[b + k] * fx) * (1 - fy) + (d[c + k] * (1 - fx) + d[e + k] * fx) * fy;
  }
  return o;
}
/* ---------- BMP: 24 bits opaco o 32 bits con canal alfa (cabecera V4) ---------- */
export function bmp(d, w, h) {
  let al = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { al = true; break; }
  const hd = al ? 122 : 54, row = al ? w * 4 : (w * 3 + 3) & ~3, buf = new ArrayBuffer(hd + row * h), v = new DataView(buf), u = new Uint8Array(buf);
  v.setUint16(0, 0x424d); v.setUint32(2, buf.byteLength, true); v.setUint32(10, hd, true); v.setUint32(14, hd - 14, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, al ? 32 : 24, true); v.setUint32(34, row * h, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  if (al) { v.setUint32(30, 3, true); v.setUint32(54, 0xff0000, true); v.setUint32(58, 0xff00, true); v.setUint32(62, 0xff, true); v.setUint32(66, 0xff000000, true); v.setUint32(70, 0x73524742, true); }
  for (let y = 0; y < h; y++) { let p = hd + (h - 1 - y) * row; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; u[p++] = d[i + 2]; u[p++] = d[i + 1]; u[p++] = d[i]; if (al) u[p++] = d[i + 3]; } }
  return buf;
}
/* Filtro guiado: ajusta una máscara gruesa a los bordes reales de la foto. I y p en 0..1. */
export function guided(I, p, w, h, r, eps) {
  const n = w * h, box = s => { const t = new Float32Array(n), o = new Float32Array(n); for (let y = 0; y < h; y++) { let a = 0, c = 0; for (let x = 0; x < Math.min(r, w); x++) { a += s[y * w + x]; c++; } for (let x = 0; x < w; x++) { if (x + r < w) { a += s[y * w + x + r]; c++; } if (x - r - 1 >= 0) { a -= s[y * w + x - r - 1]; c--; } t[y * w + x] = a / c; } } for (let x = 0; x < w; x++) { let a = 0, c = 0; for (let y = 0; y < Math.min(r, h); y++) { a += t[y * w + x]; c++; } for (let y = 0; y < h; y++) { if (y + r < h) { a += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { a -= t[(y - r - 1) * w + x]; c--; } o[y * w + x] = a / c; } } return o; };
  const mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return o; };
  const mI = box(I), mp = box(p), cII = box(mul(I, I)), cIp = box(mul(I, p)), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = (cIp[i] - mI[i] * mp[i]) / (cII[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
  const A = box(a), B = box(b), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = Math.min(1, Math.max(0, A[i] * I[i] + B[i])); return o;
}

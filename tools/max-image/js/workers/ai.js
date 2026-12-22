// Modelos de IA reales ejecutados en este equipo con ONNX Runtime Web. Las imágenes no salen del navegador.
//  · silueta (U²-Net)         → separar el sujeto del fondo
//  · MI-GAN 512               → rellenar la zona de un objeto borrado
//  · Real-ESRGAN general x4v3 → ampliar resolución
import * as ort from '../../vendor/ort/ort.js';
import { guided } from './pixfx.js';
const base = new URL('../../vendor/', self.location.href), cancelled = new Set(), ses = {};
let ready, gpuWanted = true;
async function gz(paths, on) {
  const rs = []; for (const p of paths) { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p + ' ' + r.status); rs.push(r); }
  const total = rs.reduce((a, r) => a + (+r.headers.get('content-length') || 0), 0), parts = []; let got = 0;
  for (const r of rs) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) on(Math.min(1, got / total)); } }
  const b = new Blob(parts), h = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer();
}
const FILES = { seg: ['models/silueta.gz.bin.00', 'models/silueta.gz.bin.01'], paint: ['models/migan-512.gz.bin'], up: ['models/realesrgan-x4v3.gz.bin'] };
async function session(name, on) {
  if (ses[name]) return ses[name];
  ready ||= (async () => { ort.env.logLevel = 'error'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.wasm.wasmPaths = { mjs: new URL('ort/ort-wasm.js', base).href }; ort.env.wasm.wasmBinary = await gz(['ort/ort-wasm.gz.bin'], p => on(p * .3, 'motor')); })().catch(e => { ready = null; throw e; });
  await ready; const buf = await gz(FILES[name], p => on(.3 + p * .6, 'modelo')); on(.95, 'inicio');
  const make = ep => ort.InferenceSession.create(buf.slice(0), { executionProviders: ep, graphOptimizationLevel: 'all' });
  // silueta usa operaciones enteras que la GPU no acelera: va siempre por CPU.
  if (name !== 'seg' && gpuWanted && navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null)) try { const s = await make(['webgpu']); s.dev = 'GPU'; return ses[name] = s; } catch (e) { console.warn('WebGPU', e.message); }
  const s = await make(['wasm']); s.dev = 'CPU'; return ses[name] = s;
}
const read = (b, w, h) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
const run = async (s, x) => { const r = await s.run({ [s.inputNames[0]]: x }), o = r[s.outputNames[0]], d = o.getData ? await o.getData() : o.data; return d; };
const stop = id => { if (cancelled.delete(id)) throw new DOMException('abort', 'AbortError'); };
const ops = {
  async seg({ bmp }, id, on) {
    const s = await session('seg', on); stop(id); const N = 320, d = read(bmp, N, N), x = new Float32Array(3 * N * N), M = [.485, .456, .406], S = [.229, .224, .225]; let mx = 1; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > mx) mx = d[i];
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (d[i * 4 + c] / mx - M[c]) / S[c];
    const o = await run(s, new ort.Tensor('float32', x, [1, 3, N, N])); stop(id); let lo = 1e9, hi = -1e9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi < .2) throw new Error('nosubject');
    const m = new Uint8ClampedArray(N * N * 4); for (let i = 0; i < N * N; i++) m[i * 4 + 3] = (o[i] - lo) / (hi - lo) * 255;
    const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k)), mc = new OffscreenCanvas(N, N); mc.getContext('2d').putImageData(new ImageData(m, N, N), 0, 0);
    const big = read(mc, w, h), im = read(bmp, w, h), I = new Float32Array(w * h), p = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { I[i] = (.3 * im[i * 4] + .59 * im[i * 4 + 1] + .11 * im[i * 4 + 2]) / 255; p[i] = big[i * 4 + 3] / 255; }
    const g = guided(I, p, w, h, Math.max(3, Math.round(Math.max(w, h) / 130)), 2e-4), out = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const v = Math.min(1, Math.max(0, (g[i] - .12) / .76)); out[i * 4 + 3] = v * v * (3 - 2 * v) * 255; }
    const oc = new OffscreenCanvas(w, h); oc.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0); const r = oc.transferToImageBitmap(); return [{ mask: r, dev: s.dev }, [r]];
  },
  async paint({ bmp, mask }, id, on) { // recorte de 512×512; alfa de la máscara = zona a borrar
    const s = await session('paint', on); stop(id); const N = 512, n = N * N, d = read(bmp, N, N), m = read(mask, N, N), x = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) { const h = m[i * 4 + 3] > 40 ? 1 : 0; x[i] = .5 - h; for (let c = 0; c < 3; c++) x[(c + 1) * n + i] = (d[i * 4 + c] / 127.5 - 1) * (1 - h); }
    const o = await run(s, new ort.Tensor('float32', x, [1, 4, N, N])), out = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = o[c * n + i] * 127.5 + 127.5; out[i * 4 + 3] = 255; }
    const oc = new OffscreenCanvas(N, N); oc.getContext('2d').putImageData(new ImageData(out, N, N), 0, 0); const r = oc.transferToImageBitmap(); return [{ out: r, dev: s.dev }, [r]];
  },
  async up({ bmp, factor }, id, on) {
    const s = await session('up', (p, m) => on(p * .1, m)), w = bmp.width, h = bmp.height, T = 160, P = 10, S = 4, f = factor, W = w * f, H = h * f, c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const src = new OffscreenCanvas(w, h), sx = src.getContext('2d', { willReadFrequently: true }); sx.drawImage(bmp, 0, 0); let alpha = false; const total = Math.ceil(w / T) * Math.ceil(h / T); let k = 0, t0 = 0;
    for (let y = 0; y < h; y += T) for (let X = 0; X < w; X += T) {
      stop(id); if (k === 1) t0 = performance.now();
      const x0 = Math.max(0, X - P), y0 = Math.max(0, y - P), x1 = Math.min(w, X + T + P), y1 = Math.min(h, y + T + P), tw = x1 - x0, th = y1 - y0, d = sx.getImageData(x0, y0, tw, th).data, a = new Float32Array(3 * tw * th);
      for (let i = 0; i < tw * th; i++) { for (let q = 0; q < 3; q++) a[q * tw * th + i] = d[i * 4 + q] / 255; if (d[i * 4 + 3] < 255) alpha = true; }
      const o = await run(s, new ort.Tensor('float32', a, [1, 3, th, tw])), ow = tw * S, oh = th * S, n = ow * oh, im = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { im[i * 4] = o[i] * 255; im[i * 4 + 1] = o[n + i] * 255; im[i * 4 + 2] = o[2 * n + i] * 255; im[i * 4 + 3] = 255; }
      const tc = new OffscreenCanvas(ow, oh); tc.getContext('2d').putImageData(new ImageData(im, ow, oh), 0, 0); const cw = Math.min(T, w - X), ch = Math.min(T, h - y);
      x.drawImage(tc, (X - x0) * S, (y - y0) * S, cw * S, ch * S, X * f, y * f, cw * f, ch * f); k++;
      const left = k > 1 ? Math.round((performance.now() - t0) / (k - 1) * (total - k) / 1000) : null; on(.1 + .9 * k / total, `tile|${k}|${total}|${left ?? ''}`); await new Promise(r => setTimeout(r));
    }
    if (alpha) { x.globalCompositeOperation = 'destination-in'; x.drawImage(bmp, 0, 0, W, H); }
    const r = c.transferToImageBitmap(); return [{ out: r, dev: s.dev }, [r]];
  }
};
let chain = Promise.resolve();
onmessage = ({ data: { id, op, args, cancel } }) => {
  if (cancel) return cancelled.add(id);
  chain = chain.then(async () => { try { if (args.gpu !== undefined) gpuWanted = args.gpu; const [out, tr] = await ops[op](args, id, (progress, msg) => postMessage({ id, progress, msg })); postMessage({ id, out }, tr); } catch (e) { cancelled.delete(id); postMessage({ id, error: e.message || String(e), name: e.name }); } });
};

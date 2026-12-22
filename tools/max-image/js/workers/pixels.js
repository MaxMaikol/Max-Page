// Trabajador de píxeles: mantiene fluida la interfaz mientras se procesan las imágenes.
import { process, warp, bmp } from './pixfx.js';
import UPNG from '../../vendor/upng.js';
const read = (b, w = b.width, h = b.height, bg) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); b.close?.(); return { c, x, w, h }; };
const back = (d, w, h) => { const c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c.transferToImageBitmap(); };
const ops = {
  process({ bmp: b, adj, scale }) { const r = read(b), d = r.x.getImageData(0, 0, r.w, r.h).data, o = process(d, r.w, r.h, adj, scale); const m = back(o, r.w, r.h); return [m, [m]]; },
  warp({ bmp: b, quad, W, H }) { const r = read(b), m = back(warp(r.x.getImageData(0, 0, r.w, r.h).data, r.w, r.h, quad, W, H), W, H); return [m, [m]]; },
  /* Codifica de verdad y devuelve el archivo: el tamaño mostrado siempre es el del archivo final. */
  async encode({ bmp: b, type, quality, colors, w, h, bg }) {
    const r = read(b, w, h, type === 'image/jpeg' ? bg || '#ffffff' : bg);
    if (type === 'image/bmp') return [new Blob([bmp(r.x.getImageData(0, 0, r.w, r.h).data, r.w, r.h)], { type }), []];
    if (type === 'image/png' && colors) { const raw = r.x.getImageData(0, 0, r.w, r.h).data.buffer, q = new Blob([UPNG.encode([raw], r.w, r.h, colors)], { type }), full = await r.c.convertToBlob({ type }); return [q.size < full.size ? q : full, []]; }
    const out = await r.c.convertToBlob({ type, quality }); if (out.type !== type) throw new Error(type); return [out, []];
  }
};
onmessage = async ({ data: { id, op, args } }) => { if (!op) return; try { const [out, tr] = await ops[op](args); postMessage({ id, out }, tr); } catch (e) { postMessage({ id, error: e.message || String(e), name: e.name }); } };

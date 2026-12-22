// Documento: capas (objetos de Fabric.js), mapas de bits inmutables, historial de deshacer y composición final.
import * as F from '../vendor/fabric.min.js';
import { uid, mk, clamp, t, safe, Pool } from './core.js';
import { MAX_AREA, MAX_SIDE } from './config.js';
export { F };
export const px = new Pool('pixels');
export const doc = { id: '', name: '', w: 0, h: 0, bg: '', fav: false, guides: [], open: false };
export const opts = { grid: safe.get('grid', false), gridSize: safe.get('gridSize', 50), snap: safe.get('snap', true) };
export let cv = null;
const subs = {}; export const on = (k, f) => (subs[k] ||= []).push(f); export const emit = (k, v) => subs[k]?.forEach(f => f(v));

/* ---------- Mapas de bits: nunca se modifican una vez guardados en el historial ---------- */
export const bitmaps = new Map();
export const addBmp = c => { const id = uid(); bitmaps.set(id, { c, saved: false }); return id; };
export const cloneCanvas = c => { const n = mk(c.width, c.height); n.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); return n; };
const isNeutral = a => !a || !Object.entries(a).some(([k, v]) => k !== 'amount' && k !== 'filter' && v) && !(a.filter && a.amount > 0);
const views = new Map(); // resultado de ajustes por capa
const keyOf = m => m.bmp + JSON.stringify(m.adj || {});
export async function viewOf(m) {
  const b = bitmaps.get(m.bmp); if (!b) throw new Error(t('Falta una imagen de este proyecto.')); if (isNeutral(m.adj)) return b.c;
  const k = keyOf(m); if (views.has(k)) return views.get(k);
  const out = await px.run('process', { bmp: await createImageBitmap(b.c), adj: m.adj, scale: 1 }), c = mk(b.c.width, b.c.height); c.getContext('2d').drawImage(out, 0, 0); out.close();
  views.set(k, c); if (views.size > 14) for (const q of [...views.keys()].slice(0, views.size - 14)) if (!layers().some(o => o.mx.bmp && keyOf(o.mx) === q)) views.delete(q);
  return c;
}
/* Vista previa rápida: procesa una copia reducida mientras se mueve el control. Solo hay una petición en curso. */
const small = new Map(); let live = null, liveNext = null;
export async function preview(o, adj) {
  if (live) { liveNext = [o, adj]; return; } live = true;
  try {
    const b = bitmaps.get(o.mx.bmp)?.c; if (!b) return; const s = Math.min(1, 900 / Math.max(b.width, b.height));
    let sm = small.get(o.mx.bmp); if (!sm) { sm = mk(b.width * s, b.height * s); const x = sm.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, sm.width, sm.height); small.clear(); small.set(o.mx.bmp, sm); }
    const out = await px.run('process', { bmp: await createImageBitmap(sm), adj, scale: s });
    if (!o.canvas) { out.close(); return; }
    const c = o._pv ||= mk(b.width, b.height), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(out, 0, 0, c.width, c.height); out.close(); o.setElement(c); cv.requestRenderAll();
  } finally { live = null; if (liveNext) { const n = liveNext; liveNext = null; preview(...n); } }
}
export async function setAdj(o, adj) { liveNext = null; o.mx.adj = adj; const tk = o.mx._t = uid(); const v = await viewOf(o.mx); while (live) await new Promise(r => setTimeout(r, 15)); if (o.mx._t !== tk || !o.canvas) return; o.setElement(v); o._pv = null; cv.requestRenderAll(); }

/* ---------- Capas ---------- */
export const layers = () => cv ? cv.getObjects().filter(o => o.mx) : [];
export const byId = id => layers().find(o => o.mx.id === id);
export const active = () => { const a = cv?.getActiveObject(); return a?.mx ? a : null; };
export const actives = () => cv?.getActiveObjects().filter(o => o.mx) || [];
const KEYS = ['left', 'top', 'scaleX', 'scaleY', 'angle', 'flipX', 'flipY', 'opacity', 'skewX', 'skewY', 'globalCompositeOperation', 'visible'];
const META = m => ({ id: m.id, name: m.name, kind: m.kind, bmp: m.bmp, adj: m.adj ? { ...m.adj } : undefined, locked: !!m.locked });
export const style = o => { o.set({ borderColor: '#B66AFF', cornerColor: '#fff', cornerStrokeColor: '#8B45FF', cornerStyle: 'rect', cornerSize: 10, touchCornerSize: 26, transparentCorners: false, borderScaleFactor: 1.5, padding: 0 }); lock(o); return o; };
export const lock = o => o.set({ selectable: !o.mx.locked, evented: !o.mx.locked, hasControls: !o.mx.locked });
function pack(o) { const m = META(o.mx); if (m.kind === 'raster') { const p = {}; for (const k of KEYS) p[k] = o[k]; if (o.shadow) p.shadow = o.shadow.toObject(); return { mx: m, p }; } return { mx: m, o: o.toObject() }; }
export async function build(l) {
  let o; if (l.mx.kind === 'raster') { const { shadow, ...p } = l.p; o = new F.FabricImage(await viewOf(l.mx), p); if (shadow) o.set('shadow', new F.Shadow(shadow)); }
  else [o] = await F.util.enlivenObjects([JSON.parse(JSON.stringify(l.o))]);
  o.mx = META(l.mx); return style(o);
}
/** Ejecuta algo con las coordenadas absolutas aunque haya varias capas seleccionadas a la vez. */
function absolute(fn) { const a = cv.getActiveObject(); if (!a || a.mx) return fn(); const list = a.getObjects(); quiet++; cv.discardActiveObject(); const r = fn(); cv.setActiveObject(new F.ActiveSelection(list, { canvas: cv })); quiet--; return r; }
let quiet = 0;
export const snapshot = () => absolute(() => ({ w: doc.w, h: doc.h, bg: doc.bg, guides: doc.guides.map(g => ({ ...g })), layers: layers().map(pack) }));

/* ---------- Historial ---------- */
let hist = [], idx = -1; export const canUndo = () => idx > 0, canRedo = () => idx < hist.length - 1;
export function commit(label) {
  if (!doc.open) return; hist.length = idx + 1; hist.push({ label, s: snapshot(), a: active()?.mx.id }); 
  // Límite por memoria: se descartan los pasos más antiguos si las imágenes distintas superan 120 megapíxeles.
  for (;;) { const seen = new Set(); let area = 0; for (const h of hist) for (const l of h.s.layers) if (l.mx.bmp && !seen.has(l.mx.bmp)) { seen.add(l.mx.bmp); const b = bitmaps.get(l.mx.bmp); if (b) area += b.c.width * b.c.height; } if (hist.length > 60 || (area > 120e6 && hist.length > 3)) hist.shift(); else { for (const k of bitmaps.keys()) if (!seen.has(k)) bitmaps.delete(k); break; } }
  idx = hist.length - 1; emit('change', label);
}
let busyR = Promise.resolve();
export const step = d => busyR = busyR.then(async () => { const n = hist[idx + d]; if (!n) return; idx += d; await restore(n.s, n.a); emit('change', null); }).catch(console.error);
export async function restore(s, sel) {
  const objs = await Promise.all(s.layers.map(build)); quiet++; cv.discardActiveObject(); cv.remove(...cv.getObjects()); doc.w = s.w; doc.h = s.h; doc.bg = s.bg; doc.guides = (s.guides || []).map(g => ({ ...g })); objs.forEach(o => cv.add(o)); quiet--;
  const a = sel && byId(sel); if (a && !a.mx.locked) cv.setActiveObject(a); cv.requestRenderAll(); emit('select'); emit('size');
}
export async function openDoc(meta, s) {
  Object.assign(doc, { id: meta.id || uid(), name: meta.name, fav: !!meta.fav, open: false }); hist = []; idx = -1; views.clear(); small.clear(); await restore(s); doc.open = true; const top = layers().at(-1); if (top && !top.mx.locked) cv.setActiveObject(top); commit('open'); fit();
}
export function closeDoc() { doc.open = false; hist = []; idx = -1; if (cv) { quiet++; cv.discardActiveObject(); cv.remove(...cv.getObjects()); quiet--; } bitmaps.clear(); views.clear(); small.clear(); }

/* ---------- Alta de capas ---------- */
export const nextName = base => { const n = new Set(layers().map(o => o.mx.name)); let i = 1; while (n.has(`${base} ${i}`)) i++; return `${base} ${i}`; };
export function add(o, kind, name, { label = 'add', at, select = true, more = {} } = {}) { o.mx = { id: uid(), name, kind, ...more }; style(o); if (at === undefined) cv.add(o); else cv.insertAt(at, o); if (select) cv.setActiveObject(o); cv.requestRenderAll(); if (label) commit(label); return o; }
export function addRaster(c, name, { left, top, fitTo, ...r } = {}) {
  const o = new F.FabricImage(c, { left: 0, top: 0 }); if (fitTo) { const s = Math.min(1, doc.w / c.width, doc.h / c.height); o.scale(s); }
  o.set({ left: left ?? (doc.w - c.width * o.scaleX) / 2, top: top ?? (doc.h - c.height * o.scaleY) / 2 }); return add(o, 'raster', name, { ...r, more: { bmp: addBmp(c) } });
}
/** Sustituye los píxeles de una capa conservando su sitio y tamaño visibles. */
export async function setPixels(o, c, label) { const W = o.width * o.scaleX, H = o.height * o.scaleY; o.mx.bmp = addBmp(c); const v = await viewOf(o.mx); o.setElement(v); o._pv = null; o.set({ width: c.width, height: c.height, scaleX: W / c.width, scaleY: H / c.height }); o.setCoords(); cv.requestRenderAll(); if (label) commit(label); }

/* ---------- Composición ---------- */
export async function render({ scale = 1, bg = doc.bg, list, w = doc.w, h = doc.h } = {}) {
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale)); if (W > 16000 || H > 16000 || W * H > MAX_AREA * 1.3) throw new Error(t('La imagen resultante sería demasiado grande ({w} × {h}).', { w: W, h: H }));
  const s = snapshot(), sc = new F.StaticCanvas(document.createElement('canvas'), { width: W, height: H, enableRetinaScaling: false, renderOnAddRemove: false, skipOffscreen: false });
  const objs = await Promise.all(s.layers.filter(l => !list || list.includes(l.mx.id)).map(build)); objs.forEach(o => { o.objectCaching = false; }); sc.add(...objs); sc.setViewportTransform([W / w, 0, 0, H / h, 0, 0]); if (bg) sc.backgroundColor = bg; sc.renderAll(); return sc.getElement();
}
export const checkSize = (w, h) => { if (!(w >= 1 && h >= 1)) throw new Error(t('Escribe un ancho y un alto válidos.')); if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_AREA) throw new Error(t('El tamaño máximo es {a} px por lado y {b} megapíxeles.', { a: MAX_SIDE, b: MAX_AREA / 1e6 })); };
/** Mueve, escala, gira o refleja todo el documento sin perder calidad de las capas. */
export function transformAll(m, w, h, label) {
  absolute(() => { for (const o of layers()) { const q = F.util.multiplyTransformMatrices(m, o.calcTransformMatrix()); const d = F.util.qrDecompose(q); o.set({ flipX: false, flipY: false, scaleX: d.scaleX, scaleY: d.scaleY, skewX: d.skewX, skewY: 0, angle: d.angle }); o.setPositionByOrigin(new F.Point(d.translateX, d.translateY), 'center', 'center'); o.setCoords(); } });
  const same = doc.w === Math.round(w) && doc.h === Math.round(h); doc.w = Math.round(w); doc.h = Math.round(h); if (!same) { doc.guides = []; fit(); } cv.requestRenderAll(); emit('size'); if (label) commit(label);
}

/* ---------- Lienzo, zoom y superposición ---------- */
export const ui = { mask: null, crosshair: null, snapLines: [], hold: false }; let host;
export const zoom = () => cv?.getZoom() || 1;
export function setZoom(z, p) { z = clamp(z, .02, 32); cv.zoomToPoint(p || new F.Point(cv.width / 2, cv.height / 2), z); cv.requestRenderAll(); emit('zoom'); }
export function fit(k = .92) { if (!cv || !doc.w) return; const z = Math.min(cv.width / doc.w, cv.height / doc.h) * k; cv.setViewportTransform([z, 0, 0, z, (cv.width - doc.w * z) / 2, (cv.height - doc.h * z) / 2]); emit('zoom'); }
export function pan(dx, dy) { const v = cv.viewportTransform.slice(); v[4] += dx; v[5] += dy; cv.setViewportTransform(v); emit('zoom'); }
export function mount(node) {
  host = node; const e = document.createElement('canvas'); node.append(e);
  cv = new F.Canvas(e, { preserveObjectStacking: true, controlsAboveOverlay: true, selectionColor: '#8B45FF22', selectionBorderColor: '#B66AFF', fireMiddleClick: true, uniformScaling: true, targetFindTolerance: 4 });
  let tile; cv._renderBackground = ctx => { const v = cv.viewportTransform, r = cv.getRetinaScaling(); ctx.save(); ctx.setTransform(r, 0, 0, r, 0, 0); if (!tile) { const c = mk(20, 20), x = c.getContext('2d'); x.fillStyle = '#2a2436'; x.fillRect(0, 0, 20, 20); x.fillStyle = '#1d1828'; x.fillRect(0, 0, 10, 10); x.fillRect(10, 10, 10, 10); tile = ctx.createPattern(c, 'repeat'); } if (doc.w) { ctx.fillStyle = doc.bg || tile; ctx.fillRect(v[4], v[5], doc.w * v[0], doc.h * v[0]); } ctx.restore(); };
  cv._renderOverlay = ctx => {
    if (!doc.w) return; const v = cv.viewportTransform, z = v[0], r = cv.getRetinaScaling(), x0 = v[4], y0 = v[5], W = doc.w * z, H = doc.h * z, cw = cv.width, ch = cv.height; ctx.save(); ctx.setTransform(r, 0, 0, r, 0, 0);
    if (ui.mask) { ctx.globalAlpha = .55; ctx.drawImage(ui.mask, x0, y0, W, H); ctx.globalAlpha = 1; }
    ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.rect(x0, y0, W, H); ctx.fillStyle = '#0b0713'; ctx.globalAlpha = .93; ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = '#B66AFF88'; ctx.lineWidth = 1; ctx.strokeRect(x0 - .5, y0 - .5, W + 1, H + 1);
    if (opts.grid && opts.gridSize * z > 4) { ctx.beginPath(); for (let x = opts.gridSize; x < doc.w; x += opts.gridSize) { ctx.moveTo(Math.round(x0 + x * z) + .5, y0); ctx.lineTo(Math.round(x0 + x * z) + .5, y0 + H); } for (let y = opts.gridSize; y < doc.h; y += opts.gridSize) { ctx.moveTo(x0, Math.round(y0 + y * z) + .5); ctx.lineTo(x0 + W, Math.round(y0 + y * z) + .5); } ctx.strokeStyle = '#E0B7FF40'; ctx.stroke(); }
    const line = (g, c) => { ctx.beginPath(); if (g.v) { const x = Math.round(x0 + g.p * z) + .5; ctx.moveTo(x, 0); ctx.lineTo(x, ch); } else { const y = Math.round(y0 + g.p * z) + .5; ctx.moveTo(0, y); ctx.lineTo(cw, y); } ctx.strokeStyle = c; ctx.stroke(); };
    doc.guides.forEach(g => line(g, '#67e8f9cc')); ui.snapLines.forEach(g => line(g, '#ff9df5')); ui.draw?.(ctx, z, x0, y0); ctx.restore();
  };
  const size = () => { const w = node.clientWidth, h = node.clientHeight; if (w && h && (w !== cv.width || h !== cv.height)) { cv.setDimensions({ width: w, height: h }); if (doc.w) fit(); } }; new ResizeObserver(size).observe(node); size();
  const sel = () => { if (!quiet) emit('select'); }; cv.on('selection:created', sel); cv.on('selection:updated', sel); cv.on('selection:cleared', sel);
  cv.on('object:modified', () => { ui.snapLines = []; commit('transform'); emit('select'); }); cv.on('text:editing:exited', ({ target }) => { if (!target.text.trim()) cv.remove(target); commit('text'); emit('select'); });
  cv.on('object:moving', ({ target, e }) => { snapMove(target, e); emit('moving'); }); cv.on('object:scaling', () => emit('moving')); cv.on('object:rotating', ({ target, e }) => { if (e.shiftKey) target.rotate(Math.round(target.angle / 15) * 15); emit('moving'); }); cv.on('mouse:up', () => { if (ui.snapLines.length) { ui.snapLines = []; cv.requestRenderAll(); } });
  return cv;
}
function snapMove(o, e) {
  ui.snapLines = []; if (!opts.snap || e?.altKey) return; const z = zoom(), tol = 7 / z, b = o.getBoundingRect(), V = [0, doc.w / 2, doc.w], H = [0, doc.h / 2, doc.h]; doc.guides.forEach(g => (g.v ? V : H).push(g.p));
  const sel = new Set(actives()); for (const q of layers()) if (!sel.has(q) && q.visible) { const r = q.getBoundingRect(); V.push(r.left, r.left + r.width / 2, r.left + r.width); H.push(r.top, r.top + r.height / 2, r.top + r.height); }
  const near = (list, pts) => { let best = null; for (const s of list) for (const p of pts) { const d = s - p; if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, s }; } return best; };
  let x = near(V, [b.left, b.left + b.width / 2, b.left + b.width]), y = near(H, [b.top, b.top + b.height / 2, b.top + b.height]);
  if (!x && opts.grid) { const s = Math.round(b.left / opts.gridSize) * opts.gridSize; if (Math.abs(s - b.left) < tol) x = { d: s - b.left }; } if (!y && opts.grid) { const s = Math.round(b.top / opts.gridSize) * opts.gridSize; if (Math.abs(s - b.top) < tol) y = { d: s - b.top }; }
  if (x) { o.left += x.d; if (x.s !== undefined) ui.snapLines.push({ v: true, p: x.s }); } if (y) { o.top += y.d; if (y.s !== undefined) ui.snapLines.push({ v: false, p: y.s }); } o.setCoords();
}

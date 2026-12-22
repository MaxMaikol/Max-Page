// Herramientas sobre el lienzo: pincel, borrador, máscara, formas, texto, cuentagotas, mano y guías.
import { F, cv, doc, ui, layers, active, addRaster, add, nextName, addBmp, bitmaps, cloneCanvas, viewOf, commit, zoom, setZoom, pan, emit, on } from './doc.js';
import { mk, t, toast, safe, $ } from './core.js';
export const tool = { name: 'select', color: safe.get('color', '#B66AFF'), color2: safe.get('color2', '#120B20'), size: safe.get('size', 24), opacity: 100, hard: 100, fill: true, stroke: true, strokeW: 6, font: 'Space Grotesk', fontSize: 64, maskMode: 'add' };
const LABEL = { rect: 'Rectángulo', ellipse: 'Círculo', line: 'Línea', arrow: 'Flecha' };
export function setTool(n) {
  if (cv.getActiveObject()?.isEditing) cv.getActiveObject().exitEditing();
  tool.name = n; const sel = n === 'select'; cv.selection = sel; cv.skipTargetFind = !sel; if (!sel && !['brush', 'erase', 'mask', 'hand', 'pick'].includes(n)) cv.discardActiveObject();
  ui.mask = n === 'mask' ? ui.mask || mk(doc.w, doc.h) : null; cv.defaultCursor = sel ? 'default' : n === 'hand' ? 'grab' : n === 'text' ? 'text' : 'crosshair'; cv.setCursor(cv.defaultCursor); cv.requestRenderAll(); emit('tool');
}
let act = null, ptr = null; const pts = new Map(); let space = false, pinch = null;
const inv = o => F.util.invertTransform(o.calcTransformMatrix());
/* ---------- Trazo: se dibuja aparte y solo se recompone la zona que cambia ---------- */
function beginStroke(p, erase) {
  let o = active(); if (o && o.mx.locked) return toast(t('La capa está bloqueada.'), 'warn');
  if (erase && (!o || o.mx.kind !== 'raster')) return toast(t(o ? 'Esta capa es editable (texto o forma). Conviértela en imagen desde Propiedades para poder borrarla.' : 'Selecciona primero una capa de imagen.'), 'warn');
  if (!o || o.mx.kind !== 'raster') { const c = mk(doc.w, doc.h); o = addRaster(c, nextName(t('Dibujo')), { left: 0, top: 0, label: null }); }
  if (!o.visible) return toast(t('La capa está oculta.'), 'warn');
  const src = bitmaps.get(o.mx.bmp).c, out = cloneCanvas(src), ink = mk(src.width, src.height), m = inv(o), sc = Math.hypot(m[0], m[1]) || 1;
  const adj = o.mx.adj && JSON.stringify(o.mx.adj) !== '{}'; act = { k: 'stroke', o, src, out, ink, ix: ink.getContext('2d'), ox: out.getContext('2d'), m, r: Math.max(.5, tool.size * sc / 2), erase, last: null, adj }; o.setElement(out); strokeTo(p);
}
const loc = (o, m, p) => { const q = new F.Point(p.x, p.y).transform(m); return { x: q.x + o.width / 2, y: q.y + o.height / 2 }; };
function strokeTo(p) {
  const a = act, q = loc(a.o, a.m, p), l = a.last || q, r = a.r, x = a.ix, hard = tool.hard / 100;
  x.fillStyle = x.strokeStyle = a.erase ? '#000' : tool.color;
  if (hard > .97) { x.lineCap = x.lineJoin = 'round'; x.lineWidth = r * 2; x.beginPath(); x.moveTo(l.x, l.y); x.lineTo(q.x + .01, q.y); x.stroke(); }
  else { const d = Math.hypot(q.x - l.x, q.y - l.y), st = Math.max(1, r * .18), n = Math.max(1, Math.ceil(d / st)); if (!a.tip) { const s = Math.ceil(r * 2) + 2, c = a.tip = mk(s, s), g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, r * hard * .9, s / 2, s / 2, r); const col = x.fillStyle; gr.addColorStop(0, col); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, s, s); } x.globalAlpha = .28 + hard * .5; for (let i = a.last ? 1 : 0; i <= n; i++) x.drawImage(a.tip, l.x + (q.x - l.x) * i / n - a.tip.width / 2, l.y + (q.y - l.y) * i / n - a.tip.height / 2); x.globalAlpha = 1; }
  a.last = q; const X = Math.floor(Math.max(0, Math.min(l.x, q.x) - r - 2)), Y = Math.floor(Math.max(0, Math.min(l.y, q.y) - r - 2)), W = Math.ceil(Math.min(a.out.width, Math.max(l.x, q.x) + r + 2)) - X, H = Math.ceil(Math.min(a.out.height, Math.max(l.y, q.y) + r + 2)) - Y;
  if (W > 0 && H > 0) { const c = a.ox; c.globalCompositeOperation = 'copy'; c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); c.globalCompositeOperation = 'source-over'; c.clearRect(X, Y, W, H); c.drawImage(a.src, X, Y, W, H, X, Y, W, H); c.globalCompositeOperation = a.erase ? 'destination-out' : 'source-over'; c.globalAlpha = tool.opacity / 100; c.drawImage(a.ink, X, Y, W, H, X, Y, W, H); c.restore(); }
  a.o.dirty = true; cv.requestRenderAll();
}
async function endStroke() { const a = act; act = null; a.o.mx.bmp = addBmp(a.out); if (a.adj) a.o.setElement(await viewOf(a.o.mx)); cv.requestRenderAll(); commit(a.erase ? 'erase' : 'brush'); }
/* ---------- Máscara para borrar objetos ---------- */
function maskTo(p) { const x = ui.mask.getContext('2d'), l = act.last || p; x.globalCompositeOperation = tool.maskMode === 'add' ? 'source-over' : 'destination-out'; x.strokeStyle = '#ff4fd8'; x.lineCap = 'round'; x.lineWidth = tool.size; x.beginPath(); x.moveTo(l.x, l.y); x.lineTo(p.x + .01, p.y); x.stroke(); act.last = p; cv.requestRenderAll(); }
/* ---------- Formas ---------- */
export function arrowPath(dx, dy, w) { const L = Math.max(1, Math.hypot(dx, dy)), h = Math.min(L * .6, w * 4.2), ux = dx / L, uy = dy / L, bx = dx - ux * h, by = dy - uy * h, s = h * .55, k = w / 2, nx = -uy, ny = ux; return `M ${nx * k} ${ny * k} L ${bx + nx * k} ${by + ny * k} L ${bx + nx * s} ${by + ny * s} L ${dx} ${dy} L ${bx - nx * s} ${by - ny * s} L ${bx - nx * k} ${by - ny * k} L ${-nx * k} ${-ny * k} Z`; }
function shape(a, p, e) {
  let dx = p.x - a.p.x, dy = p.y - a.p.y; const k = tool.name, st = { stroke: tool.stroke || k === 'line' ? tool.color : null, strokeWidth: tool.stroke || k === 'line' ? tool.strokeW : 0, fill: tool.fill ? tool.color2 : 'transparent', strokeUniform: true };
  if (e.shiftKey) { if (k === 'rect' || k === 'ellipse') { const s = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * s; dy = Math.sign(dy || 1) * s; } else { const an = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(dx, dy); dx = Math.cos(an) * L; dy = Math.sin(an) * L; } }
  if (Math.hypot(dx, dy) < 3) return null; const l = Math.min(a.p.x, a.p.x + dx), tp = Math.min(a.p.y, a.p.y + dy), w = Math.abs(dx), h = Math.abs(dy);
  if (k === 'rect') return new F.Rect({ ...st, left: l, top: tp, width: w, height: h }); if (k === 'ellipse') return new F.Ellipse({ ...st, left: l, top: tp, rx: w / 2, ry: h / 2 });
  if (k === 'line') return new F.Path(`M 0 0 L ${dx} ${dy}`, { ...st, fill: null, strokeLineCap: 'round', left: l - st.strokeWidth / 2, top: tp - st.strokeWidth / 2 });
  const o = new F.Path(arrowPath(dx, dy, Math.max(1, tool.strokeW)), { fill: tool.color, strokeWidth: 0 }); o.setPositionByOrigin(new F.Point(a.p.x + o.pathOffset.x, a.p.y + o.pathOffset.y), 'center', 'center'); return o;
}
export function addText(p, text = t('Escribe aquí')) { const o = new F.IText(text, { left: p.x, top: p.y, fontFamily: tool.font, fontSize: tool.fontSize, fill: tool.color, strokeWidth: 0, stroke: '#000000', paintFirst: 'stroke', strokeLineJoin: 'round' }); return add(o, 'text', nextName(t('Texto')), { label: null }); }

/* ---------- Eventos ---------- */
export function bind(node) {
  // Con las demás herramientas, un clic no debe quitar la capa elegida.
  const clear = cv._shouldClearSelection; cv._shouldClearSelection = function (...a) { return tool.name === 'select' && !space && clear.apply(this, a); };
  cv.on('mouse:down', ({ e, scenePoint: p, target }) => {
    if (pinch || act) return; const n = tool.name; ptr = p;
    if (e.button === 1 || space || n === 'hand') { act = { k: 'pan', x: e.clientX, y: e.clientY }; cv.selection = false; cv.setCursor('grabbing'); return; } if (e.button) return;
    if (n === 'select' && !target) { const g = doc.guides.find(g => Math.abs((g.v ? p.x : p.y) - g.p) * zoom() < 5); if (g) { act = { k: 'guide', g }; cv.selection = false; } return; }
    if (n === 'brush' || n === 'erase') beginStroke(p, n === 'erase'); else if (n === 'mask') { act = { k: 'mask' }; maskTo(p); } else if (LABEL[n]) act = { k: 'shape', p };
    else if (n === 'pick') { const c = cv.lowerCanvasEl, r = cv.getRetinaScaling(), v = cv.getViewportPoint(e), d = c.getContext('2d').getImageData(v.x * r, v.y * r, 1, 1).data; tool.color = '#' + [d[0], d[1], d[2]].map(q => q.toString(16).padStart(2, '0')).join(''); emit('tool'); }
    else if (n === 'text') { const o = addText(p); setTool('select'); cv.setActiveObject(o); o.enterEditing(); o.selectAll(); }
  });
  cv.on('mouse:move', ({ e, scenePoint: p }) => {
    ptr = p; emit('cursor', p); if (ui.cursor) cv.requestRenderAll(); if (!act || pinch) return;
    if (act.k === 'pan') { pan(e.clientX - act.x, e.clientY - act.y); act.x = e.clientX; act.y = e.clientY; }
    else if (act.k === 'stroke') strokeTo(p); else if (act.k === 'mask') maskTo(p); else if (act.k === 'guide') { act.g.p = Math.round(act.g.v ? p.x : p.y); cv.requestRenderAll(); }
    else if (act.k === 'shape') { if (act.o) cv.remove(act.o); act.o = shape(act, p, e); if (act.o) { act.o.evented = false; cv.add(act.o); } cv.requestRenderAll(); }
  });
  cv.on('mouse:up', () => finish());
  /* Círculo del pincel */
  ui.draw = (ctx, z, x0, y0) => { if (!['brush', 'erase', 'mask'].includes(tool.name) || !ptr) return; ctx.beginPath(); ctx.arc(x0 + ptr.x * z, y0 + ptr.y * z, Math.max(1.5, tool.size * z / 2), 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#000a'; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke(); }; ui.cursor = true;
  node.addEventListener('wheel', e => { e.preventDefault(); if (e.shiftKey) return pan(-(e.deltaY || e.deltaX), 0); const r = node.getBoundingClientRect(); setZoom(zoom() * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), new F.Point(e.clientX - r.left, e.clientY - r.top)); }, { passive: false });
  /* Dos dedos: zoom y desplazamiento */
  node.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, e); if (pts.size === 2) { cancel(); const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; cv.selection = false; } }, true);
  addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (!pinch || pts.size < 2) return; const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2, r = node.getBoundingClientRect(); pan(x - pinch.x, y - pinch.y); setZoom(zoom() * d / pinch.d, new F.Point(x - r.left, y - r.top)); pinch = { d, x, y }; });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2 && pinch) { pinch = null; cv.selection = tool.name === 'select'; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keyup', e => { if (e.code === 'Space') { space = false; cv?.setCursor(cv.defaultCursor); } });
}
export const holdSpace = () => { space = true; cv.setCursor('grab'); };
function cancel() { if (act?.k === 'stroke') { act.o.setElement(act.src); } if (act?.o && act.k === 'shape') cv.remove(act.o); act = null; cv.requestRenderAll(); }
function finish() {
  const a = act; if (!a) return; if (a.k === 'stroke') return endStroke(); act = null;
  if (a.k === 'pan') { cv.selection = tool.name === 'select'; cv.setCursor(cv.defaultCursor); }
  if (a.k === 'guide') { cv.selection = true; if (a.g.p < 0 || a.g.p > (a.g.v ? doc.w : doc.h)) doc.guides = doc.guides.filter(g => g !== a.g); cv.requestRenderAll(); commit('guide'); }
  if (a.k === 'shape' && a.o) { cv.remove(a.o); const k = tool.name; add(a.o, k, nextName(t(LABEL[k]))); setTool('select'); cv.setActiveObject(a.o); }
}
/* ---------- Reglas ---------- */
export function rulers(top, left) {
  const draw = () => {
    if (!cv || !doc.w) return; const dpr = devicePixelRatio || 1, v = cv.viewportTransform, z = v[0]; let st = 1; for (const s of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]) { st = s; if (s * z >= 62) break; }
    for (const [c, vert] of [[top, false], [left, true]]) { const L = vert ? cv.height : cv.width; c.width = (vert ? 20 : L) * dpr; c.height = (vert ? L : 20) * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); x.fillStyle = '#120B20'; x.fillRect(0, 0, 9999, 9999); x.fillStyle = x.strokeStyle = '#9086a3'; x.font = '10px "DM Mono",monospace'; const o = vert ? v[5] : v[4]; x.beginPath(); for (let i = Math.floor(-o / z / st) * st; i * z + o < L; i += st) { const p = Math.round(i * z + o) + .5; if (vert) { x.moveTo(12, p); x.lineTo(20, p); x.save(); x.translate(9, p + 3); x.rotate(-Math.PI / 2); x.fillText(i, 0, 0); x.restore(); } else { x.moveTo(p, 12); x.lineTo(p, 20); x.fillText(i, p + 3, 10); } } x.stroke(); }
  };
  on('zoom', draw); on('size', draw);
  for (const [c, vert] of [[top, false], [left, true]]) c.addEventListener('pointerdown', e => { if (!doc.open) return; e.preventDefault(); const g = { v: vert, p: -99 }, r = $('.stage').getBoundingClientRect(); doc.guides.push(g); const mv = q => { const m = cv.viewportTransform; g.p = Math.round(vert ? (q.clientX - r.left - m[4]) / m[0] : (q.clientY - r.top - m[5]) / m[0]); cv.requestRenderAll(); }; const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (g.p < 0 || g.p > (vert ? doc.w : doc.h)) doc.guides = doc.guides.filter(q => q !== g); cv.requestRenderAll(); commit('guide'); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
}

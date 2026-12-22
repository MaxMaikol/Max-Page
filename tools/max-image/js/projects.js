// Proyectos: guardado automático y manual, versiones, recuperación e intercambio en archivo .maximage
import * as db from './idb.js';
import { doc, bitmaps, snapshot, openDoc, render, on, emit, px } from './doc.js';
import { uid, mk, debounce, t, lib, toast, fail, safe } from './core.js';
export const state = { dirty: false, saving: null, at: 0 };
// Se codifica en segundo plano: canvas.toBlob puede quedarse esperando a que la página esté inactiva.
const enc = async (c, type, quality) => { const b = await createImageBitmap(c); return px.run('encode', { bmp: b, type, quality }, [b]); };
const thumb = async () => enc(await render({ scale: Math.min(1, 360 / Math.max(doc.w, doc.h)) }), 'image/webp', .8);
const png = c => enc(c, 'image/png');
async function write(manual) {
  if (!doc.open) return; const id = doc.id, s = snapshot(), meta = { id, name: doc.name, fav: doc.fav, w: doc.w, h: doc.h };
  for (const b of new Set(s.layers.map(l => l.mx.bmp).filter(Boolean))) { const e = bitmaps.get(b); if (e && !e.saved) { await db.put('bitmaps', { id: b, blob: await png(e.c) }); e.saved = true; } }
  const old = await db.get('projects', id), now = Date.now(), th = await thumb();
  await db.put('projects', { ...meta, origin: old?.origin || s.layers.find(l => l.mx.bmp)?.mx.bmp, state: s, thumb: th, created: old?.created || now, updated: now });
  if (manual) { await db.put('versions', { id: uid(), project: id, name: meta.name, at: now, state: s, thumb: th }); const v = (await db.all('versions')).filter(x => x.project === id).sort((a, b) => b.at - a.at); if (v.length > 15) await db.del('versions', v.slice(15).map(x => x.id)); }
  if (doc.id === id) { state.dirty = false; state.at = now; } emit('saved');
}
export const save = manual => { auto.cancel(); return state.saving = (state.saving || Promise.resolve()).catch(() => {}).then(() => write(manual)); };
const auto = debounce(() => save(false).catch(e => fail(e, t('No se pudo guardar el proyecto.'))), 1500);
on('change', () => { state.dirty = true; emit('saved'); if (safe.get('autosave', true)) auto(); });
addEventListener('beforeunload', e => { if (doc.open && state.dirty) { save(false); e.preventDefault(); } });
addEventListener('visibilitychange', () => { if (document.hidden && doc.open && state.dirty && safe.get('autosave', true)) save(false).catch(() => {}); });
export async function loadBmps(s) { for (const l of s.layers) { const b = l.mx.bmp; if (!b || bitmaps.has(b)) continue; const r = await db.get('bitmaps', b); if (!r) throw new Error(t('Falta una imagen de este proyecto.')); const i = await createImageBitmap(r.blob), c = mk(i.width, i.height); c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0); i.close(); bitmaps.set(b, { c, saved: true }); } }
export async function openProject(id, version) { const p = await db.get('projects', id), v = version && await db.get('versions', version), src = v || p; if (!src) throw new Error(t('No se encontró el proyecto.')); bitmaps.clear(); await loadBmps(src.state); await openDoc({ id, name: p?.name || v.name, fav: p?.fav }, src.state); if (!v) { state.dirty = false; auto.cancel(); emit('saved'); } }
/** Imagen con la que empezó el proyecto, para comparar antes y después. */
export async function original(id, fallback) { const p = await db.get('projects', id), k = p?.origin || fallback.mx.bmp, b = bitmaps.get(k)?.c; if (b) return b; const r = await db.get('bitmaps', k); return r ? createImageBitmap(r.blob) : bitmaps.get(fallback.mx.bmp).c; }
export const list = async () => (await db.all('projects')).sort((a, b) => b.updated - a.updated);
export const versions = async () => (await db.all('versions')).sort((a, b) => b.at - a.at);
export async function patch(id, p) { const x = await db.get('projects', id); if (x) await db.put('projects', { ...x, ...p }); }
export async function remove(id) { await db.del('projects', id); await db.del('versions', (await db.all('versions')).filter(v => v.project === id).map(v => v.id)); await gc(); }
/** Borra las imágenes que ya no usa ningún proyecto ni versión. */
export async function gc() { const use = new Set(bitmaps.keys()); for (const s of [...await db.all('projects'), ...await db.all('versions')]) { if (s.origin) use.add(s.origin); s.state.layers.forEach(l => l.mx.bmp && use.add(l.mx.bmp)); } const k = (await db.keys('bitmaps')).filter(b => !use.has(b)); if (k.length) await db.del('bitmaps', k); }
export async function duplicate(id) { const p = await db.get('projects', id), now = Date.now(); await db.put('projects', { ...p, id: uid(), name: p.name + ' ' + t('(copia)'), fav: false, created: now, updated: now }); }
/* Archivo de intercambio: ZIP con el documento y sus imágenes */
export async function toFile(id) { await lib('vendor/jszip.min.js'); const p = await db.get('projects', id), z = new window.JSZip(); z.file('project.json', JSON.stringify({ app: 'MAX IMAGE', v: 1, name: p.name, state: p.state })); for (const b of new Set(p.state.layers.map(l => l.mx.bmp).filter(Boolean))) z.file('bitmaps/' + b + '.png', (await db.get('bitmaps', b)).blob); return z.generateAsync({ type: 'blob' }); }
export async function fromFile(f) {
  await lib('vendor/jszip.min.js'); let z, j; try { z = await window.JSZip.loadAsync(f); j = JSON.parse(await z.file('project.json').async('string')); } catch { throw new Error(t('El archivo no es un proyecto de MAX IMAGE.')); }
  const s = j.state; if (j.app !== 'MAX IMAGE' || !s || !Array.isArray(s.layers) || !(s.w > 0 && s.h > 0) || s.layers.some(l => !l?.mx?.id)) throw new Error(t('El archivo no es un proyecto de MAX IMAGE.'));
  const map = {}; for (const l of s.layers) if (l.mx.bmp) { if (!map[l.mx.bmp]) { const e = z.file('bitmaps/' + l.mx.bmp + '.png'); if (!e) throw new Error(t('Falta una imagen de este proyecto.')); const id = map[l.mx.bmp] = uid(); await db.put('bitmaps', { id, blob: new Blob([await e.async('arraybuffer')], { type: 'image/png' }) }); } l.mx.bmp = map[l.mx.bmp]; }
  const id = uid(), now = Date.now(); await db.put('projects', { id, name: String(j.name || 'MAX'), fav: false, w: s.w, h: s.h, state: s, thumb: null, created: now, updated: now }); return id;
}
/* Fuentes propias */
const face = async (name, buf) => { const f = new FontFace(name, buf); await f.load(); document.fonts.add(f); };
export const fonts = []; 
export async function loadFonts() { for (const f of await db.all('fonts')) try { await face(f.id, f.buf); fonts.push(f.id); } catch (e) { console.warn(f.id, e); } }
export async function addFont(file) { const name = file.name.replace(/\.[^.]+$/, '').replace(/["';{}]/g, '').slice(0, 60), buf = await file.arrayBuffer(); try { await face(name, buf); } catch { throw new Error(t('No se pudo leer la fuente. Usa TTF, OTF, WOFF o WOFF2.')); } await db.put('fonts', { id: name, buf }); if (!fonts.includes(name)) fonts.push(name); return name; }

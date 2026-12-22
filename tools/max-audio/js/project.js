// Proyecto multipista: modelo, edición no destructiva, historial y almacenamiento.
import * as db from './idb.js';
import * as E from './engine.js';
import { SR } from './config.js';
import { uid, t, debounce, fail, safe, lib, clamp } from './core.js';
const subs = {}; export const on = (k, f) => (subs[k] ||= []).push(f); export const emit = (k, v) => subs[k]?.forEach(f => f(v));
export const COLORS = ['#8B45FF', '#B66AFF', '#6d7dff', '#c04fd8', '#4f9dff', '#ff6fb5'];
export let P = null; export const state = { dirty: false, saving: null };
export const sel = { clips: new Set(), track: null, range: null }; // range = {a, b}
/* ---------- Audio en memoria: cada fragmento apunta a un búfer que nunca se modifica ---------- */
export const bufs = new Map(); // id → {b: AudioBuffer, peaks, saved}
export const STEP = 256;
export async function addBuf(b) { const id = uid(), e = { b, peaks: null, saved: false }; bufs.set(id, e); e.peaks = await E.dsp.run('peaks', { ch: E.chans(b), step: STEP }); return id; }
export const getBuf = id => bufs.get(id)?.b;
export const newTrack = (name, i = P.tracks.length) => ({ id: uid(), name: name || nextName(t('Pista')), vol: 0, pan: 0, mute: false, solo: false, eq: Array(9).fill(0), eqOn: true, fx: [], clips: [], color: COLORS[i % COLORS.length] });
const nextName = b => { const s = new Set(P?.tracks.map(k => k.name)); let i = 1; while (s.has(`${b} ${i}`)) i++; return `${b} ${i}`; };
export const blank = name => ({ v: 1, name, tracks: [], markers: [], library: [], master: { vol: 0, pan: 0, eq: Array(9).fill(0), eqOn: true, fx: [] } });
export const track = id => P.tracks.find(k => k.id === id);
export const curTrack = () => track(sel.track) || P.tracks[0];
export const findClip = id => { for (const k of P.tracks) { const c = k.clips.find(q => q.id === id); if (c) return [k, c]; } return []; };
export const selected = () => P.tracks.flatMap(k => k.clips.filter(c => sel.clips.has(c.id)).map(c => [k, c]));
export const mkClip = (buf, start, name, extra) => ({ id: uid(), buf, start: Math.max(0, start), off: 0, dur: getBuf(buf).duration, gain: 0, fi: 0, fo: 0, name, ...extra });

/* ---------- Historial ---------- */
let H = [], hi = -1; export const canUndo = () => hi > 0, canRedo = () => hi < H.length - 1; const snap = () => JSON.stringify(P);
export function commit(o = {}) { if (!P) return; const s = snap(); if (H[hi] === s) return; H.length = hi + 1; H.push(s); if (H.length > 120) H.shift(); hi = H.length - 1; gcMem(); emit('change'); if (o.live) E.liveMix(); else if (!o.quiet) E.refresh(); }
export function step(d) { if (!H[hi + d]) return; hi += d; P = JSON.parse(H[hi]); E.bindProject(P, getBuf); for (const c of [...sel.clips]) if (!findClip(c)[1]) sel.clips.delete(c); if (!track(sel.track)) sel.track = P.tracks[0]?.id || null; emit('change'); emit('select'); E.refresh(); }
function gcMem() { const all = H.join(''); for (const k of bufs.keys()) if (!all.includes(k) && !clip.some(c => c.c.buf === k)) bufs.delete(k); }
export function openP(p, meta) { E.pause(); E.tp.pos = 0; E.tp.loop = null; P = p; P.id = meta.id; H = []; hi = -1; sel.clips.clear(); sel.range = null; sel.track = P.tracks[0]?.id || null; E.bindProject(P, getBuf); commit({ quiet: true }); state.dirty = false; emit('open'); emit('select'); }
export function closeP() { E.pause(); auto.cancel(); P = null; H = []; hi = -1; bufs.clear(); clip = []; state.dirty = false; }

/* ---------- Edición ---------- */
const sortC = k => k.clips.sort((a, b) => a.start - b.start);
export function splitAt(k, c, x) { const d = x - c.start; if (d < .001 || d > c.dur - .001) return null; const n = { ...c, id: uid(), start: x, off: c.off + d, dur: c.dur - d, fi: 0 }; c.dur = d; c.fo = 0; c.fi = Math.min(c.fi, d); n.fo = Math.min(n.fo, n.dur); k.clips.push(n); sortC(k); return n; }
/** Fragmentos exactos dentro de la zona elegida (corta los bordes si hace falta). */
function isolate(k, a, b) { for (const x of [a, b]) for (const c of [...k.clips]) splitAt(k, c, x); return k.clips.filter(c => c.start >= a - 1e-6 && c.start + c.dur <= b + 1e-6); }
const rangeTracks = () => sel.range?.all ? P.tracks : [curTrack()].filter(Boolean);
/** Lo que se va a editar: la zona marcada o, si no hay, los fragmentos seleccionados. */
export function targets(cut = true) { if (sel.range) return rangeTracks().flatMap(k => (cut ? isolate(k, sel.range.a, sel.range.b) : k.clips.filter(c => c.start < sel.range.b && c.start + c.dur > sel.range.a)).map(c => [k, c])); return selected(); }
const need = L => { if (!L.length) throw new Error(t('Selecciona un fragmento o marca una zona con audio.')); return L; };
let clip = []; export const hasClip = () => clip.length > 0;
export const ops = {
  copy(cut) { const s = snap(), L = need(targets()), a = sel.range ? sel.range.a : Math.min(...L.map(([, c]) => c.start)), i0 = Math.min(...L.map(([k]) => P.tracks.indexOf(k))); clip = L.map(([k, c]) => ({ t: P.tracks.indexOf(k) - i0, at: c.start - a, c: { ...c } })); clip.len = sel.range ? sel.range.b - a : 0; if (!cut) { Object.assign(P, JSON.parse(s)); E.bindProject(P, getBuf); } },
  cut() { ops.copy(true); ops.del(); },
  paste() { if (!clip.length) throw new Error(t('No hay nada copiado.')); const x = E.now(); let i = Math.max(0, P.tracks.indexOf(curTrack())); sel.clips.clear(); for (const q of clip) { while (!P.tracks[i + q.t]) P.tracks.push(newTrack()); const c = { ...q.c, id: uid(), start: x + q.at }; P.tracks[i + q.t].clips.push(c); sortC(P.tracks[i + q.t]); sel.clips.add(c.id); } sel.range = null; commit(); emit('select'); },
  del(ripple) { const L = need(targets()), r = sel.range; for (const [k, c] of L) k.clips = k.clips.filter(q => q !== c); if (ripple) { if (r) for (const k of rangeTracks()) k.clips.forEach(c => { if (c.start >= r.b - 1e-6) c.start -= r.b - r.a; }); else for (const [k, c] of L.sort((p, q) => q[1].start - p[1].start)) k.clips.forEach(q => { if (q.start >= c.start + c.dur - 1e-6) q.start -= c.dur; }); if (r) sel.range = null; } sel.clips.clear(); commit(); emit('select'); },
  split() { const x = E.now(), L = sel.clips.size ? selected() : (sel.range ? [] : (curTrack()?.clips || []).map(c => [curTrack(), c])); let n = 0; if (sel.range) { n = need(targets()).length; } else for (const [k, c] of L) if (splitAt(k, c, x)) n++; if (!n) throw new Error(t('Coloca el cursor dentro de un fragmento para dividirlo.')); commit(); },
  trim() { if (!sel.range) throw new Error(t('Marca primero la zona que quieres conservar.')); const { a, b } = sel.range; for (const k of rangeTracks()) k.clips = isolate(k, a, b); sel.clips.clear(); commit(); emit('select'); },
  mute() { const L = need(targets()), m = !L.every(([, c]) => c.mute); L.forEach(([, c]) => { c.mute = m; }); commit(); },
  dup() { const L = need(targets()), end = Math.max(...L.map(([, c]) => c.start + c.dur)), a = Math.min(...L.map(([, c]) => c.start)); sel.clips.clear(); for (const [k, c] of L) { const n = { ...c, id: uid(), start: end + c.start - a }; k.clips.push(n); sortC(k); sel.clips.add(n.id); } sel.range = null; commit(); emit('select'); },
  fade(kind, s) { for (const [, c] of need(targets())) c[kind] = clamp(s, 0, kind === 'fi' ? c.dur - c.fo : c.dur - c.fi); commit(); },
  gain(d) { for (const [, c] of need(targets())) c.gain = clamp((c.gain || 0) + d, -60, 36); commit(); },
  normalize(db) { for (const [, c] of need(targets())) { const p = peak(c); if (p > 0) c.gain = clamp(db - E.todb(p), -60, 60); } commit(); },
  /** Une los fragmentos en uno nuevo, con sus volúmenes, fundidos y huecos. */
  async join() { const L = need(targets()), k = L[0][0]; if (L.length < 2) throw new Error(t('Selecciona al menos dos fragmentos de la misma pista.')); if (L.some(([q]) => q !== k)) throw new Error(t('Los fragmentos deben estar en la misma pista.')); const a = Math.min(...L.map(([, c]) => c.start)), b = Math.max(...L.map(([, c]) => c.start + c.dur)), q = { tracks: [{ ...newTrack('x'), clips: L.map(([, c]) => c) }], master: { ...blank().master } }, r = await E.render(q, getBuf, { a, b, tails: false }), id = await addBuf(r), n = mkClip(id, a, L[0][1].name); k.clips = k.clips.filter(c => !L.some(([, x]) => x === c)); k.clips.push(n); sortC(k); sel.clips = new Set([n.id]); commit(); emit('select'); },
  addTrack() { const k = newTrack(); P.tracks.push(k); sel.track = k.id; commit({ quiet: true }); emit('select'); return k; },
  dupTrack(id) { const k = track(id), n = JSON.parse(JSON.stringify(k)); n.id = uid(); n.name = k.name + ' ' + t('(copia)'); n.clips.forEach(c => { c.id = uid(); }); n.fx.forEach(f => { f.id = uid(); }); P.tracks.splice(P.tracks.indexOf(k) + 1, 0, n); sel.track = n.id; commit(); emit('select'); },
  delTrack(id) { P.tracks = P.tracks.filter(k => k.id !== id); if (sel.track === id) sel.track = P.tracks[0]?.id || null; sel.clips.forEach(c => { if (!findClip(c)[1]) sel.clips.delete(c); }); commit(); emit('select'); },
  moveTrack(id, d) { const i = P.tracks.findIndex(k => k.id === id), j = i + d; if (j < 0 || j >= P.tracks.length) return; const [k] = P.tracks.splice(i, 1); P.tracks.splice(j, 0, k); commit({ quiet: true }); },
  marker(x = E.now(), name) { P.markers.push({ id: uid(), t: x, name: name || String(P.markers.length + 1) }); P.markers.sort((a, b) => a.t - b.t); commit({ quiet: true }); }
};
export function peak(c) { const b = getBuf(c.buf), a = Math.round(c.off * SR), z = Math.min(b.length, a + Math.round(c.dur * SR)); let m = 0; for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = a; i < z; i++) { const v = Math.abs(d[i]); if (v > m) m = v; } } return m; }
export const region = c => { const b = getBuf(c.buf), a = Math.round(c.off * SR); return E.chans(b, a, Math.min(b.length, a + Math.round(c.dur * SR))); };
/** Sustituye el sonido de un fragmento por el resultado de un proceso. */
export async function replace(k, c, ch, { keepGain = true } = {}) { const id = await addBuf(E.mkBuf(ch)), old = c.dur; c.buf = id; c.off = 0; c.dur = ch[0].length / SR; if (!keepGain) c.gain = 0; const f = c.dur / old; c.fi *= f; c.fo *= f; }
export async function process(op, args, opt) { const L = need(targets()); for (const [k, c] of L) { const ch = region(c), r = await E.dsp.run(op, { ch, sr: SR, ...args }, ch.map(q => q.buffer), opt); await replace(k, c, r); if (op === 'speed' && L.length === 1 && sel.range) sel.range.b = sel.range.a + c.dur; } commit(); emit('select'); }
/** Añade audio al proyecto: a la biblioteca y, si se pide, a una pista. */
export async function addAudio(b, name, { at = null, tr = null, kind = 'file' } = {}) { const id = await addBuf(b); if (!P) return id; P.library.push({ buf: id, name, kind, dur: b.duration }); if (at !== null) { let k = tr || P.tracks.find(q => q.id === sel.track && !q.clips.some(c => c.start < at + b.duration && c.start + c.dur > at)); if (!k) { k = newTrack(name.slice(0, 40)); P.tracks.push(k); } const c = mkClip(id, at, name); k.clips.push(c); sortC(k); sel.track = k.id; sel.clips = new Set([c.id]); sel.range = null; } commit(); emit('select'); return id; }

/* ---------- Guardado ---------- */
const packBuf = b => ({ sr: b.sampleRate, ch: E.chans(b).map(c => new Blob([c.buffer])) }), unpack = async r => E.mkBuf(await Promise.all(r.ch.map(async x => new Float32Array(await x.arrayBuffer()))), r.sr);
const usedIn = s => { const u = new Set(s.library.map(l => l.buf)); s.tracks.forEach(k => k.clips.forEach(c => u.add(c.buf))); return u; };
export function mini(p) { const w = 240, L = E.length(p) || 1, o = Array(w).fill(0); for (const k of p.tracks) for (const c of k.clips) { const e = bufs.get(c.buf); if (!e?.peaks) continue; const n = e.peaks.length / 2 / e.b.numberOfChannels; for (let i = 0; i < w; i++) { const x = i / w * L - c.start; if (x < 0 || x > c.dur) continue; const a = Math.floor((c.off + x) * SR / STEP), z = Math.max(a + 1, Math.floor((c.off + x + L / w) * SR / STEP)); let m = 0; for (let j = a; j < z && j < n; j += Math.max(1, (z - a) >> 4)) m = Math.max(m, e.peaks[j * 2 + 1], -e.peaks[j * 2]); o[i] = Math.max(o[i], m); } } return o; }
async function write(manual) {
  if (!P) return; const s = JSON.parse(snap()), id = s.id, now = Date.now(), th = mini(s); for (const b of usedIn(s)) { const e = bufs.get(b); if (e && !e.saved) { await db.put('buffers', { id: b, ...packBuf(e.b) }); e.saved = true; } }
  const old = await db.get('projects', id), rec = { id, name: s.name, fav: !!old?.fav, created: old?.created || now, updated: now, dur: E.length(s), n: s.tracks.length, th, state: s }; await db.put('projects', rec);
  if (manual) { await db.put('versions', { id: uid(), project: id, name: s.name, at: now, dur: rec.dur, state: s }); const v = (await db.all('versions')).filter(x => x.project === id).sort((a, b) => b.at - a.at); if (v.length > 15) await db.del('versions', v.slice(15).map(x => x.id)); }
  if (P?.id === id && H[hi] === JSON.stringify(s)) state.dirty = false; emit('saved');
}
export const save = manual => { auto.cancel(); return state.saving = (state.saving || Promise.resolve()).catch(() => {}).then(() => write(manual)); };
const auto = debounce(() => save(false).catch(e => fail(e, t('No se pudo guardar el proyecto.'))), 1500);
on('change', () => { state.dirty = true; emit('saved'); if (safe.get('autosave', true)) auto(); });
addEventListener('beforeunload', e => { if (P && state.dirty) { save(false); e.preventDefault(); } });
addEventListener('visibilitychange', () => { if (document.hidden && P && state.dirty && safe.get('autosave', true)) save(false).catch(() => {}); });
export async function load(id, version) { const p = await db.get('projects', id), v = version && await db.get('versions', version), src = v || p; if (!src) throw new Error(t('No se encontró el proyecto.')); const s = src.state, keep = new Map(); for (const b of usedIn(s)) { const r = await db.get('buffers', b); if (!r) throw new Error(t('Falta un audio de este proyecto.')); const a = await unpack(r); keep.set(b, { b: a, peaks: await E.dsp.run('peaks', { ch: E.chans(a), step: STEP }), saved: true }); } closeP(); keep.forEach((e, k) => bufs.set(k, e)); s.name = p?.name || s.name; openP(s, { id }); if (v) { state.dirty = true; auto(); } }
export const list = async () => (await db.all('projects')).sort((a, b) => b.updated - a.updated), versions = async () => (await db.all('versions')).sort((a, b) => b.at - a.at);
export async function patch(id, q) { const p = await db.get('projects', id); if (!p) return; Object.assign(p, q); if (q.name) p.state.name = q.name; await db.put('projects', p); }
export async function gc() { const u = new Set(bufs.keys()); for (const p of [...await db.all('projects'), ...await db.all('versions')]) usedIn(p.state).forEach(b => u.add(b)); const d = (await db.keys('buffers')).filter(k => !u.has(k)); if (d.length) await db.del('buffers', d); }
export async function remove(id) { await db.del('projects', id); await db.del('versions', (await db.all('versions')).filter(v => v.project === id).map(v => v.id)); await gc(); }
export async function duplicate(id) { const p = await db.get('projects', id), now = Date.now(), n = uid(), name = p.name + ' ' + t('(copia)'); await db.put('projects', { ...p, id: n, name, fav: false, created: now, updated: now, state: { ...p.state, id: n, name } }); }
export async function toFile(id) { await lib('vendor/jszip.min.js'); const p = await db.get('projects', id), z = new window.JSZip(); z.file('project.json', JSON.stringify({ app: 'MAX AUDIO', v: 1, state: p.state })); for (const b of usedIn(p.state)) z.file(`audio/${b}.wav`, E.wav(await unpack(await db.get('buffers', b)), 32)); return z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 1 } }); }
export async function fromFile(f) {
  await lib('vendor/jszip.min.js'); const bad = () => new Error(t('El archivo no es un proyecto de MAX AUDIO.')); let z, j; try { z = await window.JSZip.loadAsync(f); j = JSON.parse(await z.file('project.json').async('string')); } catch { throw bad(); } const s = j.state; if (j.app !== 'MAX AUDIO' || !s || !Array.isArray(s.tracks) || !Array.isArray(s.library) || !s.master || s.tracks.some(k => !Array.isArray(k.clips) || !Array.isArray(k.eq) || !Array.isArray(k.fx) || k.fx.some(q => !E.FX[q.type]))) throw bad();
  const map = {}; for (const b of usedIn(s)) { const e = z.file(`audio/${b}.wav`); if (!e) throw new Error(t('Falta un audio de este proyecto.')); map[b] = uid(); await db.put('buffers', { id: map[b], ...packBuf(await E.ac().decodeAudioData(await e.async('arraybuffer'))) }); } s.library.forEach(l => { l.buf = map[l.buf]; }); s.tracks.forEach(k => k.clips.forEach(c => { c.buf = map[c.buf]; })); s.markers ||= [];
  const id = uid(), now = Date.now(); s.id = id; await db.put('projects', { id, name: String(s.name || 'MAX'), fav: false, created: now, updated: now, dur: E.length(s), n: s.tracks.length, th: [], state: s }); return id;
}

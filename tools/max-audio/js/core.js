// Núcleo de la interfaz: idioma, utilidades, diálogos, avisos y carga de recursos. Sin dependencias.
import { RAW } from './i18n.js';
import { APP } from './config.js';

/* ---------- Idioma: la clave es el propio texto en español ---------- */
const DICT = {}, LANGS = ['es', 'en', 'he'];
for (const line of RAW.split('\n')) { const p = line.split('|'); if (p.length === 3) DICT[p[0].trim()] = [p[1].trim(), p[2].trim()]; }
export const safe = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(APP + ':' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(APP + ':' + k, JSON.stringify(v)); } catch { /* modo privado */ } } };
const detect = () => { for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase().replace('iw', 'he'); if (LANGS.includes(c)) return c; } return 'es'; };
export const lang = LANGS.includes(safe.get('lang')) ? safe.get('lang') : detect();
export const rtl = lang === 'he';
export const missing = new Set();
export function t(k, vars) {
  let s = k;
  if (lang !== 'es') { const d = DICT[k]; if (d) s = d[lang === 'en' ? 0 : 1]; else missing.add(k); }
  if (vars) for (const n in vars) s = s.replaceAll('{' + n + '}', vars[n]);
  return s;
}
export const setLang = l => { safe.set('lang', l); dispatchEvent(new Event('max:beforelang')); setTimeout(() => location.reload(), 250); };
export const locale = { es: 'es-ES', en: 'en-GB', he: 'he-IL' }[lang];
document.documentElement.lang = lang; document.documentElement.dir = rtl ? 'rtl' : 'ltr';
window.__missing = missing;

/* ---------- DOM ---------- */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const T = (k, v) => esc(t(k, v));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const el = html => { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const bytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1073741824).toFixed(1) + ' GB';
export const when = d => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d));
export const baseName = n => String(n || '').replace(/\.[^.]+$/, '') || 'max';
export const fileName = n => (String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'max').slice(0, 120);
export const debounce = (f, ms) => { let h; const g = (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), ms); }; g.cancel = () => clearTimeout(h); return g; };

import { P } from './icons.js';
export const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

/* ---------- Avisos y diálogos ---------- */
export function toast(msg, kind = '', ms = 4600) {
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.setAttribute('role', kind === 'bad' ? 'alert' : 'status'); d.textContent = msg; $('#toasts').append(d); setTimeout(() => d.remove(), ms); return d;
}
export const fail = (e, ctx) => { if (e?.name === 'AbortError') return toast(t('Operación cancelada.'), 'warn'); console.error(e); toast((ctx ? ctx + ' ' : '') + (e?.message || e), 'bad', 7500); };
export function dialog({ title, body, foot = '', wide, onOpen, onClose }) {
  const d = document.createElement('dialog'); if (wide) d.classList.add('wide-dlg'); d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button type="button" class="btn sm ico" data-x aria-label="${T('Cerrar')}">${icon('x')}</button></div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  document.body.append(d);
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) d.close(); });
  d.addEventListener('keydown', e => e.stopPropagation());
  d.addEventListener('close', () => { onClose?.(); d.remove(); });
  d.showModal(); onOpen?.(d); return d;
}
export const ask = (msg, { yes = t('Confirmar'), danger = true, title = t('Confirmar') } = {}) => new Promise(res => {
  let ok = false;
  const d = dialog({ title, body: `<p>${esc(msg)}</p>`, foot: `<button class="btn" data-x>${T('Cancelar')}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(yes)}</button>`, onClose: () => res(ok) });
  $('[data-ok]', d).onclick = () => { ok = true; d.close(); };
});
export const promptText = (title, value = '') => new Promise(res => {
  let out = null;
  const d = dialog({ title, body: `<label class="f"><span>${T('Nombre')}</span><input maxlength="120" value="${esc(value)}"></label>`, foot: `<button class="btn" data-x>${T('Cancelar')}</button><button class="btn pri" data-ok>${T('Guardar')}</button>`, onClose: () => res(out) });
  const i = $('input', d); i.select(); const go = () => { out = i.value.trim() || null; d.close(); }; $('[data-ok]', d).onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); };
});
/** Panel de progreso real: `up(fracción, texto)`. Con `cancel` muestra el botón para detener. */
export function progress(title, cancel) {
  const ctl = new AbortController();
  const d = el(`<div class="job" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="jobbox"><i class="blade"></i><b>${esc(title)}</b><p data-m>${T('Preparando…')}</p><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="row"><span class="mono" data-p>0 %</span><span class="grow"></span>${cancel ? `<button class="btn sm" data-c>${T('Cancelar')}</button>` : ''}</div></div></div>`);
  (document.querySelector('dialog[open]:last-of-type') || document.body).append(d);
  if (cancel) $('[data-c]', d).onclick = () => { ctl.abort(); $('[data-m]', d).textContent = t('Cancelando…'); };
  return { signal: ctl.signal, up(f, m) { const p = Math.round(clamp(f || 0, 0, 1) * 100); $('.bar', d).setAttribute('aria-valuenow', p); $('.bar i', d).style.transform = `scaleX(${p / 100})`; $('[data-p]', d).textContent = p + ' %'; if (m && !ctl.signal.aborted) $('[data-m]', d).textContent = m; }, end() { d.remove(); } };
}
export async function busy(btn, fn) { btn?.setAttribute('aria-busy', 'true'); try { return await fn(); } finally { btn?.removeAttribute('aria-busy'); } }
export function download(name, blob) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
export const pick = (accept, multiple) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multiple; i.hidden = true; document.body.append(i); i.onchange = () => { res([...i.files]); i.remove(); }; i.oncancel = () => { res([]); i.remove(); }; i.click(); });
/** Zona de arrastre con el corte de katana: las dos mitades se separan al arrastrar un archivo. */
export function dropZone(node, onFiles) {
  let n = 0; const has = e => [...(e.dataTransfer?.types || [])].includes('Files');
  node.addEventListener('dragenter', e => { if (has(e)) { e.preventDefault(); n++; node.classList.add('over'); } });
  node.addEventListener('dragover', e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  node.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; node.classList.remove('over'); } });
  node.addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); e.stopPropagation(); n = 0; node.classList.remove('over'); onFiles([...e.dataTransfer.files]); });
}
export const range = (id, label, v, min, max, step = 1, unit = '') => `<label class="rng"><span>${T(label)}</span><output>${v}${unit}</output><input type="range" data-k="${id}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
document.addEventListener('input', e => { const i = e.target; if (i.matches?.('.rng input')) i.parentElement.querySelector('output').textContent = i.value + (i.dataset.u || ''); });

/* ---------- Recursos locales ---------- */
export const isFile = location.protocol === 'file:';
export const asset = p => new URL(p, document.baseURI).href;
const libs = {};
export const lib = src => libs[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = asset(src); s.onload = ok; s.onerror = () => { delete libs[src]; no(new Error(t('No se pudo cargar {f}.', { f: src }))); }; document.head.append(s); });
export const needServer = () => { if (isFile) throw new Error(t('Esta función necesita abrir la aplicación desde una dirección web. Usa INICIAR.bat o publícala; el README explica cómo.')); };
/** Descarga un recurso comprimido (en una o varias partes) y lo descomprime, informando del avance real. */
export async function gz(paths, on) {
  needServer(); const list = [].concat(paths), parts = [], rs = [];
  for (const p of list) { const r = await fetch(asset(p)); if (!r.ok) throw new Error(t('No se pudo cargar {f}.', { f: p }) + ` (${r.status})`); rs.push(r); }
  const total = rs.reduce((a, r) => a + (+r.headers.get('content-length') || 0), 0); let got = 0;
  for (const r of rs) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) on?.(Math.min(1, got / total)); } }
  const b = new Blob(parts), h = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer();
}
/** Trabajador en segundo plano con peticiones por promesa. En modo archivo se crea desde el texto incluido. */
export class Pool {
  constructor(name) { this.name = name; this.n = 0; this.wait = new Map(); }
  start() {
    if (this.w) return this.w;
    const src = window.MAX_INLINE?.[this.name];
    this.w = src ? new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) : new Worker(asset(`js/workers/${this.name}.js`), { type: 'module' });
    this.w.onmessage = ({ data: d }) => { const p = this.wait.get(d.id); if (!p) return; if (d.progress !== undefined) return p.on?.(d.progress, d.msg); this.wait.delete(d.id); p.off?.(); d.error ? p.no(Object.assign(new Error(d.error), { name: d.name || 'Error' })) : p.ok(d.out); };
    this.w.onerror = e => { const er = new Error(e.message || t('El proceso en segundo plano falló.')); this.wait.forEach(p => p.no(er)); this.wait.clear(); this.w?.terminate(); this.w = null; };
    return this.w;
  }
  run(op, args = {}, transfer = [], { on, signal } = {}) {
    const id = ++this.n, w = this.start();
    return new Promise((ok, no) => {
      const stop = () => { w.postMessage({ id, cancel: true }); if (this.hard) { this.kill(); } };
      signal?.addEventListener('abort', stop, { once: true });
      this.wait.set(id, { ok, no, on, off: () => signal?.removeEventListener('abort', stop) }); w.postMessage({ id, op, args }, transfer);
    });
  }
  kill() { this.w?.terminate(); this.w = null; const e = new DOMException('abort', 'AbortError'); this.wait.forEach(p => p.no(e)); this.wait.clear(); }
}
/* ---------- Instalación como aplicación ---------- */
export let installer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; dispatchEvent(new Event('max:install')); });
export async function install() { if (installer) { installer.prompt(); await installer.userChoice; installer = null; dispatchEvent(new Event('max:install')); } else dialog({ title: t('Instalar en el escritorio'), body: `<p>${T(isFile ? 'Abre la aplicación desde INICIAR.bat o desde tu página web. Después podrás instalarla con su propia ventana e icono.' : 'En Chrome o Edge, abre el menú del navegador y elige «Instalar aplicación» o «Aplicaciones → Instalar este sitio». Si ya está instalada, la opción no aparece.')}</p>` }); }
export const registerSW = () => { if (!isFile && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e)); };
export const backHref = () => /\/tools\/[^/]+\//.test(location.pathname) ? '../../' : 'https://maxmaikol.github.io/Max-Page/';
export const langSwitch = () => `<div class="seg" role="group" aria-label="${T('Idioma')}">${[['es', 'ES', 'Español'], ['he', 'עב', 'עברית'], ['en', 'EN', 'English']].map(([k, l, n]) => `<button type="button" data-lang="${k}" lang="${k}" title="${n}" aria-label="${n}" aria-pressed="${k === lang}">${l}</button>`).join('')}</div>`;
document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang]'); if (b && b.dataset.lang !== lang) setLang(b.dataset.lang); });

// Utilidades de interfaz propias de esta aplicación (sin dependencias externas).
import { t, getLang, isRTL, onLang, locale } from './translations.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

const P = {
  home: '<path d="M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>',
  coins: '<ellipse cx="12" cy="6.500" rx="7.500" ry="3"/><path d="M4.500 6.500v5.500c0 1.700 3.300 3 7.500 3s7.500-1.300 7.500-3V6.500M4.500 12v5.500c0 1.700 3.300 3 7.500 3s7.500-1.300 7.500-3V12"/>', sliders: '<path d="M5 4v7m0 4v5M12 4v3m0 4v9M19 4v9m0 4v3M2.500 13h5M9.500 9h5M16.500 15h5"/>',
  law: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6.500h5zM19 7l-2.500 6.500h5z"/>', scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-5M12.500 16V8M17 16v-7"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', left: '<path d="M14.500 5 8 12l6.500 7"/>', right: '<path d="M9.500 5 16 12l-6.500 7"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', up: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>', play: '<path d="M7 4.500v15l12-7.500z"/>', stop: '<path d="M6 6h12v12H6z"/>', repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', wifi: '<path d="M3 9c5.500-5 12.500-5 18 0M6 12.500c3.700-3.300 8.300-3.300 12 0M9 16c1.900-1.600 4.100-1.600 6 0"/><circle cx="12" cy="19" r="1"/>', pulse: '<path d="M3 12h4l2.500-7 5 14 2.500-7h4"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>', steth: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 17 2.200 2.200L21 15"/>', shield: '<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z"/>', game: '<path d="M7 8h10a4.500 4.500 0 0 1 4.300 5.800l-.8 2.600a2.300 2.300 0 0 1-4 .8L15 15H9l-1.500 2.200a2.300 2.300 0 0 1-4-.8l-.8-2.600A4.500 4.500 0 0 1 7 8zM8 10.500v3M6.500 12h3M16 11.200v.1M17.500 12.800v.1"/>', history: '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.800"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.1"/>', server: '<rect x="4" y="4" width="16" height="7" rx="1.500"/><rect x="4" y="13" width="16" height="7" rx="1.500"/><path d="M8 7.500v.1M8 16.500v.1"/>'
};
export const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

export function toast(msg, kind = '', ms = 4200) {
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = msg; $('#toasts').append(d); setTimeout(() => d.remove(), ms);
}
export function dialog({ title, body, foot = '', onOpen }) {
  const d = document.createElement('dialog');
  d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button type="button" class="btn sm ico" data-x aria-label="${esc(t('close'))}">${icon('x')}</button></div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  document.body.append(d);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal(); onOpen?.(d); return d;
}
export const ask = (msg, { yes = t('confirm'), danger = true } = {}) => new Promise(res => {
  let ok = false;
  const d = dialog({ title: t('confirmTitle'), body: `<p>${esc(msg)}</p>`, foot: `<button class="btn" data-x>${esc(t('cancel'))}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(yes)}</button>` });
  d.querySelector('[data-ok]').onclick = () => { ok = true; d.close(); };
  d.addEventListener('close', () => res(ok));
});
export async function busy(btn, fn) {
  btn?.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally { btn?.removeAttribute('aria-busy'); }
}
export function download(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const libs = {};
export const lib = src => libs[src] ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = new URL('vendor/' + src, document.baseURI).href; s.onload = ok;
  s.onerror = () => { delete libs[src]; no(new Error(t('errLib', { f: src }))); }; document.head.append(s);
});

/* ---------- CSV: neutraliza fórmulas y añade BOM para que Excel lea hebreo y acentos ---------- */
export const csv = rows => '\ufeff' + rows.map(r => r.map(v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');

/* ---------- Gráficos ---------- */
export const C = { s1: '#8f5cf5', s2: '#e0389f', s3: '#c98500', s4: '#1fa3b8', ink: '#f7f2ff', muted: '#b3a9c6', grid: 'rgba(185,139,255,.12)', surf: '#120c20' };
const live = new Map();
export async function chart(id, cfg) {
  await lib('chart.umd.min.js');
  const el = document.getElementById(id); if (!el) return null;
  live.get(id)?.destroy();
  const rtl = isRTL(), D = window.Chart.defaults, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  D.font.family = getComputedStyle(document.body).fontFamily; D.font.size = 12; D.color = C.muted; D.locale = locale();
  const circ = cfg.type === 'doughnut', base = {
    responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 450 }, interaction: { mode: circ ? 'nearest' : 'index', intersect: circ },
    plugins: { legend: { display: circ || cfg.data.datasets.length > 1, position: 'bottom', rtl, labels: { boxWidth: 11, boxHeight: 11, padding: 14, useBorderRadius: true, borderRadius: 3 } }, tooltip: { rtl, backgroundColor: '#1b1230', borderColor: 'rgba(185,139,255,.42)', borderWidth: 1, padding: 11, titleColor: C.ink, bodyColor: C.ink, boxPadding: 5, callbacks: {} } }
  };
  if (!circ) base.scales = { x: { reverse: rtl, stacked: !!cfg.stacked, grid: { display: false }, border: { color: C.grid }, ticks: { maxRotation: 0, autoSkipPadding: 12 } }, y: { position: rtl ? 'right' : 'left', stacked: !!cfg.stacked, beginAtZero: true, grid: { color: C.grid }, border: { display: false }, ticks: { maxTicksLimit: 6 } } };
  if (cfg.fmt) { const f = cfg.fmt; base.plugins.tooltip.callbacks.label = c => ` ${c.dataset.label || c.label}: ${f(circ ? c.parsed : c.parsed.y)}`; if (!circ) base.scales.y.ticks.callback = v => f(v, true); }
  for (const d of cfg.data.datasets) if ((d.type || cfg.type) === 'bar') Object.assign(d, { maxBarThickness: 26, borderRadius: 4, borderColor: C.surf, borderWidth: cfg.stacked ? 1 : 0, ...d });
    else if (!circ) Object.assign(d, { borderWidth: 2, pointRadius: d.data.length > 40 ? 0 : 3, pointHoverRadius: 5, tension: .3, spanGaps: true, ...d });
  const c = new window.Chart(el, { type: cfg.type, data: cfg.data, options: merge(base, cfg.options || {}) });
  live.set(id, c); return c;
}
function merge(a, b) { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k]; return a; }
/** Un gráfico destruido pierde su contexto; actualizarlo daría error. */
export const alive = c => !!c?.ctx;
export const killCharts = () => { live.forEach(c => c.destroy()); live.clear(); };

/* ---------- Navegación por hash ---------- */
export function shell({ views, title }) {
  const nav = $('#nav'), main = $('#main'); let cur, token = 0;
  const paint = async (keep) => {
    const key = views[location.hash.slice(2).split('?')[0]] ? location.hash.slice(2).split('?')[0] : Object.keys(views)[0];
    const my = ++token, y = scrollY;
    if (cur && cur !== key) views[cur].leave?.();
    const same = cur === key; cur = key;
    nav.innerHTML = Object.entries(views).map(([k, v]) => `<a href="#/${k}" ${k === key ? 'aria-current="page"' : ''}>${icon(v.icon)}<span>${esc(t(v.label))}</span></a>`).join('');
    const on = $('[aria-current]', nav); if (on && !same) nav.scrollTo({ left: on.offsetLeft - nav.clientWidth / 2 + on.clientWidth / 2 });
    document.title = `${t(views[key].label)} · ${title}`;
    killCharts();
    const box = document.createElement('div'); if (!same) box.className = 'view';
    try { await views[key].render(box, () => my === token); } catch (e) { console.error(e); box.innerHTML = `<div class="note bad">${esc(t('errView'))} ${esc(e.message)}</div>`; }
    if (my !== token) return;
    main.replaceChildren(box); await views[key].after?.(box);
    if (same || keep) scrollTo({ top: y, behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' });
  };
  const statics = () => {
    $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
    $('#langs').innerHTML = [['es', 'ES', 'Español'], ['he', 'עב', 'עברית'], ['en', 'EN', 'English']].map(([k, l, n]) => `<button type="button" data-lang="${k}" lang="${k}" title="${n}" aria-label="${n}" aria-pressed="${k === getLang()}">${l}</button>`).join('');
    $('#langs').setAttribute('aria-label', t('language'));
  };
  // El enlace vuelve a la portada: relativo si está publicada en /tools/<app>/, absoluto en cualquier otro sitio.
  $('.back').href = /\/tools\/[^/]+\//.test(location.pathname) ? '../../' : 'https://maxmaikol.github.io/Max-Page/';
  addEventListener('hashchange', () => paint()); onLang(() => { statics(); paint(true); }); statics();
  return { paint, current: () => cur };
}

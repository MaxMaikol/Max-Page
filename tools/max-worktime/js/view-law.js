// Biblioteca de derechos laborales.
import { $, $$, esc, icon } from './ui.js';
import { t, getLang } from './translations.js';
import { money, num, fdate, todayIL } from './state.js';
import { LAW, LAW_LABELS, CHECKED } from './law-data.js';
let q = '';
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default {
  icon: 'law', label: 'navLaw',
  async render(el) {
    const L = getLang(), other = L === 'he' ? 'es' : 'he', dir = l => l === 'he' ? 'rtl' : 'ltr', d = todayIL();
    const lab = (k, y) => (LAW_LABELS[k] ? LAW_LABELS[k][L] : t(k)).replace('{y}', y), val = ([, v, m]) => typeof v === 'number' ? (m ? money(v) : num(v)) : v;
    const col = (x, l) => `<div lang="${l}" dir="${dir(l)}"><p>${esc(x.body[l])}</p><h4>${esc(t('lReq', null, l))}</h4><p class="muted">${esc(x.req[l])}</p><h4>${esc(t('lExc', null, l))}</h4><p class="muted">${esc(x.exc[l])}</p></div>`;
    el.innerHTML = `<div class="head"><div><h1>${esc(t('lawTitle'))}</h1><p>${esc(t('lawIntro'))}</p></div><label class="f" style="width:min(300px,100%)"><span>${esc(t('lawSearch'))}</span><input type="search" value="${esc(q)}" data-q></label></div><section class="panel law">${LAW.map(x => { const v = x.val(d); return `<details data-id="${x.id}" data-s="${esc(norm([x.title, x.body, x.req, x.exc].flatMap(o => Object.values(o)).join(' ')))}"><summary>${esc(x.title[L])}${L !== 'he' ? ` <span class="dim small" lang="he">${esc(x.title.he === x.title[L] ? '' : x.title.he)}</span>` : ''}</summary><div class="grid wide"><div class="two">${col(x, L)}${col(x, other)}</div><div><h4 style="margin-top:0">${esc(t('lVal'))}</h4><dl class="kv">${v.rows.map(r => `<dt>${esc(lab(r[0], r[3]))}</dt><dd><bdi>${esc(val(r))}</bdi></dd>`).join('')}</dl><p class="small dim" style="margin-top:12px">${esc(t('lEff', { d: fdate(v.from) }))} · ${esc(t('lChecked', { d: fdate(CHECKED) }))}</p><h4>${esc(t('lSrc'))}</h4><ul class="list">${x.src.map(s => `<li><a class="grow small" lang="he" dir="rtl" href="${esc(s[1])}" target="_blank" rel="noopener noreferrer">${esc(s[0])}</a><span class="tag plain ${s[2] ? 'ok' : 'na'}">${esc(t(s[2] ? 'lOfficial' : 'lRef'))}</span></li>`).join('')}</ul></div></div></details>`; }).join('')}<div class="empty" data-none hidden>${icon('law')}<p>${esc(t('lawNone'))}</p></div></section>`;
    const run = () => { let n = 0; $$('details[data-id]', el).forEach(x => { const ok = !q || x.dataset.s.includes(norm(q)); x.hidden = !ok; if (ok) n++; }); $('[data-none]', el).hidden = n > 0; }; $('[data-q]', el).oninput = e => { q = e.target.value.trim(); run(); }; run();
  }
};

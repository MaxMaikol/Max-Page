// Analizador de nóminas: leer, revisar y comparar.
import { $, esc, icon, busy, toast } from './ui.js';
import { t } from './translations.js';
import { S, pay, money, num, fmonth, todayIL } from './state.js';
import { FIELDS, compare, parse, readFile } from './payslip.js';
import { addMonths } from './calculations.js';
import { ui } from './app.js';

let X = null, month = '', file = null;
const manual = () => ({ fields: Object.fromEntries(FIELDS.map(f => [f.k, { value: null, options: [] }])), text: '' });
export default {
  icon: 'scan', label: 'navSlip',
  async render(el) {
    month ||= addMonths(todayIL().slice(0, 7), -1); const n = X ? FIELDS.filter(f => X.fields[f.k].value != null).length : 0;
    el.innerHTML = `<div class="head"><div><h1>${esc(t('slipTitle'))}</h1><p>${esc(t('slipIntro'))}</p></div></div><section class="panel hot"><form data-up class="stack"><div class="grid g2"><label class="f"><span>${esc(t('slipPick'))}</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/bmp" data-file></label><label class="f"><span>${esc(t('slipMonth'))}</span><input type="month" value="${month}" max="2099-12" data-month required></label></div><div class="row"><button class="btn pri" type="submit">${icon('scan')}${esc(t('slipRead'))}</button><button class="btn" type="button" data-man>${icon('edit')}${esc(t('slipManual'))}</button><span class="muted small" data-st role="status"></span></div></form></section>
    ${X ? `<div class="grid wide" style="margin-top:16px"><section class="panel"><h2>${esc(t('slipCompare'))} · ${esc(fmonth(month))}</h2><p class="note" style="margin-bottom:14px">${esc(t('slipDisclaimer'))}</p>${S.entries.some(e => e.type === 'work' && e.date.startsWith(month)) ? '' : `<p class="note warn" style="margin-bottom:14px">${esc(t('slipNoEntries', { m: fmonth(month) }))}</p>`}<div data-cmp></div></section>
    <section class="panel"><h2>${esc(t('slipFields'))}</h2><p class="muted small" style="margin-bottom:12px">${X.text ? esc(t('slipFound', { n, m: FIELDS.length })) + '. ' : ''}${esc(t('slipFieldsH'))}</p><div class="grid g2">${FIELDS.map(f => { const o = X.fields[f.k]; return `<label class="f"><span>${esc(t(f.l))}</span><input type="number" min="0" step="any" inputmode="decimal" data-f="${f.k}" value="${o.value ?? ''}" list="dl-${f.k}"><datalist id="dl-${f.k}">${o.options.map(v => `<option value="${v}">`).join('')}</datalist></label>`; }).join('')}</div>${X.text ? `<details style="margin-top:14px"><summary>${esc(t('slipText'))}</summary><pre dir="auto" class="small muted" style="white-space:pre-wrap;max-height:320px;overflow:auto;font-family:var(--body)">${esc(X.text)}</pre></details>` : ''}</section></div>` : ''}`;
    const paintCmp = () => { const box = $('[data-cmp]', el); if (!box) return; const rows = compare(Object.fromEntries(FIELDS.map(f => [f.k, X.fields[f.k].value])), pay(month)), F = (f, v) => v == null ? '–' : f.unit ? `${num(v)} ${t('hoursU')}` : money(v); box.innerHTML = `<div class="tblw"><table><thead><tr><th>${esc(t('concept'))}</th><th class="r">${esc(t('slipOnPaper'))}</th><th class="r">${esc(t('slipCalc'))}</th><th class="r">${esc(t('diff'))}</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(t(r.l))}</td><td class="r"><bdi>${F(r, r.slip)}</bdi></td><td class="r"><bdi>${F(r, r.calc)}</bdi></td><td class="r"><bdi>${r.diff == null ? '' : F(r, r.diff)}</bdi></td><td><span class="tag ${{ ok: 'ok', diff: 'warn', none: 'na' }[r.state]}">${esc(t({ ok: 'slipOk', diff: 'slipDiff', none: 'slipNoData' }[r.state]))}</span></td></tr>`).join('')}</tbody></table></div>`; }; paintCmp();
    $('[data-file]', el).onchange = e => { file = e.target.files[0] || null; };
    $('[data-month]', el).onchange = e => { if (/^\d{4}-\d\d$/.test(e.target.value)) { month = e.target.value; if (X) ui.paint(true); } };
    $('[data-man]', el).onclick = () => { X = manual(); ui.paint(true); };
    $('form', el).onsubmit = async e => { e.preventDefault(); if (!file) return toast(t('slipPick'), 'warn'); const st = $('[data-st]', el); st.textContent = t('slipReading'); await busy($('[type=submit]', el), async () => { try { const r = await readFile(file, p => { st.textContent = t('slipOcr', { p }); }), p = parse(r.text); X = { ...p, text: r.text.trim() }; if (p.month) month = p.month; await ui.paint(true); } catch (err) { console.error(err); st.textContent = ''; toast(err.message, 'bad', 7000); } }); };
    el.addEventListener('input', e => { const k = e.target.dataset.f; if (k) { X.fields[k].value = e.target.value === '' || !(+e.target.value >= 0) ? null : +e.target.value; paintCmp(); } });
  }
};

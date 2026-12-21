// Arranque, navegación y panel principal.
import { $, $$, esc, icon, chart, C, shell, toast, ask, uid } from './ui.js';
import { t, setLang, applyLang } from './translations.js';
import { S, load, init, pay, hours, money, num, hrs, fday, fdate, fmonth, todayIL, nowIL, saveItems, saveSettings } from './state.js';
import { addMonths, hm, monthDays, toHM, validateEntry } from './calculations.js';
import { accrued } from './payroll.js';
import { toUTC } from './holidays.js';
import { snapshot } from './storage.js';
import hoursView, { entryDialog } from './view-hours.js';
import payView from './view-payroll.js';
import simView from './view-simulator.js';
import profileView from './view-profile.js';
import lawView from './view-law.js';
import slipView from './view-payslip.js';
import reportsView from './view-reports.js';
import settingsView from './view-settings.js';

export const monthNav = () => `<div class="monthnav"><button class="btn sm ico" data-m="-1" aria-label="${esc(t('prev'))}">${icon('left', 'flip')}</button><strong aria-live="polite">${esc(fmonth(S.month))}</strong><button class="btn sm ico" data-m="1" aria-label="${esc(t('next'))}">${icon('right', 'flip')}</button>${S.month !== todayIL().slice(0, 7) ? `<button class="btn sm" data-m="0">${esc(t('today'))}</button>` : ''}</div>`;
const COL = { reg: C.s1, ot1: C.s2, ot2: C.s2, rest: C.s3, restOt1: C.s3, restOt2: C.s3 };
let focusDay = '';

/** Esfera de 24 h con forma de tsuba (guarda de katana): cada arco es un turno real. */
function dial(d) {
  const o = hours().days.get(d), r = 118, L = 2 * Math.PI * r, now = d === todayIL() ? hm(nowIL()) : null, pol = (a, q) => { const x = a / 1440 * 2 * Math.PI - Math.PI / 2; return [160 + q * Math.cos(x), 160 + q * Math.sin(x)]; };
  const arcs = (o?.segs || []).map(s => { const len = Math.max(2, s.len / 1440 * L - 1.5), a = s.from / 1440 * 360 - 90; return `<circle class="arc" cx="160" cy="160" r="${r}" stroke="${COL[s.c]}" ${/ot2|Ot2/.test(s.c) ? 'opacity=".72"' : ''} stroke-dasharray="${len} ${L}" style="--l:${len}" transform="rotate(${a} 160 160)"><title>${esc(t(s.c))}: ${toHM(s.from)} – ${toHM(s.from + s.len)}</title></circle>`; }).join('');
  const ticks = Array.from({ length: 24 }, (_, i) => { const [a, b] = pol(i * 60, 103), [c, e] = pol(i * 60, i % 6 ? 98 : 93); return `<path class="tick" d="M${a} ${b}L${c} ${e}"/>`; }).join('');
  const labs = [0, 6, 12, 18].map(h => { const [x, y] = pol(h * 60, 80); return `<text class="hr" x="${x}" y="${y + 4}">${String(h).padStart(2, '0')}</text>`; }).join('');
  const lobe = 'M' + Array.from({ length: 120 }, (_, i) => { const a = i / 60 * Math.PI, q = 141 + 9 * Math.cos(4 * a) - 1.5 * Math.cos(8 * a); return `${(160 + q * Math.cos(a)).toFixed(1)} ${(160 + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
  const hand = now == null ? '' : (() => { const [a, b] = pol(now, 62), [c, e] = pol(now, 131); return `<path class="hand" d="M${a} ${b}L${c} ${e}"/>`; })();
  return `<svg class="dial" viewBox="0 0 320 320" role="img" aria-label="${esc(t('dialLabel'))}: ${esc(o ? hrs(o.total) : t('dialEmpty'))}"><defs><radialGradient id="plate"><stop offset=".2" stop-color="#1d1233"/><stop offset=".78" stop-color="#120a22"/><stop offset="1" stop-color="#341556"/></radialGradient><linearGradient id="edge" x2="1" y2="1"><stop stop-color="#f3c8ff"/><stop offset=".45" stop-color="#a855f7"/><stop offset="1" stop-color="#f23bd1"/></linearGradient></defs>
  <g class="halo"><circle cx="160" cy="160" r="156" fill="none" stroke="#b98bff33" stroke-dasharray="2 9"/></g>
  <path class="plate" d="${lobe}"/><path d="${lobe}" fill="none" stroke="url(#edge)" stroke-width="1.6" style="filter:drop-shadow(0 0 7px #a855f7)"/>
  <circle cx="160" cy="160" r="${r}" fill="none" stroke="#ffffff0c" stroke-width="17"/>${ticks}${labs}${arcs}${hand}
  <circle cx="160" cy="160" r="58" fill="#0a0615" stroke="#b98bff44"/><text x="160" y="157" font-size="${o ? 31 : 22}" font-weight="600">${o ? num(o.total / 60, 2) : '–'}</text><text x="160" y="178" font-size="12.5" style="fill:var(--muted)">${esc(d === todayIL() ? t('today') : fdate(d, { day: 'numeric', month: 'short' }))}</text></svg>`;
}
function nextPayday() { const td = todayIL(), pd = Math.min(28, Math.max(1, +S.profile.payday || 9)); let m = td.slice(0, 7); if (+td.slice(8) > pd) m = addMonths(m, 1); const d = `${m}-${String(pd).padStart(2, '0')}`; return { d, n: Math.round((toUTC(d) - toUTC(td)) / 864e5) }; }

const dashboard = {
  icon: 'home', label: 'navDash',
  async render(el) {
    const P = S.profile, r = pay(S.month), td = todayIL(), np = nextPayday(), act = S.settings.active;
    const days = S.entries.filter(e => e.type === 'work' && e.date.startsWith(S.month)).map(e => e.date).sort(); if (!focusDay.startsWith(S.month)) focusDay = S.month === td.slice(0, 7) ? (hours().days.has(td) || !days.length ? td : days.filter(d => d <= td).at(-1) || td) : days.at(-1) || S.month + '-01';
    const base = r.earnings.filter(e => e.pension === 1).reduce((s, e) => s + e.amount, 0), monthly = P.payType === 'monthly' ? +P.rate : base || pay(addMonths(S.month, -1)).pensionable, a = P.startDate && P.startDate <= td ? accrued(P, S.entries, td, monthly) : null;
    const plan = r.daily.filter(o => o.date > td).reduce((s, o) => s + o.total, 0);
    const stat = (k, v, c = '', em = '') => `<div class="stat ${c}"><span>${esc(t(k))}</span><strong><bdi>${esc(v)}</bdi></strong>${em ? `<em>${esc(em)}</em>` : ''}</div>`;
    const recent = S.entries.filter(e => e.date.startsWith(S.month) && (e.date <= td || S.month > td)).sort((x, y) => (y.date + (y.start || '')) < (x.date + (x.start || '')) ? -1 : 1).slice(0, 6);
    el.innerHTML = `<div class="head"><div><h1>${esc(P.name ? t('dashHello', { n: P.name }) : t('dashTitle'))}</h1><p>${esc(t('dashIntro'))}</p></div>${monthNav()}</div>
    ${!S.dbOk ? `<div class="note bad">${esc(t('errDb'))}</div><br>` : ''}${location.protocol === 'file:' ? `<div class="note">${esc(t('fileMode'))}</div><br>` : ''}
    ${!S.hasProfile ? `<section class="panel hot" style="margin-bottom:16px"><div class="row"><div class="grow"><h2>${esc(t('startTitle'))}</h2><p class="muted" style="margin-top:6px">${esc(t('startBody'))}</p></div><a class="btn pri" href="#/perfil">${icon('user')}${esc(t('startBtn'))}</a></div></section>` : ''}
    <div class="hero"><section class="panel hot dialbox">${dial(focusDay)}
      <div class="punch">${act ? `<p class="small" style="text-align:center;margin-bottom:9px"><span class="tag ok">${esc(t('punchOn', { h: act.start }))}</span></p><button class="btn pri" data-out>${icon('stop')}${esc(t('punchOut'))}</button><button class="btn sm" data-drop style="margin-top:8px">${esc(t('punchDrop'))}</button>` : `<button class="btn pri" data-in>${icon('play')}${esc(t('punchIn'))}</button>`}</div></section>
      <section class="panel"><div class="grid stats">${stat('kHours', hrs(r.hours.total), '', plan ? t('planned', { h: hrs(plan) }) : '')}${stat('kGross', money(r.gross))}${stat('kNet', money(r.net), 'pk')}${stat('kPay', fdate(np.d, { day: 'numeric', month: 'short' }), 'cy', np.n ? t('inDays', { n: np.n }) : t('isToday'))}${stat('kDays', num(r.hours.workDays))}${stat('kOver', hrs(r.hours.overtime))}${stat('kDed', money(r.deductions.total))}${stat('kEmp', money(r.employer.total), 'cy', t('empNote'))}</div>
      <h2 style="margin:22px 0 10px">${esc(t('chDaily'))}</h2><div class="chart sm"><canvas id="cDaily" role="img" aria-label="${esc(t('chDaily'))}"></canvas></div></section></div>
    ${r.warnings.length ? `<div class="stack" style="margin-top:16px">${r.warnings.map(w => `<div class="note ${w === 'wProv' || w === 'wEarly' ? 'warn' : ''}">${esc(t(w))}</div>`).join('')}</div>` : ''}
    <div class="grid wide" style="margin-top:16px"><section class="panel"><h2>${esc(t('chYear'))}</h2><div class="chart"><canvas id="cYear" role="img" aria-label="${esc(t('chYear'))}"></canvas></div></section>
      <section class="panel"><h2>${esc(t('chSplit'))}</h2>${r.gross > 0 ? `<div class="chart"><canvas id="cSplit" role="img" aria-label="${esc(t('chSplit'))}"></canvas></div>` : `<div class="empty">${icon('coins')}<p>${esc(t('noEntries'))}</p></div>`}</section></div>
    <div class="grid g2" style="margin-top:16px"><section class="panel"><div class="ph"><h2>${esc(t('activity'))}</h2><button class="btn sm" data-add>${icon('plus')}${esc(t('addShift'))}</button></div>${recent.length ? `<ul class="list">${recent.map(e => { const o = hours().days.get(e.date); return `<li><span class="nowrap">${esc(fday(e.date))}</span><span class="grow muted small">${e.type === 'work' ? `<bdi>${e.start} – ${e.end}</bdi>` : esc(t(e.type))}${e.note ? ' · ' + esc(e.note) : ''}</span>${e.type === 'work' ? `<strong><bdi>${hrs(o?.total || 0)}</bdi></strong>` : ''}<button class="btn sm ico" data-edit="${e.id}" aria-label="${esc(t('edit'))}">${icon('edit')}</button></li>`; }).join('')}</ul>` : `<div class="empty">${icon('clock')}<p>${esc(t('noEntries'))}</p></div>`}</section>
      <section class="panel"><h2>${esc(t('rightsNow'))}</h2>${a ? `<dl class="kv"><dt>${esc(t('rSeniority'))}</dt><dd>${esc(t('rYears', { y: num(a.years, 1) }))}</dd><dt>${esc(t('rVac'))}</dt><dd>${esc(t('rVacV', { u: num(a.vacationUsed, 1), n: a.vacation.net }))}</dd><dt>${esc(t('rSick'))}</dt><dd>${esc(num(a.sick, 1))} ${esc(t('daysU'))}</dd><dt>${esc(t('rRec'))}</dt><dd>${esc(a.recreationReady ? t('rRecV', { d: a.recreationDays, a: money(a.recreation) }) : t('rRecWait'))}</dd><dt>${esc(t('rSev'))}</dt><dd><bdi>${money(a.severanceFund)}</bdi></dd><dt>${esc(t('rSevFull'))}</dt><dd>${a.severanceReady ? `<bdi>${money(a.severanceFull)}</bdi>` : esc(t('rRecWait'))}</dd></dl>` : `<p class="muted">${esc(t('rNeedStart'))}</p>`}</section></div>`;
    bindMonth(el);
    el.onclick = async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if ('in' in b.dataset) return saveSettings({ active: { date: todayIL(), start: nowIL() } });
      if ('out' in b.dataset) { const e = { id: uid(), date: act.date, type: 'work', start: act.start, end: nowIL(), breaks: [], note: '' }, err = validateEntry(e, S.entries); if (err) return entryDialog(e, { fresh: true, error: err, done: () => saveSettings({ active: null }) }); await saveItems('entries', e, false); await saveSettings({ active: null }); toast(t('punchSaved', { h: `${e.start} – ${e.end}` }), 'ok'); }
      if ('drop' in b.dataset && await ask(t('punchDropQ'))) saveSettings({ active: null });
      if ('add' in b.dataset) entryDialog({ date: S.month === td.slice(0, 7) ? td : S.month + '-01' }, { fresh: true });
      if (b.dataset.edit) entryDialog(S.entries.find(e => e.id === b.dataset.edit));
    };
  },
  after() {
    const r = pay(S.month), ds = monthDays(S.month), A = hours(), g = f => ds.map(d => { const o = A.days.get(d); return o ? Math.round(f(o) / 6) / 10 : 0; });
    chart('cDaily', { type: 'bar', stacked: true, fmt: (v) => num(v, 1) + ' ' + t('hoursU'), data: { labels: ds.map(d => +d.slice(8)), datasets: [{ label: t('gReg'), data: g(o => o.reg), backgroundColor: C.s1 }, { label: t('gOt'), data: g(o => o.ot1 + o.ot2), backgroundColor: C.s2 }, { label: t('gRest'), data: g(o => o.rest + o.restOt1 + o.restOt2), backgroundColor: C.s3 }] }, options: { onClick: (e, x) => { if (x[0]) { focusDay = ds[x[0].index]; const d = $('.dial'); if (d) d.outerHTML = dial(focusDay); } } } });
    const ms = Array.from({ length: 12 }, (_, i) => addMonths(S.month, i - 11)), has = m => S.entries.some(e => e.date.startsWith(m)) || S.adjustments.some(a => a.month === m), Y = ms.map(m => has(m) || m === S.month ? pay(m) : null);
    chart('cYear', { type: 'bar', fmt: (v, ax) => money(v, ax), data: { labels: ms.map(m => fmonth(m, { month: 'short' })), datasets: [{ label: t('gross'), data: Y.map(x => x?.gross ?? null), backgroundColor: C.s1 }, { label: t('net'), data: Y.map(x => x?.net ?? null), backgroundColor: C.s4 }] } });
    if (r.gross > 0) chart('cSplit', { type: 'doughnut', fmt: v => money(v), data: { labels: [t('net'), t('incomeTax'), `${t('ni')} + ${t('health')}`, t('pensionEe') + (r.deductions.study || r.deductions.other ? ' +' : '')], datasets: [{ data: [Math.max(0, r.net), r.deductions.incomeTax, r.deductions.ni + r.deductions.health, r.deductions.pension + r.deductions.study + r.deductions.other], backgroundColor: [C.s1, C.s2, C.s3, C.s4], borderColor: C.surf, borderWidth: 2 }] }, options: { cutout: '64%' } });
  }
};
export function bindMonth(el) { $$('[data-m]', el).forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); const n = +b.dataset.m; S.month = n ? addMonths(S.month, n) : todayIL().slice(0, 7); ui.paint(true); })); }

export let ui;
(async () => {
applyLang();
await load();
ui = shell({ title: 'MAX WORKTIME', views: { panel: dashboard, horas: hoursView, nomina: payView, simulador: simView, perfil: profileView, derechos: lawView, analizador: slipView, informes: reportsView, ajustes: settingsView } });
init(() => ui.paint(true));
$('#langs').onclick = e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); };
await ui.paint();
snapshot().catch(() => { });
let last = todayIL(); setInterval(() => { if (document.hidden || document.querySelector('dialog[open]') || ui.current() !== 'panel') return; const d = $('.dial'); if (d) d.outerHTML = dial(focusDay); if (last !== todayIL()) { last = todayIL(); ui.paint(true); } }, 60000);
})();

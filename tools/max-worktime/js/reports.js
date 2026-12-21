// Exportación de informes en PDF, CSV y XLSX. Todo se genera en el navegador.
import { S, pay, money, num, fdate, fmonth, hours } from './state.js';
import { t, isRTL } from './translations.js';
import { csv, download, lib } from './ui.js';
import { newPdf } from './pdfkit.js';
import { addMonths, CATS, monthDays, toHM } from './calculations.js';
import { holidayAt, dow } from './holidays.js';

const h2 = m => Math.round(m / 60 * 100) / 100;
export const earnLabel = e => e.label ? `${t(e.key)}: ${e.label}` : t(e.key);
export const DED = [['incomeTax', 'incomeTax'], ['ni', 'ni'], ['health', 'health'], ['pension', 'pensionEe'], ['study', 'studyEe'], ['other', 'otherDed']];
export const EMP = [['pension', 'pensionEr'], ['severance', 'severance'], ['study', 'studyEr'], ['ni', 'niEr']];
export const monthsOf = y => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
export const active = m => S.entries.some(e => e.date.startsWith(m)) || S.adjustments.some(a => a.month === m);
const holName = (d) => { const h = holidayAt(d, S.profile); return h ? h.name || t(h.key) : ''; };

/** Filas de detalle: una por registro. */
export function detail(month) {
  const A = hours();
  return S.entries.filter(e => e.date.startsWith(month)).sort((a, b) => (a.date + (a.start || '')) < (b.date + (b.start || '')) ? -1 : 1).map((e, i, l) => {
    const first = l.findIndex(x => x.date === e.date && x.type === 'work') === i, o = e.type === 'work' && first ? A.days.get(e.date) : null;
    return { e, o, hol: holName(e.date) };
  });
}
export function summaryRows(r) {
  return [[t('kHours'), h2(r.hours.total), t('hoursU')], [t('kOver'), h2(r.hours.overtime), t('hoursU')], [t('gRest'), h2(r.hours.restAll), t('hoursU')], [t('kDays'), r.hours.workDays, ''], [t('gross'), r.gross, '₪'], ...DED.filter(([k]) => r.deductions[k]).map(([k, l]) => [t(l), -r.deductions[k], '₪']), [t('totalDed'), -r.deductions.total, '₪'], [t('net'), r.net, '₪'], ...EMP.filter(([k]) => r.employer[k]).map(([k, l]) => [t(l), r.employer[k], '₪']), [t('totalEmp'), r.employer.total, '₪'], [t('cost'), r.cost, '₪']];
}
const DH = () => [t('date'), t('type'), t('start'), t('end'), t('breaks'), t('hoursTot'), t('gReg'), '125%', '150%', t('gRest'), t('gNight'), t('note')];
const detailRow = ({ e, o, hol }) => { const v = k => o ? h2(k === 'rest' ? o.rest + o.restOt1 + o.restOt2 : o[k]) : ''; return [e.date, t(e.type), e.start || '', e.end || '', e.type === 'work' ? (e.breaks || []).reduce((s, b) => s + +b.min, 0) : '', v('total'), v('reg'), v('ot1'), v('ot2'), v('rest'), v('night'), [e.note, hol].filter(Boolean).join(' · ')]; };
const YH = () => [t('month'), t('hoursTot'), t('kOver'), t('gross'), t('totalDed'), t('net'), t('pensionEe'), t('pensionEr'), t('severance'), t('totalEmp')];
const yearRow = m => { const r = pay(m); return [m, h2(r.hours.total), h2(r.hours.overtime), r.gross, r.deductions.total, r.net, r.deductions.pension, r.employer.pension, r.employer.severance, r.employer.total]; };
export const yearMonths = y => monthsOf(y).filter(active);
export const sumCols = rows => rows[0].map((_, i) => i ? Math.round(rows.reduce((s, r) => s + r[i], 0) * 100) / 100 : t('total'));

export function exportCSV(kind, p) {
  let rows;
  if (kind === 'month') { const r = pay(p); rows = [[t('repMonth'), fmonth(p)], [S.profile.name, S.profile.company], [], DH(), ...detail(p).map(detailRow), [], [t('repSummary')], ...summaryRows(r)]; }
  else { const ms = yearMonths(p).map(yearRow); rows = [[t('repYear'), p], [], YH(), ...ms, ...(ms.length ? [sumCols(ms)] : [])]; }
  const f = `max-worktime-${p}.csv`; download(f, csv(rows), 'text/csv;charset=utf-8'); return f;
}
export async function exportXLSX(kind, p) {
  await lib('xlsx.mini.min.js'); const X = window.XLSX, wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: isRTL() }] };
  const add = (name, rows, widths) => { const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({ wch: w })); for (const a in ws) if (a[0] !== '!' && ws[a].t === 'n' && !Number.isInteger(ws[a].v)) ws[a].z = '#,##0.00'; X.utils.book_append_sheet(wb, ws, name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)); };
  if (kind === 'month') { const r = pay(p); add(t('repSummary'), [[t('repMonth'), fmonth(p)], [S.profile.name, S.profile.company], [], ...summaryRows(r)], [42, 14, 6]); add(t('repDetail'), [DH(), ...detail(p).map(detailRow)], [12, 16, 9, 9, 10, 9, 9, 9, 9, 14, 14, 30]); add(t('earnings'), [[t('concept'), t('quantity'), t('rate'), '%', t('amount')], ...r.earnings.map(e => [earnLabel(e), e.qty ?? '', e.rate ?? '', e.pct ?? '', e.amount])], [36, 10, 10, 8, 12]); }
  else { const ms = yearMonths(p).map(yearRow); add(p, [YH(), ...ms, ...(ms.length ? [sumCols(ms)] : [])], [10, 10, 10, 12, 14, 12, 14, 14, 14, 16]); }
  const f = `max-worktime-${p}.xlsx`; download(f, X.write(wb, { bookType: 'xlsx', type: 'array' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); return f;
}
export async function exportPDF(kind, p, canvases = []) {
  const who = [S.profile.name, S.profile.company, S.profile.position].filter(Boolean).join(' · ') || 'MAX WORKTIME';
  const k = await newPdf(kind === 'month' ? `${t('repMonth')} – ${fmonth(p)}` : `${t('repYear')} – ${p}`, who), n2 = v => typeof v === 'number' ? num(v) : v;
  if (kind === 'month') {
    const r = pay(p), pm = addMonths(p, -1);
    k.h(t('repSummary')); k.table([t('concept'), t('amount')], summaryRows(r).map(([a, b, u]) => [a, u === '₪' ? money(b) : `${num(b)} ${u}`]), { right: [1] });
    canvases.forEach(c => c && k.image(c, 150));
    k.h(t('earnings')); k.table([t('concept'), t('quantity'), t('rate'), t('amount')], r.earnings.map(e => [earnLabel(e), e.qty != null ? `${num(e.qty)} ${t(e.unit === 'h' ? 'hoursU' : 'daysU')}` : '', e.rate != null ? money(e.rate) + (e.pct ? ` × ${num(e.pct)}%` : '') : '', money(e.amount)]), { right: [1, 2, 3] });
    k.h(t('repCal')); const ds = monthDays(p), pad = Array(dow(ds[0])).fill(''), cells = [...pad, ...ds.map(d => { const o = hours().days.get(d), ab = S.entries.filter(e => e.date === d && e.type !== 'work').map(e => t(e.type)); return [String(+d.slice(8)), o ? num(h2(o.total)) + ' ' + t('hoursU') : '', ...ab, holName(d)].filter(Boolean).join(' – '); })]; while (cells.length % 7) cells.push('');
    const wk = []; for (let i = 0; i < cells.length; i += 7) wk.push(cells.slice(i, i + 7)); k.table([0, 1, 2, 3, 4, 5, 6].map(i => new Intl.DateTimeFormat(isRTL() ? 'he-IL' : document.documentElement.lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + i)))), wk);
    const det = detail(p); if (det.length) { k.h(t('repDetail')); k.table([t('date'), t('type'), t('start'), t('end'), t('breaks'), t('hoursTot'), t('gReg'), t('gOt'), t('gRest')], det.map(x => { const c = detailRow(x); return [fdate(c[0], { day: '2-digit', month: '2-digit' }), c[1], c[2], c[3], n2(c[4]), n2(c[5]), n2(c[6]), x.o ? num(h2(x.o.ot1 + x.o.ot2)) : '', n2(c[9])]; }), { right: [4, 5, 6, 7, 8] }); }
    if (active(pm)) { const q = pay(pm); k.h(t('repCmp', { m: fmonth(pm) })); k.table([t('concept'), fmonth(pm), fmonth(p), t('diff')], [['gross', x => x.gross], ['totalDed', x => x.deductions.total], ['net', x => x.net]].map(([l, f]) => [t(l), money(f(q)), money(f(r)), money(f(r) - f(q))]), { right: [1, 2, 3] }); }
  } else {
    const ms = yearMonths(p).map(yearRow); canvases.forEach(c => c && k.image(c, 170));
    if (ms.length) k.table(YH(), [...ms, sumCols(ms)].map((r, i) => r.map((v, j) => j === 0 ? (i < ms.length ? fmonth(v, { month: 'short' }) : v) : num(v))), { right: [1, 2, 3, 4, 5, 6, 7, 8, 9] }); else k.text(t('repEmpty'));
  }
  const f = `max-worktime-${p}.pdf`; k.save(f, t('footer')); return f;
}

// Motor de nómina. Separa siempre lo que se descuenta al trabajador de lo que aporta la empresa.
import { ruleAt, brackets, childPoints, recreationDays, vacationDays, NI_2024 } from './rules.js';
import { analyzeHours, sickPercents, monthDays, isWorkday, CATS, addMonths } from './calculations.js';
import { holidayAt, toUTC } from './holidays.js';

export const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const pct = (n, p) => n * (+p || 0) / 100;
const lastDay = m => monthDays(m).at(-1);
let niScenario = 'extended';
/** 2027: 'extended' mantiene la subida temporal (borrador publicado); 'expired' vuelve a los tipos de 2024. */
export const setNiScenario = s => { niScenario = s === 'expired' ? 'expired' : 'extended'; };

export function creditPoints(p, year) {
  if (p.pointsMode === 'manual') return { total: +p.points || 0, parts: [['ptManual', +p.points || 0]] };
  const parts = []; if (p.resident) parts.push(['ptResident', 2.25]); if (p.gender === 'f') parts.push(['ptWoman', .5]);
  const kids = String(p.childYears || '').split(/[\s,;]+/).map(Number).filter(y => y > 1950 && y <= year).reduce((s, y) => s + childPoints(year - y, !!p.childMain), 0);
  if (kids) parts.push(['ptKids', kids]); if (p.singleParent) parts.push(['ptSingle', 1]); if (+p.extraPoints) parts.push(['ptExtra', +p.extraPoints]);
  return { total: parts.reduce((s, x) => s + x[1], 0), parts };
}
/** ¿Hay obligación de pensión en este mes? */
export function pensionActive(p, month) {
  if (p.pensionMode === 'on') return true; if (p.pensionMode === 'off') return false; if (!p.startDate) return true;
  const r = ruleAt('pension', month + '-01').v, y = +month.slice(0, 4);
  if (+p.birthYear && y - +p.birthYear < (p.gender === 'f' ? r.ageF : r.ageM)) return false;
  return month >= addMonths(p.startDate.slice(0, 7), p.pensionPrior ? r.waitPrior : r.waitNew);
}
export function incomeTax(taxable, v, points, pensionEe, pensionBase, p) {
  if (p.taxMode === 'flat') return { gross: pct(taxable, p.taxRate), credits: 0, pensionCredit: 0, locality: 0, tax: pct(taxable, p.taxRate), steps: [[taxable, +p.taxRate, pct(taxable, p.taxRate)]], flat: true };
  let prev = 0, tax = 0; const steps = [];
  for (const [top, rate] of brackets(v)) { const part = Math.max(0, Math.min(taxable, top) - prev); if (part > 0) { steps.push([part, rate, pct(part, rate)]); tax += pct(part, rate); } prev = top; }
  if (taxable > v.surtaxFrom) { const x = taxable - v.surtaxFrom; steps.push([x, v.surtax, pct(x, v.surtax), 'surtax']); tax += pct(x, v.surtax); }
  const credits = points * v.creditPoint, cap = pct(Math.min(pensionBase, v.pensionCreditCap), v.pensionCreditPct), pensionCredit = pct(Math.min(pensionEe, cap), v.pensionCredit);
  const locality = +p.localityPct ? pct(+p.localityCap ? Math.min(taxable, p.localityCap / 12) : taxable, p.localityPct) : 0;
  return { gross: tax, credits, pensionCredit, locality, tax: Math.max(0, tax - credits - pensionCredit - locality), steps, flat: false };
}
/** Liquida un bruto ya desglosado. earnings: [{key,label?,qty?,unit?,rate?,pct?,amount,pension}] */
export function settle({ earnings, deductions = [], reimbursements = [], profile: p, date }) {
  const T = ruleAt('incomeTax', date), N = ruleAt('nationalInsurance', date), n = { ...N.v }, warn = [];
  if (N.status === 'provisional') { warn.push('wProv'); if (niScenario === 'expired') Object.assign(n, NI_2024); }
  if (T.early || N.early) warn.push('wEarly');
  earnings = earnings.filter(e => Math.abs(e.amount) >= .005).map(e => ({ ...e, amount: r2(e.amount) }));
  const gross = r2(earnings.reduce((s, e) => s + e.amount, 0)), pensionable = p.pensionBase === 'all' ? gross : r2(earnings.reduce((s, e) => s + (e.pension ?? 0) * e.amount, 0));
  const pen = pensionActive(p, date.slice(0, 7)), pensionEe = pen ? r2(pct(pensionable, p.pensionEe)) : 0, pensionEr = pen ? r2(pct(pensionable, p.pensionEr)) : 0, severance = pen ? r2(pct(pensionable, p.severancePct)) : 0;
  const studyBase = p.studyBaseCap ? Math.min(pensionable, T.v.studyCap) : pensionable, studyEe = p.studyOn ? r2(pct(studyBase, p.studyEe)) : 0, studyEr = p.studyOn ? r2(pct(studyBase, p.studyEr)) : 0;
  const imputed = p.studyOn ? r2(pct(Math.max(0, studyBase - T.v.studyCap), p.studyEr)) : 0; // aportación empresarial sobre el tope: ingreso ficticio que tributa
  const taxable = gross + imputed, points = creditPoints(p, +date.slice(0, 4)), tax = incomeTax(taxable, T.v, points.total, pensionEe, pensionable, p);
  const low = p.niMode === 'full' ? 0 : Math.min(taxable, n.threshold), high = Math.max(0, Math.min(taxable, n.ceiling) - low), ex = p.niMode === 'exempt';
  const ni = ex ? 0 : r2(pct(low, n.niLow) + pct(high, n.niHigh)), health = ex ? 0 : r2(pct(low, n.healthLow) + pct(high, n.healthHigh)), niEr = r2(pct(low, n.erLow) + pct(high, n.erHigh));
  if (ex) warn.push('wNiExempt');
  const it = r2(tax.tax), other = r2(deductions.reduce((s, d) => s + d.amount, 0)), reimb = r2(reimbursements.reduce((s, d) => s + d.amount, 0));
  const totalDed = r2(it + ni + health + pensionEe + studyEe + other), employer = { pension: pensionEr, severance, study: studyEr, ni: niEr, total: r2(pensionEr + severance + studyEr + niEr) };
  // El neto solo resta deducciones del trabajador. Las aportaciones de la empresa nunca entran aquí.
  const net = r2(gross - totalDed);
  return { earnings, gross, pensionable, taxable, imputed, deductions: { incomeTax: it, ni, health, pension: pensionEe, study: studyEe, other, total: totalDed }, deductionItems: deductions, reimbursements, reimb, net, received: r2(net + reimb), employer, cost: r2(gross + reimb + employer.total), tax, points, pensionActive: pen, warnings: warn, rules: { tax: T, ni: { ...N, v: n } } };
}
const PCT = { reg: () => 100, ot1: r => r.ot1, ot2: r => r.ot2, rest: r => r.rest, restOt1: r => r.restOt1, restOt2: r => r.restOt2 };
export const hourValue = p => p.payType === 'monthly' ? (+p.rate || 0) / ((+p.weeklyHours || 42) * 182 / 42) : +p.rate || 0;
export const dailyHours = p => (+p.weeklyHours || 42) / (+p.daysPerWeek || 5);
/** Convierte horas por categoría en líneas de ingreso. */
export function hourLines(cat, p, date) {
  const r = ruleAt('workingTime', date).v, hv = hourValue(p), out = [];
  for (const c of CATS) if (cat[c] > 0 && !(p.payType === 'monthly' && c === 'reg')) { const q = cat[c] / 60, f = PCT[c](r); out.push({ key: c, qty: q, unit: 'h', rate: hv, pct: f, amount: q * hv * f / 100, pension: c === 'reg' ? 1 : c === 'rest' ? 100 / f : 0 }); }
  if (cat.night > 0 && +p.nightPremium) out.push({ key: 'nightPrem', qty: cat.night / 60, unit: 'h', rate: hv, pct: +p.nightPremium, amount: cat.night / 60 * hv * p.nightPremium / 100, pension: 0 });
  return out;
}
export function computeMonth({ month, profile: p, entries, adjustments = [], hours }) {
  const date = lastDay(month), A = hours || analyzeHours(entries, p), mine = entries.filter(e => e.date.startsWith(month)), cat = { night: 0 }; CATS.forEach(c => cat[c] = 0);
  let total = 0, workDays = 0; const daily = [];
  for (const d of monthDays(month)) { const o = A.days.get(d); if (!o) continue; daily.push(o); total += o.total; if (o.total) workDays++; cat.night += o.nightPaid; CATS.forEach(c => cat[c] += o[c]); }
  const earnings = [], warn = [], hv = hourValue(p), dh = dailyHours(p), sick = sickPercents(entries, p), abs = { vacation: 0, sick: 0, holiday: 0, absence: 0, unpaid: 0 };
  mine.forEach(e => { if (e.type in abs) abs[e.type] += +e.fraction || 1; });
  const wd = monthDays(month).filter(d => isWorkday(d, p));
  if (p.payType === 'monthly') {
    // Mes de alta: parte proporcional por días laborables. Las ausencias sin sueldo restan días.
    const on = p.startDate ? wd.filter(d => d >= p.startDate).length : wd.length; const base = (+p.rate || 0) * on / (wd.length || 1), day = (+p.rate || 0) / (wd.length || 1);
    earnings.push({ key: 'base', amount: base, pension: 1 });
    const lost = abs.unpaid + abs.absence; if (lost) earnings.push({ key: 'unpaidDays', qty: lost, unit: 'd', rate: day, amount: -Math.min(base, lost * day), pension: 1 });
    const sickLost = mine.filter(e => e.type === 'sick' && isWorkday(e.date, p)).reduce((s, e) => s + (+e.fraction || 1) * (1 - sick[e.id] / 100), 0); if (sickLost) earnings.push({ key: 'sickCut', qty: sickLost, unit: 'd', rate: day, amount: -sickLost * day, pension: 1 });
  } else {
    const dv = dh * hv;
    if (abs.vacation) earnings.push({ key: 'vacationPay', qty: abs.vacation, unit: 'd', rate: dv, amount: abs.vacation * dv, pension: 1 });
    const sq = mine.filter(e => e.type === 'sick').reduce((s, e) => s + (+e.fraction || 1) * sick[e.id] / 100, 0); if (sq) earnings.push({ key: 'sickPay', qty: sq, unit: 'd', rate: dv, amount: sq * dv, pension: 1 });
    let hq = 0; for (const e of mine) if (e.type === 'holiday') { const okT = !p.startDate || toUTC(e.date) >= toUTC(addMonths(p.startDate.slice(0, 7), 3) + p.startDate.slice(7, 8) + String(Math.min(28, +p.startDate.slice(8))).padStart(2, '0')); if (okT && isWorkday(e.date, p)) hq += +e.fraction || 1; else warn.push(okT ? 'wHolRest' : 'wHol3'); }
    if (hq) earnings.push({ key: 'holidayPay', qty: hq, unit: 'd', rate: dv, amount: hq * dv, pension: 1 });
  }
  earnings.unshift(...(p.payType === 'monthly' ? [] : hourLines(cat, p, date))); if (p.payType === 'monthly') earnings.push(...hourLines(cat, p, date));
  if (+p.travelPerDay && workDays) earnings.push({ key: 'travel', qty: workDays, unit: 'd', rate: +p.travelPerDay, amount: workDays * p.travelPerDay, pension: 0 });
  const ded = [], re = [];
  for (const a of adjustments) { if (!(a.month === month || (a.recurring && a.month <= month && (!a.until || month <= a.until)))) continue; if (a.kind === 'deduction') ded.push(a); else if (a.kind === 'reimbursement') re.push(a); else earnings.push({ key: a.kind, label: a.label, amount: +a.amount, pension: a.pensionable ? 1 : 0 }); }
  const out = settle({ earnings, deductions: ded, reimbursements: re, profile: p, date });
  const mw = ruleAt('minimumWage', date).v, floor = +p.daysPerWeek === 6 && +p.weeklyHours > 42 ? mw.hour186 : mw.hour182, age = +p.birthYear ? +month.slice(0, 4) - p.birthYear : 99;
  if (hv > 0 && hv + .005 < floor && age >= 18) warn.push('wMin'); if (daily.some(o => o.warn.includes('wDay12'))) warn.push('wDay12'); if (daily.some(o => o.warn.includes('wNoBreak'))) warn.push('wNoBreak');
  if (+p.travelPerDay > ruleAt('travel', date).v.dayMax) warn.push('wTravel');
  out.warnings = [...new Set([...out.warnings, ...warn])];
  return { month, ...out, hours: { total, workDays, ...cat, overtime: cat.ot1 + cat.ot2 + cat.restOt1 + cat.restOt2, restAll: cat.rest + cat.restOt1 + cat.restOt2 }, daily, absences: abs, minFloor: floor };
}
export function yearsOfWork(start, date) { if (!start || date < start) return 0; const [y, m, d] = start.split('-').map(Number), [Y, M, D] = date.split('-').map(Number); return Y - y + (M - m) / 12 + (D - d) / 365; }
/** Derechos acumulados estimados en una fecha. */
export function accrued(p, entries, date, baseMonthly) {
  const years = yearsOfWork(p.startDate, date), share = Math.min(1, (+p.weeklyHours || 42) / 42), sr = ruleAt('sick', date).v, months = Math.floor(years * 12 + .001);
  const calYear = p.startDate ? +date.slice(0, 4) - +p.startDate.slice(0, 4) + 1 : 1, vac = vacationDays(Math.max(1, calYear), +p.daysPerWeek);
  const used = t => entries.filter(e => e.type === t && e.date <= date && (t === 'sick' || e.date.slice(0, 4) === date.slice(0, 4))).reduce((s, e) => s + (+e.fraction || 1), 0);
  const rd = recreationDays(Math.ceil(years) || 1), rate = ruleAt('recreation', date).v.day; let funded = 0;
  if (p.startDate) for (let m = p.startDate.slice(0, 7); m <= date.slice(0, 7); m = addMonths(m, 1)) if (pensionActive(p, m)) funded++;
  return { years, months, vacation: vac, vacationUsed: used('vacation'), sick: Math.max(0, Math.min(sr.cap, months * sr.perMonth) - used('sick')), recreationDays: rd, recreation: r2(rd * rate * share), recreationReady: years >= 1, severanceFund: r2(funded * pct(baseMonthly, p.severancePct)), severanceFull: r2(years * baseMonthly), severanceReady: years >= 1 };
}
/** Simulador: construye un mes a partir de turnos tipo y lo liquida con el mismo motor. */
export function simulate(o, p, date) {
  const q = { ...p, payType: o.payType, rate: +o.rate || 0, daysPerWeek: +o.daysPerWeek || p.daysPerWeek, nightPremium: +o.nightPremium || 0, startDate: '', pensionMode: o.pension === false ? 'off' : 'on', studyOn: !!o.study, travelPerDay: 0, ...(o.pensionEe != null ? { pensionEe: o.pensionEe } : {}) };
  const r = ruleAt('workingTime', date).v, f = o.half ? .5 : 1, cat = { night: 0 }; CATS.forEach(c => cat[c] = 0);
  const thr = q.daysPerWeek === 6 ? r.day6 : r.weekly / 5, add = (n, h, base, rest) => { const reg = Math.min(h, base), x = Math.max(0, h - base), a = Math.min(x, r.tier1Hours), b = x - a; cat[rest ? 'rest' : 'reg'] += n * reg * 60 * f; cat[rest ? 'restOt1' : 'ot1'] += n * a * 60 * f; cat[rest ? 'restOt2' : 'ot2'] += n * b * 60 * f; };
  const H = +o.hours || 0; add(+o.days || 0, H, thr); add(+o.nights || 0, H, r.night); add(+o.saturdays || 0, H, thr, true); cat.night = (+o.nights || 0) * Math.min(H, 8) * 60 * f; cat.ot1 += (+o.ot1 || 0) * 60 * f; cat.ot2 += (+o.ot2 || 0) * 60 * f;
  const earn = []; if (o.payType === 'monthly') earn.push({ key: 'base', amount: q.rate * f, pension: 1 });
  earn.push(...hourLines(cat, q, date)); const shifts = ((+o.days || 0) + (+o.nights || 0) + (+o.saturdays || 0)) * f;
  if (+o.travel) earn.push({ key: 'travel', qty: shifts, unit: 'd', rate: +o.travel, amount: shifts * o.travel, pension: 0 }); if (+o.bonus) earn.push({ key: 'bonus', amount: +o.bonus, pension: 0 });
  const s = settle({ earnings: earn, profile: q, date }), hours = CATS.reduce((a, c) => a + cat[c], 0) / 60; return { ...s, hoursTotal: hours, perHour: hours ? s.net / hours : 0 };
}
export { holidayAt };

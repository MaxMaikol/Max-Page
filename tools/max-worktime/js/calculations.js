// Motor de horas. No conoce la interfaz: recibe registros y perfil, devuelve minutos clasificados.
import { ruleAt } from './rules.js';
import { addDays, dow, holidayAt, sunsetUTC, toUTC } from './holidays.js';

const TZ = 'Asia/Jerusalem', offs = new Map();
const tzf = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
/** Diferencia con UTC en minutos. Se usa la hora de Israel aunque el dispositivo esté en otra zona, y respeta el cambio de hora. */
function offset(min) {
  const h = Math.floor(min / 60); let o = offs.get(h);
  if (o === undefined) { const p = Object.fromEntries(tzf.formatToParts(new Date(h * 36e5)).map(x => [x.type, +x.value])); o = (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - h * 36e5) / 6e4; offs.set(h, o); }
  return o;
}
export const epoch = (date, min) => { const w = toUTC(date) / 6e4 + min; let u = w - offset(w - 120); u = w - offset(u); return u; };
export const hm = s => { const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : NaN; };
export const toHM = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
export const ABSENCES = ['vacation', 'sick', 'holiday', 'absence', 'unpaid'];
export const CATS = ['reg', 'ot1', 'ot2', 'rest', 'restOt1', 'restOt2'];

export const DEFAULT_PROFILE = {
  id: 'main', name: '', company: '', position: '', startDate: '', contract: 'full', payType: 'hourly', rate: 0, daysPerWeek: 5, weeklyHours: 42, shortDay: 4, dayThreshold: '',
  restDay: 6, holidaySet: 'jewish', customHolidays: [], restMode: 'auto', restStart: '16:00', restEnd: '18:30', nightPremium: 0, breaksPaid: false, travelPerDay: 0, payday: 9,
  employers: 1, mainJob: true, taxMode: 'brackets', taxRate: 47, niMode: 'regular', gender: '', birthYear: '', childYears: '', childMain: false, singleParent: false, resident: true, pointsMode: 'auto', points: 2.25, extraPoints: 0, localityPct: 0, localityCap: 0,
  pensionMode: 'auto', pensionPrior: false, pensionEe: 6, pensionEr: 6.5, severancePct: 6, pensionBase: 'base', studyOn: false, studyEe: 2.5, studyEr: 7.5, studyBaseCap: true, sickFromDay1: false
};

/** Intervalo real (minutos desde 1970) de una jornada. Si la salida no es posterior a la entrada, termina al día siguiente. */
export function interval(e) {
  const a = hm(e.start), b = hm(e.end); if (Number.isNaN(a) || Number.isNaN(b)) return null;
  const next = b <= a; return { s: epoch(e.date, a), e: epoch(next ? addDays(e.date, 1) : e.date, b), next };
}
export function breakIntervals(e) {
  const iv = interval(e); if (!iv) return [];
  return (e.breaks || []).filter(b => b.min > 0).map(b => { let s; if (b.start) { const m = hm(b.start); s = epoch(e.date, m); if (s < iv.s) s = epoch(addDays(e.date, 1), m); } else s = iv.s + Math.floor((iv.e - iv.s - b.min) / 2); return { s, e: s + b.min }; });
}
/** Valida un registro frente a los demás. Devuelve la clave del error o null. */
export function validateEntry(e, all) {
  if (!/^\d{4}-\d\d-\d\d$/.test(e.date || '') || Number.isNaN(toUTC(e.date))) return 'vDate';
  const others = all.filter(x => x.id !== e.id);
  if (e.type !== 'work') {
    const same = others.filter(x => x.date === e.date), frac = +e.fraction || 1;
    if (same.some(x => x.type === 'work') && frac === 1) return 'vWorkSameDay';
    if (same.filter(x => x.type !== 'work').reduce((s, x) => s + (+x.fraction || 1), 0) + frac > 1) return 'vDup';
    return null;
  }
  const iv = interval(e); if (!iv) return 'vTime';
  if (hm(e.start) === hm(e.end)) return 'vZero';
  const len = iv.e - iv.s, br = breakIntervals(e);
  if ((e.breaks || []).some(b => !(+b.min >= 0) || !Number.isInteger(+b.min) || (b.start && Number.isNaN(hm(b.start))))) return 'vBreak';
  if (br.reduce((s, b) => s + b.e - b.s, 0) >= len) return 'vBreakLong';
  if (br.some(b => b.s < iv.s || b.e > iv.e)) return 'vBreakOut';
  br.sort((a, b) => a.s - b.s); if (br.some((b, i) => i && b.s < br[i - 1].e)) return 'vBreakOverlap';
  for (const x of others) {
    if (Math.abs(toUTC(x.date) - toUTC(e.date)) > 864e5) continue;
    if (x.type === 'work') { const o = interval(x); if (o && iv.s < o.e && o.s < iv.e) return 'vOverlap'; } else if (x.date === e.date && (+x.fraction || 1) === 1) return 'vAbsSameDay';
  }
  return null;
}

/** Ventana de descanso semanal o festivo que cubre una fecha. */
function restWindow(d, p) {
  const isRest = dow(d) === +p.restDay, hol = holidayAt(d, p); if (!isRest && !hol) return null;
  const sundown = (isRest && +p.restDay === 6) || (hol && hol.key !== 'custom');
  if (!sundown) return [epoch(d, 0), epoch(addDays(d, 1), 0)];
  const eve = addDays(d, -1);
  if (p.restMode === 'fixed') return [epoch(eve, hm(p.restStart)), epoch(d, hm(p.restEnd))];
  return [toUTC(eve) / 6e4 + sunsetUTC(eve) - 18, toUTC(d) / 6e4 + sunsetUTC(d) + 40]; // entrada habitual 18 min antes de la puesta; salida ~40 min después
}
export const isEve = (d, p) => { const n = addDays(d, 1); return dow(n) === +p.restDay || !!holidayAt(n, p); };
export const weekStart = (d, p) => addDays(d, -((dow(d) - +p.restDay - 1 + 14) % 7));
/** Jornada diaria ordinaria (horas) antes de contar horas extra. */
export function dayThreshold(d, p, night) {
  const r = ruleAt('workingTime', d).v; let h = +p.dayThreshold || (+p.daysPerWeek === 6 ? r.day6 : dow(d) === +p.shortDay ? r.day5short : r.day5);
  if (isEve(d, p)) h = Math.min(h, r.eve); if (night) h = Math.min(h, r.night); return h;
}
export const isWorkday = (d, p) => { const w = dow(d); if (w === +p.restDay) return false; return +p.daysPerWeek === 6 || w !== (+p.restDay + 6) % 7; };

/** Clasifica cada minuto trabajado. Devuelve { días: Map(fecha → resumen), semanas: Map }. */
export function analyzeHours(entries, p) {
  const weeks = new Map(), days = new Map(), weekly = new Map();
  for (const e of entries) if (e.type === 'work') { const w = weekStart(e.date, p); (weeks.get(w) || weeks.set(w, []).get(w)).push(e); }
  for (const [w, list] of weeks) {
    let weekReg = 0, weekOt = 0, weekTot = 0; const byDay = {};
    for (const e of list) (byDay[e.date] ||= []).push(e);
    for (const d of Object.keys(byDay).sort()) {
      const r = ruleAt('workingTime', d).v, mins = []; let gross = 0, night = 0;
      for (const e of byDay[d]) { const iv = interval(e); if (!iv) continue; gross += iv.e - iv.s; const br = (e.breaksPaid ?? p.breaksPaid) ? [] : breakIntervals(e); for (let m = iv.s; m < iv.e; m++) if (!br.some(b => m >= b.s && m < b.e)) mins.push(m); }
      mins.sort((a, b) => a - b);
      const isNight = m => { const l = (((m + offset(m)) % 1440) + 1440) % 1440; return l >= 1320 || l < 360; };
      for (const m of mins) if (isNight(m)) night++;
      const nightShift = night >= r.nightMin * 60, thr = Math.round(dayThreshold(d, p, nightShift) * 60), wins = [d, addDays(d, 1)].map(x => restWindow(x, p)).filter(Boolean);
      const o = { date: d, total: mins.length, gross, breaks: gross - mins.length, night, nightShift, threshold: thr, reg: 0, ot1: 0, ot2: 0, rest: 0, restOt1: 0, restOt2: 0, nightPaid: night, segs: [] };
      let dayReg = 0, dayOt = 0, seg = null;
      for (const m of mins) {
        const ot = dayReg >= thr || weekReg >= r.weekly * 60, rest = wins.some(x => m >= x[0] && m < x[1]); let c;
        if (ot) { dayOt++; weekOt++; const t1 = dayOt <= r.tier1Hours * 60; c = rest ? (t1 ? 'restOt1' : 'restOt2') : t1 ? 'ot1' : 'ot2'; } else { dayReg++; weekReg++; c = rest ? 'rest' : 'reg'; }
        o[c]++; const l = (((m + offset(m)) % 1440) + 1440) % 1440;
        if (seg && seg.c === c && seg.m === m - 1) { seg.m = m; seg.len++; } else o.segs.push(seg = { c, from: l, m, len: 1, night: isNight(m) });
      }
      o.segs.forEach(s => delete s.m); weekTot += o.total; days.set(d, o);
      o.warn = [o.total > r.maxDay * 60 && 'wDay12', o.gross >= 360 && gross === o.total && !(p.breaksPaid) && 'wNoBreak'].filter(Boolean);
    }
    weekly.set(w, { total: weekTot, reg: weekReg, ot: weekOt, over: weekOt > ruleAt('workingTime', w).v.maxWeekOt * 60 });
  }
  return { days, weekly };
}
/** Porcentaje de pago de cada día de enfermedad según su posición en la secuencia. */
export function sickPercents(entries, p) {
  const list = entries.filter(e => e.type === 'sick').sort((a, b) => a.date < b.date ? -1 : 1), out = {}; let prev = null, n = 0;
  for (const e of list) {
    let linked = false;
    if (prev) { linked = true; for (let d = addDays(prev, 1); d < e.date; d = addDays(d, 1)) if (isWorkday(d, p) && !holidayAt(d, p)) { linked = false; break; } }
    // Mensual: cuentan todos los días naturales. Por hora: solo los días laborables (חוק דמי מחלה, §2).
    n = linked ? n + (p.payType === 'monthly' ? (toUTC(e.date) - toUTC(prev)) / 864e5 : 1) : 1;
    const r = ruleAt('sick', e.date).v; out[e.id] = p.sickFromDay1 ? 100 : n === 1 ? r.day1 : n <= 3 ? r.day23 : r.day4; prev = e.date;
  }
  return out;
}
export const monthDays = m => { const [y, k] = m.split('-').map(Number), n = new Date(Date.UTC(y, k, 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`); };
export const addMonths = (m, n) => { const [y, k] = m.split('-').map(Number), d = new Date(Date.UTC(y, k - 1 + n, 1)); return d.toISOString().slice(0, 7); };
/** Genera registros a partir de un horario recurrente sin pisar nada de lo existente. */
export function expandSchedule(s, month, entries, p, id) {
  const add = [], skipped = [];
  for (const d of monthDays(month)) {
    if (!s.weekdays.includes(dow(d)) || (s.from && d < s.from) || (s.to && d > s.to)) continue;
    if (s.skipHolidays && holidayAt(d, p)) { skipped.push(d); continue; }
    const e = { id: id(), date: d, type: 'work', start: s.start, end: s.end, breaks: s.breakMin ? [{ min: +s.breakMin }] : [], note: '', scheduleId: s.id };
    if (validateEntry(e, [...entries, ...add])) skipped.push(d); else add.push(e);
  }
  return { add, skipped };
}

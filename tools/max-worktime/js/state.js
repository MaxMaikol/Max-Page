// Estado central: carga desde IndexedDB, guarda cada cambio y avisa a la interfaz y a otras pestañas.
import * as db from './storage.js';
import { DEFAULT_PROFILE, analyzeHours } from './calculations.js';
import { computeMonth, setNiScenario } from './payroll.js';
import { setCustomRules } from './rules.js';
import { getLang, locale, t } from './translations.js';
import { toast } from './ui.js';

export const S = { profile: { ...DEFAULT_PROFILE }, hasProfile: false, entries: [], schedules: [], adjustments: [], payrolls: [], reports: [], settings: { id: 'main', niScenario: 'extended', customRules: [], active: null }, month: '', dbOk: true };
export const todayIL = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());
export const nowIL = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
let cache = new Map(), hoursMemo = null, onChange = () => {};
const bc = 'BroadcastChannel' in globalThis ? new BroadcastChannel('max-worktime') : null;
export function touch(paint = true) { cache = new Map(); hoursMemo = null; setCustomRules(S.settings.customRules); setNiScenario(S.settings.niScenario); if (paint) onChange(); }
export async function load() {
  try {
    const [p, e, s, a, pr, r, st] = await Promise.all(['profile', 'entries', 'schedules', 'adjustments', 'payrolls', 'reports', 'settings'].map(db.all));
    const mine = p.find(x => x.id === 'main'); S.hasProfile = !!mine; S.profile = { ...DEFAULT_PROFILE, ...mine }; S.entries = e; S.schedules = s; S.adjustments = a; S.payrolls = pr; S.reports = r; S.settings = { ...S.settings, ...st.find(x => x.id === 'main') };
  } catch (e) { console.error(e); S.dbOk = false; }
  S.month ||= todayIL().slice(0, 7); touch(false);
}
export function init(fn) { onChange = fn; if (bc) bc.onmessage = async () => { await load(); onChange(); }; }
const persist = async fn => { if (!S.dbOk) return; try { await fn(); bc?.postMessage(1); } catch (e) { toast(t('errSave', { e: e.message }), 'bad'); throw e; } };
export async function saveItems(store, items, paint = true) { const list = Array.isArray(items) ? items : [items]; await persist(() => db.put(store, list)); for (const x of list) { const i = S[store].findIndex(y => y.id === x.id); i < 0 ? S[store].push(x) : S[store][i] = x; } touch(paint); }
export async function removeItem(store, id, paint = true) { await persist(() => db.del(store, id)); S[store] = S[store].filter(x => x.id !== id); touch(paint); }
export async function saveProfile(p) { p.id = 'main'; await persist(() => db.put('profile', p)); S.profile = { ...DEFAULT_PROFILE, ...p }; S.hasProfile = true; touch(); }
export async function saveSettings(patch, paint = true) { Object.assign(S.settings, patch); await persist(() => db.put('settings', S.settings)); touch(paint); }
export const hours = () => hoursMemo ||= analyzeHours(S.entries, S.profile);
export function pay(month) { if (!cache.has(month)) cache.set(month, computeMonth({ month, profile: S.profile, entries: S.entries, adjustments: S.adjustments, hours: hours() })); return cache.get(month); }

/* ---------- Formatos ---------- */
export const money = (n, short) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'ILS', currencyDisplay: 'narrowSymbol', minimumFractionDigits: short ? 0 : 2, maximumFractionDigits: short ? 0 : 2, useGrouping: 'always' }).format(Object.is(n, -0) ? 0 : n || 0);
export const num = (n, d = 2) => new Intl.NumberFormat(locale(), { maximumFractionDigits: d, useGrouping: 'always' }).format(n || 0);
export const hrs = min => num(min / 60, 2) + ' ' + t('hoursU');
const D = d => new Date(d + 'T12:00:00Z');
export const fdate = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', ...o }).format(D(d));
export const fday = d => fdate(d, { weekday: 'short', day: 'numeric', month: 'short' });
export const fmonth = (m, o = { month: 'long', year: 'numeric' }) => { const s = fdate(m + '-01', o); return getLang() === 'he' ? s : s[0].toUpperCase() + s.slice(1); };
export const lower = m => { const s = fmonth(m, { month: 'long' }); return getLang() === 'es' ? s.toLowerCase() : s; };
export const wname = (i, w = 'short') => new Intl.DateTimeFormat(locale(), { weekday: w, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + i)));

// Estado central de MAX SPEED TEST.
import * as db from './storage.js';
import { PUBLIC_SERVERS } from './speedtest.js';
import { ipInfo, ipv4, ipv6 } from './diagnostics.js';
import { getLang, locale, t } from './translations.js';
import { toast } from './ui.js';
const DEF = { id: 'main', units: 'mbps', duration: 10, streams: 4, serverId: 'cloudflare', every: 15, sampleKB: 512, monUp: false, keep: 0, servers: [], turn: null, doh: [], repKey: '' };
export const S = { set: { ...DEF }, pref: { id: 'main', ip: null, range: 'week' }, results: [], sessions: [], dbOk: true, net: null, win: null, rtc: null, dns: null, page: { bytes: 0 } };
let repaint = () => { }; export const onRepaint = f => { repaint = f; };
export async function load() { try { const [a, b, c, d] = await Promise.all(['settings', 'preferences', 'results', 'sessions'].map(db.all)); S.set = { ...DEF, ...a.find(x => x.id === 'main') }; S.pref = { ...S.pref, ...b.find(x => x.id === 'main') }; S.results = c.sort((x, y) => x.at < y.at ? 1 : -1); S.sessions = d.sort((x, y) => x.at < y.at ? 1 : -1); await prune(); } catch (e) { console.error(e); S.dbOk = false; } }
async function prune() { if (S.set.keep > 0) { const lim = new Date(Date.now() - S.set.keep * 864e5).toISOString(), old = S.results.filter(r => r.at < lim).map(r => r.id); if (old.length) { await db.del('results', old); S.results = S.results.filter(r => r.at >= lim); } } }
const safe = async f => { if (!S.dbOk) return; try { await f(); } catch (e) { toast(t('errSave', { e: e.message }), 'bad'); } };
export async function setCfg(p, paint) { Object.assign(S.set, p); await safe(() => db.put('settings', S.set)); if ('keep' in p) await prune(); if (paint) repaint(); }
export async function setPref(p, paint) { Object.assign(S.pref, p); await safe(() => db.put('preferences', S.pref)); if (paint) repaint(); }
export async function addResult(r) { if (S.set.keep < 0) return; S.results.unshift(r); await safe(() => db.put('results', r)); }
export async function delResult(id) { S.results = S.results.filter(r => r.id !== id); await safe(() => db.del('results', id)); }
export async function addSession(s) { S.sessions.unshift(s); await safe(() => db.put('sessions', s)); while (S.sessions.length > 20) await delSession(S.sessions.at(-1).id); }
export async function delSession(id) { S.sessions = S.sessions.filter(r => r.id !== id); await safe(() => db.del('sessions', id)); }
export const servers = () => [...PUBLIC_SERVERS, ...S.set.servers];
export const server = () => servers().find(s => s.id === S.set.serverId) || PUBLIC_SERVERS[0];
export const srvName = s => s.type === 'cloudflare' ? s.name : s.where ? `${s.name}, ${s.where}` : s.name;
export const srvWhere = s => s.type === 'cloudflare' ? t('srvAny') : s.where || '–';
let netp; /** Consulta de IP: nunca antes del consentimiento. */
export function loadNet(force) { if (S.pref.ip !== true) return Promise.resolve(null); if (netp && !force) return netp; return netp = (async () => { const [i, a, b] = await Promise.all([ipInfo().catch(() => null), ipv4(), ipv6()]); S.net = i || a || b ? { ...(i || { ip: a || b }), v4: a || (i?.v === 'IPv4' ? i.ip : null), v6: b || (i?.v === 'IPv6' ? i.ip : null), ok: !!i } : { fail: true }; return S.net; })(); }
export const resetNet = () => { netp = null; S.net = null; };

/* ---------- Formatos ---------- */
export const num = (n, d = 1) => new Intl.NumberFormat(locale(), { maximumFractionDigits: d }).format(n);
export const unit = () => S.set.units === 'MBs' ? 'MB/s' : 'Mbps';
export const conv = m => S.set.units === 'MBs' ? m / 8 : m;
export const sp = m => { if (m == null) return '–'; const v = conv(m); return num(v, v >= 100 ? 0 : v >= 10 ? 1 : 2); };
export const speed = m => m == null ? '–' : `${sp(m)} ${unit()}`;
export const ms = v => v == null ? '–' : `${num(v, v < 10 ? 1 : 0)} ms`;
export const pct = v => v == null ? '–' : `${num(v, v < 1 && v > 0 ? 2 : 1)}%`;
export const data = b => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1000 && i < 3) { b /= 1000; i++; } return `${num(b, i > 1 && b < 100 ? 1 : 0)} ${u[i]}`; };
export const when = (iso, o = { dateStyle: 'medium', timeStyle: 'short' }) => new Intl.DateTimeFormat(locale(), o).format(new Date(iso));
export const dur = s => s < 60 ? t('seconds', { n: num(s, 0) }) : s < 5400 ? t('minutes', { n: num(s / 60, 0) }) : `${num(s / 3600, 1)} h`;
export const country = cc => { try { return new Intl.DisplayNames([getLang()], { type: 'region' }).of(cc); } catch { return cc; } };

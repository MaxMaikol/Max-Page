// Arranque y pantalla principal de medición.
import { $, $$, esc, icon, chart, alive, C, shell, toast, uid, busy } from './ui.js';
import { t, setLang, applyLang, isRTL } from './translations.js';
import { S, load, onRepaint, setCfg, setPref, addResult, loadNet, server, servers, srvName, speed, sp, unit, ms, pct, data, num, conv, country, when } from './state.js';
import { start, turnLoss, StopError } from './speedtest.js';
import { gaugeSVG, setGauge } from './gauge.js';
import { gameScore, grade, gradeTag, bloat } from './scoring.js';
import { connInfo } from './diagnostics.js';
import { snapshot } from './storage.js';
import serversView from './view-servers.js';
import wifiView from './view-wifi.js';
import monitorView from './view-monitor.js';
import dnsView from './view-dns.js';
import diagView from './view-diag.js';
import ipView from './view-ip.js';
import useView from './view-use.js';
import histView from './view-history.js';
import settingsView from './view-settings.js';

export let ui; let run = null, live = null, liveCh = null, lastErr = '';
export const errText = e => !navigator.onLine ? t('eOffline') : /429|403/.test(e.message) ? t('eLimit') : /unreach|network|fetch|load failed/i.test(e.message) ? t('eUnreach') : t('eFail', { e: e.message });
/** Ejecuta una prueba y actualiza la pantalla con cada medición real. */
export async function runNow(extra = {}) {
  if (run) return null; if (!navigator.onLine) { toast(t('eOffline'), 'bad'); return null; }
  live = { phase: 'ping', down: [], up: [], pings: [], partial: {}, now: 0, prog: { ping: 0, down: 0, up: 0 }, mode: extra.mode || '' }; lastErr = '';
  const cfg = { server: server(), duration: extra.duration || S.set.duration, streams: S.set.streams, pings: extra.pings || 20 }; run = start(cfg, onEvent); draw();
  try {
    const r = await run.done; if (S.set.turn && !extra.noTurn) try { const x = await turnLoss(S.set.turn, new AbortController().signal); Object.assign(r, { loss: x.pct, lossSrc: 'turn', lossN: [x.lost, x.sent] }); } catch { toast(t('turnFail'), 'warn'); }
    r.id = uid(); r.at = r.startedAt; r.mode = live.mode; S.page.bytes += r.bytes; S.last = r; live = null; await addResult(r); if (r.down?.limited || r.up?.limited) toast(t('limited'), 'warn', 9000); toast(t('phDone'), 'ok'); return r;
  } catch (e) { const stop = e.name === 'StopError'; live = null; lastErr = stop ? '' : errText(e); toast(stop ? t('stopped') : lastErr, stop ? '' : 'bad', 6500); return null; } finally { run = null; draw(); }
}
export const stopNow = () => run?.stop(); export const isRunning = () => !!run;
function onEvent(m) {
  if (!live) return; const L = live;
  if (m.type === 'phase') { L.phase = m.phase; if (m.phase !== 'ping') L.prog.ping = 1; if (m.phase === 'up' || m.phase === 'end') L.prog.down = 1; if (m.phase === 'end') L.prog.up = 1; L.now = 0; }
  if (m.type === 'ping') { L.pings.push(m.ms); L.prog.ping = m.i / m.n; L.lastPing = m.ms; } if (m.type === 'loaded') L.lastLoaded = m.ms;
  if (m.type === 'speed') { L.now = m.mbps; L.warm = m.warm; L.bytes = m.bytes; L.prog[m.kind] = Math.min(1, m.elapsed / m.total); L[m.kind].push([Math.round(m.elapsed) / 1000, m.mbps]); L.peak = Math.max(m.warm ? 0 : L.peak || 0, m.mbps); }
  if (m.type === 'partial') L.partial = m.result; tick();
}
const PH = { ping: 'phPing', down: 'phDown', up: 'phUp', end: 'phEnd' };
/** Actualización ligera durante la prueba: solo cambia textos, aguja y gráfica. */
function tick() {
  const el = $('#lab'); if (!el || !live) return; const L = live, P = L.partial;
  if (L.phase === 'ping') setGauge(el, 0, L.lastPing ? num(L.lastPing, L.lastPing < 10 ? 1 : 0) : '…', 'ms'); else setGauge(el, L.now, sp(L.now), unit());
  $('.phase', el).innerHTML = `${esc(t(PH[L.phase]))}<small>${L.warm && /down|up/.test(L.phase) ? esc(t('warm')) : L.bytes && /down|up/.test(L.phase) ? esc(t('mData') + ': ' + data(L.bytes)) : '&nbsp;'}</small>`;
  $$('.steps i', el).forEach((s, i) => s.style.setProperty('--w', L.prog[['ping', 'down', 'up'][i]]));
  const put = (k, v, on) => { const x = $(`[data-k="${k}"]`, el); if (x) { $('strong', x).innerHTML = v; x.classList.toggle('live', !!on); } }, big = v => v == null ? '–' : `<bdi>${sp(v)}</bdi> <small>${unit()}</small>`, m1 = v => v == null ? '–' : `<bdi>${num(v, v < 10 ? 1 : 0)}</bdi> <small>ms</small>`;
  put('down', big(P.down?.avg ?? (L.phase === 'down' ? L.now : null)), L.phase === 'down'); put('up', big(P.up?.avg ?? (L.phase === 'up' ? L.now : null)), L.phase === 'up'); put('ping', m1(P.ping ?? L.lastPing), L.phase === 'ping'); put('jitter', m1(P.jitter), false); put('loaded', m1(L.lastLoaded), /down|up/.test(L.phase));
  if (alive(liveCh)) { liveCh.data.datasets[0].data = L.down.map(p => ({ x: p[0], y: conv(p[1]) })); liveCh.data.datasets[1].data = L.up.map(p => ({ x: p[0], y: conv(p[1]) })); liveCh.update('none'); }
}
const draw = () => { if (['prueba', 'uso'].includes(ui?.current())) ui.paint(true); };
export const last = () => S.last || S.results[0];
export function consentBox() { return S.pref.ip === null ? `<section class="panel hot"><h2>${esc(t('consentT'))}</h2><p class="muted">${esc(t('consentB'))}</p><div class="row" style="margin-top:14px"><button class="btn pri" data-ipyes>${esc(t('consentY'))}</button><button class="btn" data-ipno>${esc(t('consentN'))}</button></div></section>` : ''; }
export function bindConsent(el) { el.addEventListener('click', async e => { const b = e.target.closest('[data-ipyes],[data-ipno]'); if (!b) return; await setPref({ ip: 'ipyes' in b.dataset }); ui.paint(true); if (S.pref.ip) { await loadNet(true); ui.paint(true); } }); }
export const localIP = () => S.win?.ip?.ip || S.rtc?.list?.find(x => x.typ === 'host' && !x.mdns && x.priv)?.addr || null;
const lossNote = r => r.loss == null ? t('lossNa') : t(r.lossSrc === 'turn' ? 'lossTurn' : 'lossTcp', { l: num(r.lossN[0], 0), s: num(r.lossN[1], 0) });

const testView = {
  icon: 'bolt', label: 'navTest', leave() { liveCh = null; },
  async render(el) {
    const r = live ? null : last(), g = r ? gameScore(r).score : null, n = S.net, ci = connInfo(), wait = S.pref.ip === true && !n;
    const T = (k, l, v, u, em = '', c = '') => `<div class="stat ${c}" data-k="${k}"><span>${esc(t(l))}</span><strong>${v === '–' ? '–' : `<bdi>${v}</bdi> <small>${u}</small>`}</strong>${em ? `<em>${esc(em)}</em>` : ''}</div>`, m1 = v => v == null ? '–' : num(v, v < 10 ? 1 : 0), sub = x => x ? `${t('mMax')} ${sp(x.max)} · ${t('mSust')} ${sp(x.sustained)}` : '';
    const ipv = v => S.pref.ip !== true ? t('consentOff') : wait ? '…' : v || t('notAvail');
    el.innerHTML = `<h1 class="sr">${esc(t('testTitle'))}</h1>${!S.dbOk ? `<div class="note bad">${esc(t('errDb'))}</div><br>` : ''}${location.protocol === 'file:' ? `<div class="note">${esc(t('fileMode'))}</div><br>` : ''}
    <div class="lab ${run ? 'running' : ''}" id="lab"><section class="panel hot core">${gaugeSVG(esc(t('gaugeL', { v: r?.down ? speed(r.down.avg) : '0' })), S.set.units === 'MBs' ? 8 : 1)}<div class="phase" role="status">${esc(r ? t('phDone') : t('ready'))}<small>${esc(r ? when(r.at) : t('dataWarn'))}</small></div><div class="steps" aria-hidden="true"><i></i><i></i><i></i></div>
      ${run ? `<button class="btn pri go" data-stop>${icon('stop')}${esc(t('stop'))}</button>` : `<button class="btn pri go" data-start>${icon('play')}${esc(t('start'))}</button>`}<label class="f" style="width:min(290px,100%)"><span class="sr">${esc(t('server'))}</span><select data-srv ${run ? 'disabled' : ''}>${servers().map(s => `<option value="${esc(s.id)}" ${s.id === server().id ? 'selected' : ''}>${esc(srvName(s))}</option>`).join('')}</select></label></section>
    <div class="stack"><section class="panel"><div class="grid tiles">${T('down', 'mDown', r?.down ? sp(r.down.avg) : '–', unit(), sub(r?.down))}${T('up', 'mUp', r?.up ? sp(r.up.avg) : '–', unit(), sub(r?.up), 'pk')}${T('ping', 'mPing', m1(r?.ping), 'ms', r ? `${t('mMin')} ${ms(r.pingMin)}` : '', 'cy')}${T('jitter', 'mJitter', m1(r?.jitter), 'ms', '', 'cy')}${T('loss', 'mLoss', r?.loss == null ? '–' : num(r.loss, 2), '%', r ? lossNote(r) : '', 'am')}${T('loaded', 'mLoaded', m1(r?.loaded), 'ms', r?.loaded ? `+${ms(bloat(r))} · ${t('mBloat')}` : '', 'am')}</div></section>
      <section class="panel"><div class="ph"><h2>${esc(t('connTitle'))}</h2><span class="tag ${navigator.onLine ? 'ok' : 'bad'}">${esc(t(navigator.onLine ? 'online' : 'offline'))}</span></div><dl class="kv"><dt>${esc(t('cPub'))}</dt><dd><bdi>${esc(ipv(n?.ip))}</bdi></dd><dt>${esc(t('cIsp'))}</dt><dd>${esc(ipv(n?.isp))}</dd><dt>IPv4 / IPv6</dt><dd>${esc(S.pref.ip !== true ? t('consentOff') : wait ? '…' : `${n?.v4 ? t('yes') : t('no')} / ${n?.v6 ? t('yes') : t('no')}`)}</dd><dt>${esc(t('cLocal'))}</dt><dd><bdi>${esc(localIP() || t('hiddenBrowser'))}</bdi></dd><dt>${esc(t('cAdapter'))}</dt><dd>${S.win?.wifi?.adapter || S.win?.ip?.adapter ? esc(S.win.wifi?.adapter || S.win.ip.adapter) : `<a href="#/wifi">${esc(t('needCmd'))}</a>`}</dd>${ci?.type ? `<dt>${esc(t('wType'))}</dt><dd>${esc(ci.type)}</dd>` : ''}${r?.proto ? `<dt>${esc(t('cProto'))}</dt><dd>${esc(r.proto)}</dd>` : ''}</dl></section></div></div>
    ${lastErr ? `<div class="note bad" style="margin-top:16px">${esc(lastErr)}</div>` : ''}<div style="margin-top:16px">${consentBox()}</div>
    <div class="grid ${r ? 'wide' : ''}" style="margin-top:16px"><section class="panel"><h2>${esc(t('liveChart'))}</h2><div class="chart"><canvas id="cLive" role="img" aria-label="${esc(t('liveChart'))}"></canvas></div>${r || live ? '' : `<p class="small muted" style="margin-top:10px">${esc(t('liveEmpty'))}</p>`}</section>
    ${r ? `<section class="panel"><dl class="kv"><dt>${esc(t('server'))}</dt><dd>${esc(srvName(r.server))}</dd><dt>${esc(t('mStab'))}</dt><dd><bdi>${pct(r.stability)}</bdi></dd><dt>${esc(t('mFailed'))}</dt><dd><bdi>${pct(r.failed)}</bdi></dd><dt>${esc(t('mData'))}</dt><dd><bdi>${data(r.bytes)}</bdi></dd><dt>${esc(t('mDur'))}</dt><dd>${esc(t('seconds', { n: num(r.duration, 0) }))}</dd><dt>${esc(t('gameScoreT'))}</dt><dd>${g == null ? '–' : `<span class="tag ${gradeTag(grade(g))}">${g} · ${esc(t(grade(g)))}</span>`}</dd></dl><a class="btn" style="margin-top:16px;width:100%" href="#/uso">${icon('game')}${esc(t('navUse'))}</a><details style="margin-top:14px"><summary>${esc(t('how'))}</summary><p class="small muted">${esc(t('howT'))}</p></details></section>` : ''}</div>`;
    bindConsent(el); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('start' in b.dataset) runNow(); if ('stop' in b.dataset) stopNow(); }); $('[data-srv]', el).onchange = e => setCfg({ serverId: e.target.value });
    if (S.pref.ip === true && !S.net) loadNet().then(() => { if (!run) draw(); });
  },
  async after(el) {
    const r = last(), sr = k => live ? live[k].map(p => ({ x: p[0], y: conv(p[1]) })) : (r?.[k]?.series || []).map(p => ({ x: p[0] / 1000, y: conv(p[1]) }));
    if (live) tick(); else if (r?.down) requestAnimationFrame(() => setGauge(el, r.down.avg, sp(r.down.avg), unit())); else setGauge(el, 0, '0', unit());
    liveCh = await chart('cLive', { type: 'line', fmt: (v, a) => a ? num(v, 0) : `${num(v, 1)} ${unit()}`, data: { datasets: [{ label: t('mDown'), data: sr('down'), borderColor: C.s1, backgroundColor: C.s1 + '2e', fill: true, pointRadius: 0 }, { label: t('mUp'), data: sr('up'), borderColor: C.s2, backgroundColor: C.s2 + '22', fill: true, pointRadius: 0 }] }, options: { animation: false, interaction: { mode: 'nearest', axis: 'x', intersect: false }, scales: { x: { type: 'linear', min: 0, suggestedMax: S.set.duration, ticks: { callback: v => v + ' s' } }, y: { title: { display: true, text: unit() } } }, plugins: { tooltip: { callbacks: { title: i => `${num(i[0].parsed.x, 1)} s` } } } } });
  }
};
applyLang();
(async () => {
  await load(); ui = shell({ title: 'MAX SPEED TEST', views: { prueba: testView, servidores: serversView, wifi: wifiView, monitor: monitorView, dns: dnsView, diagnostico: diagView, ip: ipView, uso: useView, historial: histView, ajustes: settingsView } });
  onRepaint(() => ui.paint(true)); $('#langs').onclick = e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); };
  for (const e of ['online', 'offline']) addEventListener(e, () => draw()); await ui.paint(); snapshot().catch(() => { });
})();

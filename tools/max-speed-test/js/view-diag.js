// Diagnóstico automático y sondas remotas.
import { $, esc, icon, busy, toast } from './ui.js';
import { t } from './translations.js';
import { S, server, loadNet, ms, num, pct, country, when } from './state.js';
import { probe, mean } from './speedtest.js';
import { reach, globalping, COUNTRIES } from './diagnostics.js';
import { query, cleanDomain } from './dns.js';
import { resolvers } from './view-dns.js';
import { copyText } from './view-wifi.js';
import { ui, last, consentBox, bindConsent } from './app.js';
const SITES = ['https://www.google.com/generate_204', 'https://www.cloudflare.com/cdn-cgi/trace', 'https://www.microsoft.com/favicon.ico', 'https://www.gov.il/favicon.ico'];
let D = null, R = null, form = { tool: 'ping', from: 'IL', target: 'google.com', port: 443 };
const TAG = { ok: ['ok', 'sOk'], warn: ['warn', 'sWarn'], bad: ['bad', 'sErr'], na: ['na', 'sNa'], run: ['na', 'running'] };
async function diagnose() {
  const K = ['kConn', 'kPing', 'kLoss', 'kDns', 'kV4', 'kV6', 'kTcp', 'kMtu', 'kGw', 'kAd']; D = { at: new Date().toISOString(), rows: K.map(k => ({ k, s: 'run', d: '' })) }; ui.paint(true); const set = (k, s, d) => { Object.assign(D.rows.find(r => r.k === k), { s, d }); const x = document.querySelector(`[data-row="${k}"]`); if (x) x.innerHTML = row({ k, s, d }); };
  const r = last(), w = S.win; set('kMtu', w?.mtu ? 'ok' : 'na', w?.mtu ? t('rPasted', { v: w.mtu }) : t('rMtu')); set('kGw', w?.ip?.gateway ? 'ok' : 'na', w?.ip?.gateway ? t('rPasted', { v: w.ip.gateway }) : t('rGw')); const ad = w?.wifi?.adapter || w?.ip?.adapter; set('kAd', ad ? 'ok' : 'na', ad ? t('rPasted', { v: ad }) : t('rGw'));
  set('kLoss', r?.loss == null ? 'na' : r.loss > 2 ? 'bad' : r.loss > .5 ? 'warn' : 'ok', r?.loss == null ? t('rLossNa') : `${t('rLoss', { p: pct(r.loss), s: num(r.lossN[1], 0) })} (${when(r.at)})`);
  await Promise.all([
    Promise.all(SITES.map(u => reach(u))).then(a => { const ok = a.filter(x => x.ok); set('kConn', !ok.length ? 'bad' : ok.length < a.length - 1 ? 'warn' : 'ok', t('rConn', { n: ok.length, m: a.length })); return Promise.all(SITES.slice(0, 3).map(u => reach(u + (u.includes('?') ? '&' : '?') + Math.random()))); }).then(a => { const ok = a.filter(x => x.ok); set('kTcp', !ok.length ? 'bad' : ok.length < a.length ? 'warn' : 'ok', t('rTcp', { n: ok.length, m: a.length, t: ms(mean(ok.map(x => x.ms))) })); }),
    probe(server()).then(p => set('kPing', !p.ok ? 'bad' : p.ms > 150 ? 'warn' : 'ok', p.ok ? `${ms(p.ms)} · ${server().name}` : t('eUnreach'))),
    (async () => { for (const x of resolvers()) try { const q = await query(x, 'gov.il'); return set('kDns', q.rcode ? 'warn' : q.ms > 400 ? 'warn' : 'ok', t('rDns', { n: x.name, t: ms(q.ms) })); } catch { /* siguiente */ } set('kDns', 'bad', t('dBlocked')); })(),
    (async () => { if (S.pref.ip !== true) { set('kV4', 'na', t('rConsent')); return set('kV6', 'na', t('rConsent')); } const n = await loadNet(true); set('kV4', n?.v4 ? 'ok' : 'warn', n?.v4 || t(n?.fail ? 'ipFail' : 'noV4')); set('kV6', n?.v6 ? 'ok' : 'na', n?.v6 || t('rV6no')); })()
  ]);
}
const row = r => `<strong>${esc(t(r.k))}</strong><span class="tag ${TAG[r.s][0]}">${esc(t(TAG[r.s][1]))}</span><span class="muted small"><bdi>${esc(r.d)}</bdi></span>`;
const TOOLS = { ping: 'tPing', tcp: 'tTcp', traceroute: 'tTrace', mtr: 'tMtr' };
function remoteHTML() {
  if (!R) return ''; const p = R.probe, x = R.result, head = `<p class="small muted" style="margin:14px 0 8px">${esc(t('remProbe', { c: `${p.city}, ${country(p.country)}`, n: p.network }))}</p>`;
  if (x.status === 'failed' && !x.hops?.length) return `${head}<p class="note bad">${esc(t('remFail', { e: '' }))}</p><pre class="out">${esc(x.rawOutput)}</pre>`;
  if (x.hops) return `${head}<div class="tblw"><table><thead><tr><th>${esc(t('hop'))}</th><th>${esc(t('host'))}</th><th class="r">${esc(t('monLat'))}</th>${R.tool === 'mtr' ? `<th class="r">${esc(t('mLoss'))}</th>` : ''}</tr></thead><tbody>${x.hops.map((h, i) => { const T = (h.timings || []).map(y => y.rtt).filter(y => y != null); return `<tr><td>${i + 1}</td><td class="mono small" dir="ltr">${esc(h.resolvedHostname || h.resolvedAddress || '*')}${h.resolvedAddress && h.resolvedHostname !== h.resolvedAddress ? `<br><span class="dim">${esc(h.resolvedAddress)}</span>` : ''}</td><td class="r"><bdi>${ms(h.stats?.avg || mean(T))}</bdi></td>${R.tool === 'mtr' ? `<td class="r"><bdi>${pct(h.stats?.loss)}</bdi></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`;
  const s = x.stats || {}; return `${head}${s.loss === 100 ? `<p class="note warn" style="margin-bottom:12px">${esc(t('remSilent'))}</p>` : ''}<div class="grid g4">${[['mAvg', ms(s.avg)], ['dMinC', ms(s.min)], ['mMax', ms(s.max)], ['mLoss', pct(s.loss)]].map(([l, v]) => `<div class="stat"><span>${esc(t(l))}</span><strong><bdi>${v}</bdi></strong></div>`).join('')}</div>`;
}
export default {
  icon: 'steth', label: 'navDiag',
  async render(el) {
    el.innerHTML = `<div class="head"><div><h1>${esc(t('diagTitle'))}</h1><p>${esc(t('diagIntro'))}</p></div><button class="btn pri" data-go>${icon('steth')}${esc(t('diagRun'))}</button></div>${consentBox()}
    ${D ? `<section class="panel hot" style="margin-top:16px"><div class="checks">${D.rows.map(r => `<div data-row="${r.k}">${row(r)}</div>`).join('')}</div><button class="btn sm" style="margin-top:16px" data-cp>${esc(t('diagCopy'))}</button></section>` : ''}
    <section class="panel" style="margin-top:16px"><h2>${esc(t('remTitle'))}</h2><p class="muted" style="max-width:80ch;margin-bottom:14px">${esc(t('remIntro'))} ${esc(t('remPriv'))}</p><form novalidate><div class="grid g4"><label class="f"><span>${esc(t('remTool'))}</span><select name="tool">${Object.entries(TOOLS).map(([k, l]) => `<option value="${k}" ${k === form.tool ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></label><label class="f"><span>${esc(t('remFrom'))}</span><select name="from">${COUNTRIES.map(c => `<option value="${c}" ${c === form.from ? 'selected' : ''}>${esc(country(c))}</option>`).join('')}</select></label><label class="f"><span>${esc(t('remTarget'))}</span><input name="target" dir="ltr" value="${esc(form.target)}" autocapitalize="off" spellcheck="false"></label>${form.tool === 'tcp' ? `<label class="f"><span>${esc(t('remPort'))}</span><input name="port" type="number" min="1" max="65535" value="${form.port}"></label>` : ''}</div><p class="err" role="alert" data-err></p><div class="row" style="margin-top:12px"><button class="btn pri">${icon('play')}${esc(t('remGo'))}</button>${S.net?.v4 ? `<button class="btn" type="button" data-mine>${esc(t('remMine'))}</button>` : ''}</div></form>${remoteHTML()}</section>`;
    bindConsent(el); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('go' in b.dataset) busy(b, async () => { await diagnose(); ui.paint(true); }); if ('cp' in b.dataset) copyText(`MAX SPEED TEST – ${when(D.at)}\n` + D.rows.map(r => `${t(r.k)}: ${t(TAG[r.s][1])} – ${r.d}`).join('\n')); if ('mine' in b.dataset) { $('[name=target]', el).value = form.target = S.net.v4; } });
    const f = $('form', el); f.oninput = e => { form[e.target.name] = e.target.value; }; f.onchange = e => { if (e.target.name === 'tool') { R = null; ui.paint(true); } };
    f.onsubmit = e => { e.preventDefault(); const tg = cleanDomain(form.target), er = $('[data-err]', el), port = +form.port; if (!tg || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(tg)) return er.textContent = t('remBad'); if (form.tool === 'tcp' && !(Number.isInteger(port) && port >= 1 && port <= 65535)) return er.textContent = t('remPortBad'); er.textContent = ''; busy(e.submitter, async () => { try { const [r] = await globalping(form.tool === 'tcp' ? 'ping' : form.tool, tg, { locations: [{ country: form.from }], options: form.tool === 'tcp' ? { protocol: 'TCP', port, packets: 5 } : form.tool === 'ping' ? { packets: 5 } : undefined }); R = { ...r, tool: form.tool }; ui.paint(true); } catch (x) { toast(x.message === '429' ? t('rem429') : t('remFail', { e: x.message }), 'bad', 6500); } }); };
  }
};

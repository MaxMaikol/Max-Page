// Juegos, streaming, videollamadas y descargas: valora la última prueba real.
import { $, esc, icon } from './ui.js';
import { t } from './translations.js';
import { S, speed, ms, pct, num, dur, when, srvName } from './state.js';
import { gameScore, grade, gradeTag, PROFILES, checkLevel, advice } from './scoring.js';
import { ring } from './gauge.js';
import { runNow, stopNow, isRunning, last } from './app.js';
const COL = { gA: '#4fe3a8', gB: '#4fe3a8', gC: '#a855f7', gD: '#ffc857', gE: '#ff6b8b' }, U = { down: speed, up: speed, ping: ms, jitter: ms, loaded: ms, loss: pct, stability: pct }, N = { down: 'mDown', up: 'mUp', ping: 'mPing', jitter: 'mJitter', loss: 'mLoss', loaded: 'mBloat', stability: 'mStab' }, TG = { ok: ['ok', 'stOk'], warn: ['warn', 'stWarn'], bad: ['bad', 'stBad'], na: ['na', 'notMeasured'] };
export default {
  icon: 'game', label: 'navUse',
  async render(el) {
    const r = last(), busyNow = isRunning(), g = r && gameScore(r), gr = g && grade(g.score), btn = `<button class="btn pri" data-game>${busyNow ? icon('stop') + esc(t('stop')) : icon('game') + esc(t('gameTest'))}</button>`;
    el.innerHTML = `<div class="head"><div><h1>${esc(t('useTitle'))}</h1><p>${esc(t('useIntro'))}</p></div>${btn}</div>${busyNow ? `<p class="note" role="status" style="margin-bottom:16px"><span class="spin">${esc(t('running'))}</span></p>` : `<p class="small dim" style="margin-bottom:16px">${esc(t('gameQuick'))}</p>`}
    ${!r ? `<section class="panel"><div class="empty">${icon('game')}<p>${esc(t('useNone'))}</p></div></section>` : `<section class="panel hot"><div class="row" style="gap:26px">${ring(g.score, String(g.score), esc(t(gr)), COL[gr])}<div class="grow" style="min-width:260px"><h2>${esc(t('gameScoreT'))} <span class="tag ${gradeTag(gr)}">${esc(t(gr))}</span></h2><p class="small muted" style="margin:6px 0 12px">${esc(t('useFrom', { d: when(r.at), s: srvName(r.server) }))}</p><dl class="kv">${g.parts.map(p => `<dt>${esc(t(N[p.k]))}</dt><dd><bdi>${p.value == null ? esc(t('notMeasured')) : U[p.k](p.value)}</bdi></dd>`).join('')}</dl></div></div>
    <details style="margin-top:18px"><summary>${esc(t('scoreHow'))}</summary><p class="muted small">${esc(t('scoreHowT'))}</p><div class="tblw"><table><thead><tr><th></th><th class="r">${esc(t('weight'))}</th><th class="r">${esc(t('ideal'))}</th><th class="r">${esc(t('worst'))}</th><th class="r">${esc(t('pts'))}</th></tr></thead><tbody>${g.parts.map(p => `<tr><td>${esc(t(N[p.k]))}</td><td class="r">${p.w}%</td><td class="r"><bdi>${U[p.k](p.best)}</bdi></td><td class="r"><bdi>${U[p.k](p.worst)}</bdi></td><td class="r">${p.pts == null ? '–' : num(p.pts, 0)}</td></tr>`).join('')}</tbody></table></div></details></section>
    <section class="panel" style="margin-top:16px"><h2>${esc(t('tips'))}</h2><div class="stack">${advice(r).map(a => `<p class="note ${a === 'aGood' ? 'ok' : 'warn'}">${esc(t(a))}</p>`).join('')}</div></section>
    <div class="grid g2" style="margin-top:16px">${Object.entries(PROFILES).map(([k, p]) => `<section class="panel"><h2>${esc(t(k))}</h2>${p.levels.map(([n, req]) => { const c = checkLevel(r, req); return `<div class="lvl"><div class="ph"><strong>${esc(t(n))}</strong><span class="tag ${TG[c.state][0]}">${esc(t(TG[c.state][1]))}</span></div><p class="small muted">${esc(t('reqs'))}: ${c.list.map(x => `${esc(t(N[x.k]))} ${x.k === 'down' || x.k === 'up' ? '≥' : '≤'} <bdi>${U[x.k](x.lim)}</bdi>${x.ok === false ? ` <span style="color:var(--bad)">(<bdi>${U[x.k](x.v)}</bdi>)</span>` : ''}`).join(' · ')}</p></div>`; }).join('')}${k === 'downloads' && r.down ? `<p class="note" style="margin-top:12px">${esc(t('dlTime', { g: 50, t: dur(50 * 8000 / (r.down.sustained || r.down.avg)) }))}</p>` : ''}</section>`).join('')}</div>`}`;
    $('[data-game]', el).onclick = () => busyNow ? stopNow() : runNow({ pings: 100, duration: 6, mode: 'gaming' });
  }
};

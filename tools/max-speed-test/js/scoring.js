// Puntuaciones. Criterios propios de esta herramienta, visibles para el usuario; no son un estándar oficial.
const lin = (v, best, worst) => v == null ? null : Math.max(0, Math.min(100, (worst - v) / (worst - best) * 100));
export const GAME = [['ping', 35, 15, 150], ['jitter', 20, 2, 40], ['loss', 20, 0, 3], ['loaded', 15, 0, 200], ['stability', 10, 95, 40]];
/** Nota 0–100: media ponderada. Lo que no se pudo medir se excluye y su peso se reparte. */
export function gameScore(r) {
  const v = { ping: r.ping, jitter: r.jitter, loss: r.loss ?? null, loaded: r.loaded == null ? null : Math.max(0, r.loaded - r.ping), stability: r.stability }, parts = GAME.map(([k, w, b, z]) => ({ k, w, value: v[k], best: b, worst: z, pts: lin(v[k], b, z) })), ok = parts.filter(p => p.pts != null), W = ok.reduce((s, p) => s + p.w, 0);
  return { parts, score: W ? Math.round(ok.reduce((s, p) => s + p.pts * p.w, 0) / W) : null };
}
export const grade = s => s == null ? null : s >= 90 ? 'gA' : s >= 75 ? 'gB' : s >= 60 ? 'gC' : s >= 40 ? 'gD' : 'gE';
export const gradeTag = g => ({ gA: 'ok', gB: 'ok', gC: '', gD: 'warn', gE: 'bad' }[g]);
export const bloat = r => r.loaded == null ? null : Math.max(0, r.loaded - r.ping);
// [métrica, límite recomendado, unidad, sentido]
export const PROFILES = {
  gaming: { icon: 'game', levels: [['pGameCasual', [['down', 10], ['up', 2], ['ping', 80], ['jitter', 20], ['loss', 2]]], ['pGameComp', [['down', 25], ['up', 5], ['ping', 35], ['jitter', 8], ['loss', .5]]], ['pGameCloud', [['down', 35], ['up', 5], ['ping', 40], ['jitter', 10], ['loss', .5]]]] },
  streaming: { icon: 'play', levels: [['pHD', [['down', 5]]], ['p4K', [['down', 25]]], ['pLive', [['up', 8], ['jitter', 30], ['loss', 1]]]] },
  calls: { icon: 'user', levels: [['pCall1', [['down', 3], ['up', 3], ['ping', 150], ['jitter', 40], ['loss', 2]]], ['pCallG', [['down', 5], ['up', 4], ['ping', 120], ['jitter', 30], ['loss', 1]]]] },
  downloads: { icon: 'down', levels: [['pDl', [['down', 50]]], ['pDlBig', [['down', 200]]], ['pCloud', [['up', 20]]]] }
};
const HIGH = new Set(['down', 'up']);
export const metric = (r, k) => k === 'down' ? r.down?.avg : k === 'up' ? r.up?.avg : r[k];
export function checkLevel(r, reqs) { const l = reqs.map(([k, lim]) => { const v = metric(r, k); return { k, lim, v, ok: v == null ? null : HIGH.has(k) ? v >= lim : v <= lim, near: v != null && (HIGH.has(k) ? v >= lim * .75 : v <= lim * 1.35) }; }), known = l.filter(x => x.ok != null); return { list: l, state: !known.length ? 'na' : known.every(x => x.ok) ? 'ok' : known.every(x => x.ok || x.near) ? 'warn' : 'bad' }; }
export function advice(r) {
  const a = [], b = bloat(r); if (b > 100) a.push('aBloat'); if (r.jitter > 20) a.push('aJitter'); if (r.loss > 1) a.push('aLoss'); if (r.ping > 100) a.push('aPing'); if (r.up && r.up.avg < 5) a.push('aUp'); if (r.down && r.down.avg < 25) a.push('aDown'); if (r.stability < 70) a.push('aStable'); return a.length ? a : ['aGood'];
}

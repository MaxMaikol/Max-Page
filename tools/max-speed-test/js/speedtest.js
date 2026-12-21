// Motor de medición. No conoce la interfaz: emite eventos con datos medidos. Se ejecuta en un Web Worker.
export const PUBLIC_SERVERS = [
  { id: 'cloudflare', type: 'cloudflare', name: 'Cloudflare', where: 'Anycast', base: 'https://speed.cloudflare.com/' },
  // Lista pública de librespeed.org (comprobada el 21-12-2026: HTTPS, CORS, descarga y subida). Son servidores de terceros.
  ['bel', 'SOX', 'Belgrade, RS', 'https://speedtest1.sox.rs/librespeed/', 'backend/'], ['gre', 'Cosmote', 'Argalasti, GR', 'https://argalasti.skoultsos.eu/', 'backend/'], ['rom', 'GARR', 'Roma, IT', 'https://st-be-rm2.infra.garr.it/', ''], ['fra', 'Clouvider', 'Frankfurt, DE', 'https://fra.speedtest.clouvider.net/backend/', ''], ['prg', 'CESNET', 'Praha, CZ', 'https://speedtest.cesnet.cz/', 'backend/'], ['ams', 'Clouvider', 'Amsterdam, NL', 'https://ams.speedtest.clouvider.net/backend/', ''], ['lon', 'Clouvider', 'London, UK', 'https://lon.speedtest.clouvider.net/backend/', ''], ['nyc', 'Clouvider', 'New York, US', 'https://nyc.speedtest.clouvider.net/backend/', ''], ['lax', 'Clouvider', 'Los Angeles, US', 'https://la.speedtest.clouvider.net/backend/', '']
].map(s => Array.isArray(s) ? { id: 'ls-' + s[0], type: 'librespeed', name: s[1], where: s[2], base: s[3], sub: s[4] } : s);

/** Direcciones de cada tipo de servidor compatible. */
export function endpoints(s) {
  const b = s.base.replace(/\/?$/, '/'), r = () => 'r=' + Math.random().toString(36).slice(2);
  if (s.type === 'cloudflare') return { down: n => `${b}__down?bytes=${n}&${r()}`, up: () => `${b}__up?${r()}`, ping: () => `${b}__down?bytes=0&${r()}`, max: 25e6 };
  if (s.type === 'openspeedtest') return { down: () => `${b}downloading?${r()}`, up: () => `${b}upload?${r()}`, ping: () => `${b}upload?${r()}`, pingMethod: 'HEAD', max: 30e6 };
  const p = b + (s.sub || ''); return { down: n => `${p}garbage.php?cors=true&ckSize=${Math.max(1, Math.round(n / 1048576))}&${r()}`, up: () => `${p}empty.php?cors=true&${r()}`, ping: () => `${p}empty.php?cors=true&${r()}`, max: 25 * 1048576 };
}
export const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export const quantile = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); };
/** Jitter: media de la diferencia entre pings consecutivos (misma idea que RFC 3550). */
export const jitterOf = a => a.length < 2 ? null : mean(a.slice(1).map((v, i) => Math.abs(v - a[i])));
const sleep = (ms, sig) => new Promise((ok, no) => { if (sig?.aborted) return no(sig.reason); const id = setTimeout(done, ms); function done() { sig?.removeEventListener('abort', ab); ok(); } function ab() { clearTimeout(id); no(sig.reason); } sig?.addEventListener('abort', ab, { once: true }); });
const isStop = e => e?.name === 'AbortError' || e?.name === 'StopError';
export class StopError extends Error { constructor() { super('stop'); this.name = 'StopError'; } }

/** Contadores que Cloudflare publica de NUESTRA conexión TCP/QUIC: paquetes enviados y perdidos. Es pérdida real medida, no una estimación. */
const loss = { map: new Map(), read(h) { const m = /cfL4;desc="\?([^"]+)"/.exec(h || ''); if (!m) return; const q = new URLSearchParams(m[1]), sent = +q.get('sent'), lost = +q.get('lost'), id = q.get('cid'); if (id && sent >= 0) this.map.set(id, { sent, lost: lost || 0, rtt: +q.get('min_rtt') / 1000 }); }, get() { let s = 0, l = 0; this.map.forEach(x => { s += x.sent; l += x.lost; }); return s >= 50 ? { pct: l / s * 100, sent: s, lost: l } : null; } };

/** Un ping HTTP. Usa la hora del propio navegador (Resource Timing) y resta el tiempo de proceso declarado por el servidor. */
export async function httpPing(ep, sig, timeout = 4000) {
  const url = ep.ping(), ctl = new AbortController(), on = () => ctl.abort(sig.reason), id = setTimeout(() => ctl.abort(new DOMException('timeout', 'TimeoutError')), timeout); sig?.addEventListener('abort', on, { once: true });
  const t0 = performance.now();
  try {
    const r = await fetch(url, { method: ep.pingMethod || 'GET', cache: 'no-store', signal: ctl.signal, credentials: 'omit' }), wall = performance.now() - t0; if (!r.ok) throw new Error('HTTP ' + r.status); await r.arrayBuffer();
    const st = r.headers.get('server-timing') || ''; loss.read(st); const srv = [...st.matchAll(/cf(?:ReqDur|RequestDuration|SpeedEdge|SpeedWorker);dur=([\d.]+)/gi)].reduce((s, m) => Math.max(s, +m[1]), 0);
    let ms = wall; const e = performance.getEntriesByName(url).at(-1); if (e && e.responseStart > 0 && e.requestStart > 0) ms = e.responseStart - e.requestStart; performance.clearResourceTimings();
    return { ms: Math.max(.1, ms - (srv < ms ? srv : 0)), proto: e?.nextHopProtocol || '' };
  } finally { clearTimeout(id); sig?.removeEventListener('abort', on); }
}
async function latency(ep, n, sig, emit, phase = 'ping') {
  const out = []; let fail = 0, proto = '';
  try { proto = (await httpPing(ep, sig, 8000)).proto; } catch (e) { if (sig.aborted) throw e; } // la primera abre la conexión y no cuenta
  for (let i = 0; i < n; i++) { try { const p = await httpPing(ep, sig); out.push(p.ms); proto = p.proto || proto; emit({ type: 'ping', phase, ms: p.ms, i: i + 1, n }); } catch (e) { if (sig.aborted) throw e; if (e.message === 'HTTP 429') throw e; fail++; if (fail > 4 && !out.length) throw new Error('unreachable'); } await sleep(60, sig); }
  return { samples: out, fail, proto };
}
/** Mide latencia mientras la línea está ocupada. */
function loaded(ep, sig, emit, phase) { const a = []; let run = true, fail = 0; const p = (async () => { await sleep(700, sig).catch(() => { }); while (run && !sig.aborted) { try { const x = await httpPing(ep, sig, 5000); if (run) { a.push(x.ms); emit({ type: 'loaded', phase, ms: x.ms }); } } catch { if (run) fail++; } await sleep(300, sig).catch(() => { }); } })(); return { a, get fail() { return fail; }, stop: async () => { run = false; await Promise.race([p, sleep(200).catch(() => { })]); } }; }

/** Medidor común: suma bytes de todas las conexiones y publica la velocidad cada 200 ms. */
async function meter(kind, secs, streams, sig, emit, worker) {
  const ctl = new AbortController(), stop = () => ctl.abort(new StopError()); sig.addEventListener('abort', stop, { once: true });
  let bytes = 0, err = null; const add = n => { bytes += n; }, t0 = performance.now(), warm = Math.min(2000, secs * 200), S = [], hist = [[t0, 0]];
  const jobs = Array.from({ length: streams }, async (_, i) => { await sleep(i * 120, ctl.signal).catch(() => { }); while (!ctl.signal.aborted) { try { await worker(add, ctl.signal, i, performance.now() - t0, () => bytes); } catch (e) { if (ctl.signal.aborted || isStop(e)) return; err = e; if (/429|403/.test(e.message)) return; await sleep(400, ctl.signal).catch(() => { }); } } });
  try {
    while (performance.now() - t0 < secs * 1000) {
      await sleep(200, sig); const now = performance.now(); hist.push([now, bytes]); while (hist.length > 2 && now - hist[1][0] >= 800) hist.shift(); // ventana móvil de 0,8 s
      const mbps = (bytes - hist[0][1]) * 8 / (now - hist[0][0]) / 1000, el = now - t0; if (el > warm) S.push({ t: el, mbps, bytes, at: now }); emit({ type: 'speed', kind, mbps, bytes, elapsed: el, total: secs * 1000, warm: el <= warm });
      if (err && !bytes && el > 6000) throw err; if (err && /429|403/.test(err.message) && bytes === hist[0][1] && el > 3000) break;
    }
  } finally { ctl.abort(new StopError()); sig.removeEventListener('abort', stop); }
  await Promise.race([Promise.allSettled(jobs), sleep(500).catch(() => { })]);
  if (!S.length || !bytes) throw err || new Error('nodata');
  const a = S[0], z = S.at(-1), avg = z.at > a.at ? (z.bytes - a.bytes) * 8 / (z.at - a.at) / 1000 : z.mbps, v = S.map(x => x.mbps), m = mean(v), sd = Math.sqrt(mean(v.map(x => (x - m) ** 2)));
  return { avg, max: quantile(v, .98), sustained: median(v.slice(Math.floor(v.length / 2))), stability: m ? Math.max(0, Math.min(100, 100 - sd / m * 100)) : 0, bytes, secs: (z.t) / 1000, limited: !!err && /429|403/.test(err.message), series: S.map(x => [Math.round(x.t), Math.round(x.mbps * 100) / 100]) };
}
const download = (ep, secs, n, sig, emit) => meter('down', secs, n, sig, emit, async (add, s, i, el, total) => {
  const rate = el > 400 ? total() / el * 1000 / n : 0, size = Math.round(Math.min(ep.max, Math.max(1048576, rate * 3))); // trozos de unos 3 s según la velocidad vista
  const r = await fetch(ep.down(size), { cache: 'no-store', signal: s, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); loss.read(r.headers.get('server-timing'));
  const rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) return; add(value.length); }
});
let blob; const payload = n => { if (!blob) { const u = new Uint8Array(1048576); for (let i = 0; i < u.length; i += 65536) crypto.getRandomValues(u.subarray(i, i + 65536)); blob = u; } const a = []; for (let i = 0; i < n; i += blob.length) a.push(blob.subarray(0, Math.min(blob.length, n - i))); return new Blob(a); };
const upload = (ep, secs, n, sig, emit) => meter('up', secs, n, sig, emit, (add, s, i, el, total) => new Promise((ok, no) => {
  const rate = el > 400 ? total() / el * 1000 / n : 0, size = Math.round(Math.min(ep.max, Math.max(262144, rate * 2))), x = new XMLHttpRequest(); let last = 0;
  x.open('POST', ep.up()); x.upload.onprogress = e => { add(e.loaded - last); last = e.loaded; }; x.onload = () => { if (x.status < 400) { add(Math.max(0, size - last)); ok(); } else { add(-last); no(new Error('HTTP ' + x.status)); } }; x.onerror = () => no(new Error('network')); x.onabort = () => no(new StopError());
  if (s.aborted) return x.abort(); s.addEventListener('abort', () => x.abort(), { once: true }); x.send(payload(size));
}));

/** Ejecuta la prueba completa. cfg: {server, duration, streams, modes:{down,up}, pings, turn} */
export async function runTest(cfg, emit, sig) {
  const ep = endpoints(cfg.server); loss.map.clear(); const out = { server: { id: cfg.server.id, name: cfg.server.name, where: cfg.server.where, type: cfg.server.type }, startedAt: new Date().toISOString() }, T0 = performance.now();
  emit({ type: 'phase', phase: 'ping' }); const l = await latency(ep, cfg.pings || 20, sig, emit); if (!l.samples.length) throw new Error('unreachable');
  out.ping = median(l.samples); out.pingMin = Math.min(...l.samples); out.jitter = jitterOf(l.samples); out.pingSeries = l.samples.map(x => Math.round(x * 10) / 10); out.proto = l.proto; let tries = l.samples.length + l.fail, fails = l.fail; emit({ type: 'partial', result: { ...out } });
  if (cfg.modes?.down !== false) { emit({ type: 'phase', phase: 'down' }); const q = loaded(ep, sig, emit, 'down'); try { out.down = await download(ep, cfg.duration, cfg.streams || 4, sig, emit); } finally { await q.stop(); } out.loadedDown = median(q.a); tries += q.a.length + q.fail; fails += q.fail; emit({ type: 'partial', result: { ...out } }); await sleep(500, sig); }
  if (cfg.modes?.up !== false) { emit({ type: 'phase', phase: 'up' }); const q = loaded(ep, sig, emit, 'up'); try { out.up = await upload(ep, cfg.duration, cfg.streams || 4, sig, emit); } finally { await q.stop(); } out.loadedUp = median(q.a); tries += q.a.length + q.fail; fails += q.fail; emit({ type: 'partial', result: { ...out } }); }
  emit({ type: 'phase', phase: 'end' }); for (let i = 0; i < 4; i++) try { await httpPing(ep, sig); } catch (e) { if (sig.aborted) throw e; }
  const ls = loss.get(); if (ls) { out.loss = ls.pct; out.lossSrc = 'tcp'; out.lossN = [ls.lost, ls.sent]; } out.failed = tries ? fails / tries * 100 : null;
  out.loaded = Math.max(out.loadedDown || 0, out.loadedUp || 0) || null; const st = [out.down?.stability, out.up?.stability].filter(x => x != null); out.stability = st.length ? mean(st) : Math.max(0, 100 - (out.jitter || 0) / (out.ping || 1) * 100);
  out.bytes = (out.down?.bytes || 0) + (out.up?.bytes || 0); out.duration = (performance.now() - T0) / 1000; return out;
}
/** Comprobación rápida de un servidor: disponibilidad y latencia. */
export async function probe(server, sig = new AbortController().signal) { try { const ep = endpoints(server), a = []; await httpPing(ep, sig, 6000); for (let i = 0; i < 4; i++) a.push((await httpPing(ep, sig, 4000)).ms); return { ok: true, ms: median(a) }; } catch (e) { return { ok: false, error: e.message }; } }
/** Muestra ligera para el monitor: pocos cientos de KB. */
export async function sample(server, kb, up, sig) {
  const ep = endpoints(server), o = { t: Date.now(), bytes: 0 }; try { o.ping = (await httpPing(ep, sig)).ms; } catch (e) { if (sig.aborted) throw e; o.error = e.message; return o; }
  const n = kb * 1024; try { const t = performance.now(), r = await fetch(ep.down(n), { cache: 'no-store', signal: sig, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); const rd = r.body.getReader(); let b = 0, t1 = 0, first = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; if (!t1) { t1 = performance.now(); first = value.length; } b += value.length; if (b >= n && ep.max && b > n * 1.5) { rd.cancel(); break; } } const e = performance.now() - t1; o.bytes += b; o.down = b > first && e > 1 ? (b - first) * 8 / e / 1000 : b * 8 / (performance.now() - t) / 1000; } catch (e) { if (sig.aborted) throw e; o.error = e.message; }
  if (up) try { const m = Math.min(n, 512 * 1024), t = performance.now(), r = await fetch(ep.up(), { method: 'POST', body: payload(m), signal: sig, credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); o.up = m * 8 / Math.max(1, performance.now() - t - (o.ping || 0)) / 1000; o.bytes += m; } catch (e) { if (sig.aborted) throw e; o.error = e.message; }
  return o;
}
/** Pérdida de paquetes UDP mediante un servidor TURN propio (opcional). Envía paquetes sin reenvío y cuenta los que vuelven. */
export async function turnLoss({ urls, username, credential }, sig, n = 500) {
  const ice = { iceServers: [{ urls, username, credential }], iceTransportPolicy: 'relay' }, a = new RTCPeerConnection(ice), b = new RTCPeerConnection(ice); let got = 0;
  try { a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate).catch(() => { }); b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate).catch(() => { }); const ch = a.createDataChannel('loss', { ordered: false, maxRetransmits: 0 }); b.ondatachannel = e => { e.channel.onmessage = () => got++; }; await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription);
    await Promise.race([new Promise(ok => { ch.onopen = ok; }), sleep(10000, sig).then(() => { throw new Error('TURN'); })]); for (let i = 0; i < n; i++) { ch.send(String(i)); if (i % 10 === 9) await sleep(20, sig); } await sleep(2500, sig); return { pct: (n - got) / n * 100, lost: n - got, sent: n }; } finally { a.close(); b.close(); }
}
/** Lanza la prueba en un Web Worker; si no se puede (archivo abierto con doble clic), usa el hilo principal con el mismo motor. */
export function start(cfg, emit) {
  const ctl = new AbortController(); let w = null;
  const done = new Promise((ok, no) => {
    const local = () => runTest(cfg, emit, ctl.signal).then(ok, no); if (typeof Worker === 'undefined' || location.protocol === 'file:') return local();
    try { w = new Worker(new URL('js/speed-worker.js', document.baseURI), { type: 'module' }); } catch { return local(); } let alive = false;
    w.onmessage = ({ data: m }) => { alive = true; if (m.type === 'done') { w.terminate(); ok(m.result); } else if (m.type === 'error') { w.terminate(); no(m.stop ? new StopError() : new Error(m.message)); } else emit(m); };
    w.onerror = e => { e.preventDefault?.(); w.terminate(); w = null; alive ? no(new Error(e.message || 'worker')) : local(); }; ctl.signal.addEventListener('abort', () => { w?.terminate(); no(new StopError()); }); w.postMessage(cfg);
  });
  return { done, stop: () => ctl.abort(new StopError()) };
}

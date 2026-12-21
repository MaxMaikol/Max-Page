// Consultas DNS reales con DNS sobre HTTPS (RFC 8484), en formato binario estándar.
export const TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, HTTPS: 65, CAA: 257 };
const NAMES = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v, k]));
export const RCODE = { 0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };
export const RESOLVERS = [{ id: 'cloudflare', name: 'Cloudflare', ip: '1.1.1.1', url: 'https://cloudflare-dns.com/dns-query' }, { id: 'google', name: 'Google', ip: '8.8.8.8', url: 'https://dns.google/dns-query' }, { id: 'quad9', name: 'Quad9', ip: '9.9.9.9', url: 'https://dns.quad9.net/dns-query' }];

/** Limpia lo que escriba la persona (URL, espacios, mayúsculas, acentos → punycode). Devuelve null si no es un dominio. */
export function cleanDomain(s) {
  s = String(s || '').trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  try { s = new URL('http://' + s).hostname; } catch { return null; } if (/^\d+(\.\d+){3}$/.test(s) || s.startsWith('[')) return s.replace(/[[\]]/g, '');
  return s.length <= 253 && s.includes('.') && s.split('.').every(l => /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/.test(l)) ? s : null;
}
export function ptrName(ip) {
  if (/^\d+(\.\d+){3}$/.test(ip)) return ip.split('.').reverse().join('.') + '.in-addr.arpa';
  const [a, b = ''] = ip.split('::'), A = a ? a.split(':') : [], B = b ? b.split(':') : [], f = ip.includes('::') ? [...A, ...Array(8 - A.length - B.length).fill('0'), ...B] : A; return f.map(h => h.padStart(4, '0')).join('').split('').reverse().join('.') + '.ip6.arpa';
}
export function encode(name, type) {
  const b = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]; for (const l of name.split('.')) { b.push(l.length); for (const c of l) b.push(c.charCodeAt(0)); } b.push(0, type >> 8, type & 255, 0, 1); return new Uint8Array(b);
}
export function decode(buf) {
  const u = new Uint8Array(buf), d = new DataView(buf); if (u.length < 12) throw new Error('DNS'); let p = 12; const u16 = o => d.getUint16(o), hex = n => n.toString(16);
  const name = o => { const l = []; let end = null, hop = 0; for (; ;) { const n = u[o]; if (n === undefined || hop > 40) throw new Error('DNS'); if (n === 0) { end ??= o + 1; break; } if ((n & 192) === 192) { end ??= o + 2; o = ((n & 63) << 8) | u[o + 1]; hop++; continue; } l.push(String.fromCharCode(...u.subarray(o + 1, o + 1 + n))); o += n + 1; } return [l.join('.') || '.', end]; };
  const str = (a, z) => new TextDecoder().decode(u.subarray(a, z)), out = { rcode: u[3] & 15, ad: !!(u[3] & 32), answers: [] };
  for (let i = 0; i < u16(4); i++) p = name(p)[1] + 4;
  for (let i = 0; i < u16(6); i++) {
    const [nm, q] = name(p), type = u16(q), ttl = d.getUint32(q + 4), len = u16(q + 8), r = q + 10, e = r + len; let v; p = e;
    if (type === 1) v = [...u.subarray(r, e)].join('.'); else if (type === 28) { const g = Array.from({ length: 8 }, (_, k) => hex(u16(r + k * 2))), s = g.join(':'), z = (s.match(/(?:^|:)0(?::0)+(?:$|:)/g) || []).sort((a, b) => b.length - a.length)[0]; v = z ? s.replace(z, '::') : s; }
    else if ([2, 5, 12].includes(type)) v = name(r)[0]; else if (type === 15) v = `${u16(r)} ${name(r + 2)[0]}`; else if (type === 16) { v = ''; for (let k = r; k < e; k += u[k] + 1) v += str(k + 1, k + 1 + u[k]); }
    else if (type === 6) { const [m, a] = name(r), [h, b] = name(a); v = `${m} ${h} ${d.getUint32(b)}`; } else if (type === 257) { const n = u[r + 1]; v = `${u[r]} ${str(r + 2, r + 2 + n)} "${str(r + 2 + n, e)}"`; } else if (type === 33) v = `${u16(r)} ${u16(r + 2)} ${u16(r + 4)} ${name(r + 6)[0]}`; else v = `\\# ${len} ` + [...u.subarray(r, Math.min(e, r + 24))].map(x => x.toString(16).padStart(2, '0')).join('');
    out.answers.push({ name: nm, type: NAMES[type] || 'TYPE' + type, ttl, data: v });
  }
  return out;
}
/** Consulta a un resolver. Devuelve tiempo medido y respuesta. */
export async function query(resolver, name, type = 'A', { timeout = 6000, signal } = {}) {
  const m = btoa(String.fromCharCode(...encode(name, TYPES[type]))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), url = resolver.url + (resolver.url.includes('?') ? '&' : '?') + 'dns=' + m;
  const ctl = new AbortController(), id = setTimeout(() => ctl.abort(new DOMException('timeout', 'TimeoutError')), timeout), on = () => ctl.abort(signal.reason); signal?.addEventListener('abort', on, { once: true }); const t0 = performance.now();
  try { const r = await fetch(url, { headers: { accept: 'application/dns-message' }, cache: 'no-store', credentials: 'omit', signal: ctl.signal }), b = await r.arrayBuffer(), ms = performance.now() - t0; if (!r.ok) throw new Error('HTTP ' + r.status); return { ms, ...decode(b) }; } finally { clearTimeout(id); signal?.removeEventListener('abort', on); }
}
export const BENCH_DOMAINS = ['google.com', 'youtube.com', 'wikipedia.org', 'github.com', 'gov.il', 'ynet.co.il', 'microsoft.com', 'amazon.com'];
/** Comparativa: calienta la conexión y mide dominios en caché y sin caché, alternando resolvers para no favorecer a ninguno. */
export async function benchmark(resolvers, rounds, onStep, signal) {
  const R = resolvers.map(r => ({ r, cached: [], uncached: [], fail: 0, dead: false })), doms = BENCH_DOMAINS; let n = 0; const total = resolvers.length * (rounds * 2 + 1);
  for (const x of R) { try { await query(x.r, 'example.com', 'A', { signal, timeout: 5000 }); } catch (e) { if (signal?.aborted) throw e; x.dead = true; x.error = e.message; } onStep(++n / total, R); }
  for (let i = 0; i < rounds; i++) { const o = i % 2 ? [...R].reverse() : R; for (const x of o) { for (const mode of ['cached', 'uncached']) { if (!x.dead) try { x[mode].push((await query(x.r, mode === 'cached' ? doms[i % doms.length] : `mx${Math.random().toString(36).slice(2, 12)}.${doms[i % doms.length]}`, 'A', { signal, timeout: 4000 })).ms); } catch (e) { if (signal?.aborted) throw e; x.fail++; } onStep(++n / total, R); } } }
  return R;
}
/** Qué resolver usa realmente tu sistema: el servicio responde con la IP que le preguntó. */
export async function dnsLeak(times = 3) {
  const m = new Map(); for (let i = 0; i < times; i++) { const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join('') + Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join(''); const r = await fetch(`https://${id}.edns.ip-api.com/json`, { cache: 'no-store', credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (j.dns?.ip) m.set(j.dns.ip, j.dns.geo || ''); } return [...m].map(([ip, geo]) => ({ ip, geo }));
}

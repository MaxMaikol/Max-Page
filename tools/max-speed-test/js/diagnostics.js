// Diagnósticos: IP, WebRTC, conectividad, sondas remotas (Globalping) y lectura de comandos de Windows.
const J = async (u, o = {}) => { const c = new AbortController(), id = setTimeout(() => c.abort(), o.timeout || 8000); try { const r = await fetch(u, { cache: 'no-store', credentials: 'omit', signal: c.signal, ...o }); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return o.text ? await r.text() : await r.json(); } finally { clearTimeout(id); } };

/** Datos de la IP pública. Solo se llama tras el consentimiento. ipwho.is y, si falla, ipinfo.io. */
export async function ipInfo() {
  try { const j = await J('https://ipwho.is/'); if (!j.success) throw new Error(j.message || 'ipwho'); return { ip: j.ip, v: j.type, isp: j.connection?.isp || j.connection?.org || '', org: j.connection?.org || '', asn: j.connection?.asn ? 'AS' + j.connection.asn : '', country: j.country, cc: j.country_code, region: j.region, city: j.city, tz: j.timezone?.id, src: 'ipwho.is' }; }
  catch { const j = await J('https://ipinfo.io/json'), m = /^(AS\d+)\s*(.*)/.exec(j.org || '') || []; return { ip: j.ip, v: j.ip.includes(':') ? 'IPv6' : 'IPv4', isp: m[2] || j.org || '', org: m[2] || '', asn: m[1] || '', country: j.country, cc: j.country, region: j.region, city: j.city, tz: j.timezone, src: 'ipinfo.io' }; }
}
const only = (a, b) => J(a).then(j => j.ip).catch(() => J(b, { text: true }).then(s => s.trim()));
export const ipv4 = () => only('https://api.ipify.org?format=json', 'https://ipv4.icanhazip.com/').catch(() => null);
export const ipv6 = () => only('https://api6.ipify.org?format=json', 'https://ipv6.icanhazip.com/').then(x => x?.includes(':') ? x : null).catch(() => null);

/** Direcciones que WebRTC deja ver a cualquier página. */
export async function webrtc(stun = 'stun:stun.cloudflare.com:3478') {
  if (!globalThis.RTCPeerConnection) return { supported: false, list: [] };
  const pc = new RTCPeerConnection({ iceServers: [{ urls: stun }] }), m = new Map();
  try { pc.createDataChannel('x'); const end = new Promise(ok => { pc.onicecandidate = e => { if (!e.candidate) return ok(); const p = e.candidate.candidate.split(' '), addr = p[4], typ = p[7]; if (addr) m.set(addr + typ, { addr, typ, mdns: addr.endsWith('.local'), priv: /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd]|fe80)/i.test(addr) }); }; setTimeout(ok, 5000); }); await pc.setLocalDescription(await pc.createOffer()); await end; } finally { pc.close(); }
  return { supported: true, list: [...m.values()] };
}
const HOST = /hosting|datacent|data cent|cloud|vps|server|vpn|proxy|m247|digitalocean|ovh|hetzner|linode|akamai|amazon|aws|google llc|microsoft|azure|leaseweb|choopa|vultr|datacamp|nord|mullvad|surfshark|express|packethub|clouvider|constant company/i;
/** Indicios de VPN o proxy. Es orientativo: suma señales, no afirma nada. */
export function vpnSigns(info, rtc) {
  const s = [], tz = Intl.DateTimeFormat().resolvedOptions().timeZone, off = z => { try { return new Intl.DateTimeFormat('en', { timeZone: z, timeZoneName: 'longOffset' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value; } catch { return null; } };
  if (info.tz && off(info.tz) !== off(tz)) s.push(['vTz', `${tz} / ${info.tz}`]); if (HOST.test(info.isp + ' ' + info.org)) s.push(['vHost', info.isp]);
  const pub = rtc?.list?.filter(x => x.typ === 'srflx').map(x => x.addr) || []; if (pub.length && !pub.includes(info.ip) && pub.some(a => a.includes(':') === info.ip.includes(':'))) s.push(['vRtc', pub.join(', ')]); return s;
}
/** Reputación con fuentes que aceptan peticiones desde una web. Cada una puede fallar por separado. */
export async function reputation(ip, key) {
  const q = encodeURIComponent(ip), [spam, black, full] = await Promise.all([J(`https://api.stopforumspam.org/api?ip=${q}&json`).then(j => j.success && j.ip ? { seen: !!j.ip.appears, n: +j.ip.frequency || 0 } : null).catch(() => null), J(`https://blackbox.ipinfo.app/lookup/${q}`, { text: true }).then(s => /^[YN]/.test(s.trim()) ? s.trim()[0] === 'Y' : null).catch(() => null), key ? J(`https://api.ipapi.is/?q=${q}&key=${encodeURIComponent(key)}`).then(j => 'is_vpn' in j ? j : null).catch(() => null) : null]);
  if (!spam && black == null && !full) throw new Error('network'); return { spam, black, full, keyBad: !!key && !full };
}

/** ¿Responde un sitio? Sin CORS no se ve el contenido, pero sí si la conexión HTTPS se completa y cuánto tarda. */
export async function reach(url, timeout = 6000) { const c = new AbortController(), id = setTimeout(() => c.abort(), timeout), t = performance.now(); try { await fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: c.signal }); return { ok: true, ms: performance.now() - t }; } catch { return { ok: false }; } finally { clearTimeout(id); } }

/* ---------- Globalping: sondas reales repartidas por el mundo (jsDelivr). Miden desde la sonda, no desde tu equipo. ---------- */
const GP = 'https://api.globalping.io/v1/measurements';
export async function globalping(type, target, { locations = [{ country: 'IL' }], limit = 1, options } = {}, signal) {
  const body = { type, target, locations }; if (limit) body.limit = limit; // con cuota por país no se admite límite global
  if (options) body.measurementOptions = options;
  const r = await fetch(GP, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal, credentials: 'omit' }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 429 ? '429' : j.error?.message || 'HTTP ' + r.status);
  for (let i = 0; i < 40; i++) { await new Promise((ok, no) => { const id = setTimeout(ok, 700); signal?.addEventListener('abort', () => { clearTimeout(id); no(signal.reason); }, { once: true }); }); const m = await J(`${GP}/${j.id}`, { signal }); if (m.status !== 'in-progress') return m.results; } throw new Error('timeout');
}
export const COUNTRIES = ['IL', 'ES', 'DE', 'GB', 'FR', 'US', 'BR', 'IN', 'JP', 'AU', 'ZA', 'SG'];

/* ---------- Texto pegado desde Windows (netsh / ipconfig) en cualquier idioma del sistema ---------- */
const kv = l => { const m = /^\s*(.+?)[\s.]*:\s(.*)$/.exec(l); return m ? [m[1].trim(), m[2].trim()] : null; };
export const freqOf = (ch, band) => { ch = +ch; if (!ch) return null; if (/6/.test(band || '') && !/2[.,]4|5/.test(band)) return ch === 2 ? 5935 : 5950 + 5 * ch; if (ch === 14) return 2484; return ch <= 14 ? 2407 + 5 * ch : 5000 + 5 * ch; };
const bandOf = (ch, txt) => /6\s*(GHz|ГГц)|6 ?גה/i.test(txt || '') && !/2[.,]4/.test(txt) ? '6 GHz' : /2[.,]4/.test(txt || '') ? '2.4 GHz' : /\b5\s*(GHz)?/i.test(txt || '') && txt ? '5 GHz' : +ch <= 14 ? '2.4 GHz' : '5 GHz';
/** `netsh wlan show interfaces`: se reconoce por el tipo de valor y no por el idioma de la etiqueta. */
export function parseInterfaces(text) {
  const L = text.split(/\r?\n/).map(kv).filter(Boolean), by = re => L.find(([k]) => re.test(k))?.[1], ssid = by(/^SSID$/i), bssid = by(/BSSID/i) || L.filter(([, v]) => /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(v)).at(-1)?.[1]; if (!ssid && !bssid) return null;
  const ch = by(/^(channel|canal|kanal|ערוץ|канал)/i), band = by(/^(band|banda|רצועה|פס|диапазон)/i), rate = re => { const v = by(re); return v ? parseFloat(v.replace(',', '.')) : null; }, sig = L.find(([, v]) => /^\d{1,3}\s*%/.test(v))?.[1], rssi = by(/rssi/i), radio = L.find(([, v]) => /^802\.11/i.test(v))?.[1], nums = L.filter(([k, v]) => /mbps|מגה|\/s/i.test(k) && /^[\d.,]+$/.test(v)).map(([, v]) => parseFloat(v.replace(',', '.')));
  return { ssid, bssid, channel: ch, band: bandOf(ch, band), freq: freqOf(ch, band), signal: sig ? parseInt(sig) : null, rssi: rssi ? parseInt(rssi) : null, rx: rate(/receive|recep|קבלה|קליטה|прием/i) ?? nums[0] ?? null, tx: rate(/transmi|שידור|передач/i) ?? nums[1] ?? null, security: by(/^(authentication|autenticaci|אימות|проверка)/i) || L.find(([, v]) => /^(WPA|WEP|Open|Abiert)/i.test(v))?.[1], cipher: by(/^(cipher|cifrado|הצפנה|צופן|шифр)/i), adapter: by(/^(description|descripci|תיאור|описание)/i), radio };
}
/** `netsh wlan show networks mode=bssid`: redes cercanas, para ver la saturación de canales. */
export function parseNetworks(text) {
  const out = []; let ssid = null, cur = null; for (const l of text.split(/\r?\n/)) { let m; if ((m = /^\s*SSID\s+\d+\s*:\s?(.*)$/i.exec(l))) { ssid = m[1].trim(); cur = null; continue; } if ((m = /^\s*BSSID\s+\d+\s*:\s*(\S+)/i.exec(l))) { out.push(cur = { ssid, bssid: m[1] }); continue; } if (!cur) continue; const p = kv(l); if (!p) continue; const [k, v] = p; if (/^\d{1,3}\s*%/.test(v)) cur.signal = parseInt(v); else if (/^802\.11/.test(v)) cur.radio = v; else if (/^(channel|canal|kanal|ערוץ|канал)$/i.test(k)) cur.channel = parseInt(v); else if (/^(band|banda|רצועה|פס)/i.test(k)) cur.band = v; }
  out.forEach(n => { n.band = bandOf(n.channel, n.band); n.freq = freqOf(n.channel, n.band); }); return out.filter(n => n.channel);
}
/** `ipconfig /all`: adaptador activo, IP local, puerta de enlace y DNS del sistema. */
export function parseIpconfig(text) {
  const secs = []; let c = null, last = null; for (const l of text.split(/\r?\n/)) { if (/^\S.*:\s*$/.test(l)) { secs.push(c = { name: l.replace(/:\s*$/, '').trim(), dns: [], v4: [], v6: [], gw: [] }); last = null; continue; } if (!c) continue; const p = kv(l), IPR = /(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:]+)/i; if (!p) { const m = /^\s+(\S+)\s*$/.exec(l); if (m && last && IPR.test(m[1])) c[last].push(m[1].replace(/%.*/, '')); continue; } const [k, v] = p, ip = IPR.exec(v)?.[1]; last = null; if (/dns/i.test(k) && ip && !/suffix|sufijo|סיומת/i.test(k)) last = 'dns'; else if (/gateway|puerta|שער|шлюз/i.test(k)) last = 'gw'; else if (/ipv4|(^|\s)ip(\s|$)/i.test(k) && ip) last = 'v4'; else if (/ipv6/i.test(k) && ip) last = 'v6'; else if (/^(description|descripci|תיאור|описание)/i.test(k)) c.desc = v; if (last && ip) c[last].push(ip); }
  const s = secs.find(x => x.gw.length && x.v4.length) || secs.find(x => x.v4.length); return s ? { adapter: s.desc || s.name, ip: s.v4[0], ip6: s.v6[0] || null, gateway: s.gw.find(g => g.includes('.')) || s.gw[0] || null, dns: [...new Set(s.dns)] } : null;
}
export function parseWindows(text) { const o = {}; if (/BSSID\s+\d/i.test(text)) { const n = parseNetworks(text); if (n.length) o.networks = n; } if (!o.networks || /^\s*SSID\s*:/im.test(text)) { const i = parseInterfaces(text); if (i) o.wifi = i; } const ip = parseIpconfig(text); if (ip) o.ip = ip; const f = /(?:MSS|MTU)\D{0,20}(\d{3,4})/i.exec(text); if (f) o.mtu = +f[1]; return Object.keys(o).length ? o : null; }
export const connInfo = () => { const c = navigator.connection; return c ? { type: c.type && c.type !== 'unknown' ? c.type : null, eff: c.effectiveType || null, down: c.downlink ?? null, rtt: c.rtt ?? null, save: !!c.saveData } : null; };

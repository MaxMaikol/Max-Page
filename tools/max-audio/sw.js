// Service worker de esta aplicación. Solo atiende su propia carpeta.
// · Código: primero la red (las actualizaciones llegan siempre) y copia guardada si no hay conexión.
// · vendor/: primero la copia guardada, porque son archivos grandes que no cambian.
// · Añade COOP/COEP para que el navegador permita usar varios núcleos con la IA.
const APP = 'max-audio', V = APP + '-v1';
const SHELL = ["./", "./assets/fonts/dm-mono.woff2", "./assets/fonts/heebo-hebrew.woff2", "./assets/fonts/manrope.woff2", "./assets/fonts/space-grotesk.woff2", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/icon.svg", "./css/style.css", "./index.html", "./js/app.js", "./js/clean.js", "./js/config.js", "./js/core.js", "./js/creators.js", "./js/editor.js", "./js/engine.js", "./js/i18n.js", "./js/icons.js", "./js/idb.js", "./js/player.js", "./js/project.js", "./js/recorder.js", "./js/start.js", "./js/timeline.js", "./js/workers/dsp.js", "./js/workers/dspfx.js", "./js/workers/ffmpeg.js", "./js/worklets/fx.js", "./manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith(APP + '-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const iso = r => { if (!r || r.status === 0 || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(V), opt = { ignoreSearch: true };
    if (u.pathname.includes('/vendor/')) { const hit = await c.match(q, opt); if (hit) return iso(hit); const r = await fetch(q); if (r.ok && r.status === 200) c.put(q, r.clone()).catch(() => {}); return iso(r); }
    try { const r = await fetch(q, { cache: 'no-cache' }); if (r.ok && r.status === 200) c.put(q, r.clone()).catch(() => {}); return iso(r); }
    catch (err) { const hit = await c.match(q, opt) || (q.mode === 'navigate' && await c.match('./index.html')); if (hit) return iso(hit); throw err; }
  })());
});

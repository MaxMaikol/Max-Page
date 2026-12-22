const $ = (s) => document.querySelector(s);
const config = window.MAX_PAGE_CONFIG || {};
const backendReady = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
const db = backendReady ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
let catalog = [], selectedCategory = "Todas", favoritesOnly = false, deferredPrompt = null;
const categoryIcons = { PDF: "▤", Imágenes: "▧", Vídeo: "▶", Gaming: "🎮", Utilidades: "✦", Finanzas: "◎", Audio: "♫", Otros: "◇" };
const STORAGE_MARK = "/storage/v1/object/public/";

function esc(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Only https:// links or relative paths; anything else (javascript:, data:…) is blocked.
function safeUrl(path = "") {
  const p = String(path ?? "").trim();
  if (!p) return "";
  if (/^https:\/\//i.test(p)) return p;
  if (/^[a-z][a-z0-9+.-]*:/i.test(p) || p.startsWith("//")) return "";
  return p.replace(/^\/+/, "");
}
// Tools uploaded from the admin panel live in Supabase Storage, which serves HTML as plain text.
// Those open inside a sandboxed viewer on this page instead.
function isUploadedTool(t) {
  return typeof t.path === "string" && t.path.includes(STORAGE_MARK) && t.path.startsWith(config.supabaseUrl || "https://");
}
function directUrl(t) { return isUploadedTool(t) ? "" : safeUrl(t.path); }
function toolHref(t) {
  return isUploadedTool(t) || directUrl(t) ? `#tool=${encodeURIComponent(t.id)}` : "#";
}

async function loadCatalog() {
  try {
    if (!db) throw new Error("backend not configured");
    const { data, error } = await db.from("tools").select("id,name,description,category,path,image_url,icon,color,created_at")
      .eq("published", true).order("sort_order").order("created_at");
    if (error) throw error;
    catalog = data || [];
  } catch (error) {
    if (db) console.error("MAX PAGE catalog (Supabase):", error);
    try {
      const r = await fetch("./data/tools.json", { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      catalog = await r.json();
    } catch (fallbackError) {
      console.error("MAX PAGE catalog (tools.json):", fallbackError);
      catalog = [];
    }
  }
  renderCategories(); renderTools(); fillCommentTools(); openToolFromHash();
}

function renderCategories() {
  const cats = ["Todas", ...new Set(catalog.map((t) => t.category || "Otros"))];
  $("#categoryList").innerHTML = cats.map((c) => `<button class="category-chip ${selectedCategory === c ? "active" : ""}" data-category="${esc(c)}">${categoryIcons[c] || "✦"} &nbsp;${esc(c)}</button>`).join("");
  document.querySelectorAll("[data-category]").forEach((b) => b.onclick = () => { selectedCategory = b.dataset.category; renderCategories(); renderTools(); });
}

function readFavorites() {
  try { return JSON.parse(localStorage.getItem("maxpage-favorites") || "[]"); } catch { return []; }
}

function renderTools() {
  const fav = readFavorites();
  const list = catalog.filter((t) => (selectedCategory === "Todas" || (t.category || "Otros") === selectedCategory) && (!favoritesOnly || fav.includes(t.id)));
  countTo($("#toolCount"), list.length);
  $("#toolGrid").innerHTML = list.map((t) => {
    const image = safeUrl(t.image_url || t.image || "");
    const icon = t.icon || categoryIcons[t.category] || "✦";
    return `<article class="tool-card" style="--glow:${esc(/^#[0-9a-f]{3,8}$/i.test(t.color || "") ? t.color : "#a855f7")}"><div class="tool-visual">${image ? (isVideoUrl(image)
      ? `<video src="${esc(image)}#t=0.1" muted loop playsinline preload="metadata" aria-label="Vista previa de ${esc(t.name)}" data-card-video onerror="this.remove()"></video>`
      : `<img src="${esc(image)}" alt="Vista previa de ${esc(t.name)}" loading="lazy" onerror="this.remove()">`) : ""}<span class="visual-fallback">${esc(icon)}</span></div><div class="tool-content"><div class="tool-heading"><h3>${esc(t.name)}</h3><span class="tool-tag">${esc(t.category || "TOOL")}</span></div><p class="tool-description">${esc(t.description || "Herramienta digital")}</p><div class="tool-bottom"><span class="tool-meta">MAX TOOL / ${esc(String(t.id).slice(0, 12).toUpperCase())}</span><div><button class="favorite ${fav.includes(t.id) ? "active" : ""}" data-fav="${esc(t.id)}" aria-label="Añadir a favoritos">${fav.includes(t.id) ? "★" : "☆"}</button> <a class="open-link" href="${esc(toolHref(t))}" data-direct="${esc(directUrl(t))}">ABRIR TOOL <span>↗</span></a></div></div></div></article>`;
  }).join("");
  $("#emptyState").classList.toggle("hidden", list.length > 0);
  if (!reduceMotion?.matches) document.querySelectorAll("#toolGrid .tool-card").forEach((c, i) => { c.style.setProperty("--ci", i); c.classList.add("card-enter"); });
  watchCardVideos();
  document.querySelectorAll("[data-fav]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const id = b.dataset.fav, r = b.getBoundingClientRect();
    let a = readFavorites();
    const adding = !a.includes(id);
    a = adding ? [...a, id] : a.filter((x) => x !== id);
    localStorage.setItem("maxpage-favorites", JSON.stringify(a));
    if (adding) window.maxBurst?.(r.left + r.width / 2, r.top + r.height / 2, { count: 18, power: .8, stars: true, ring: 30 });
    renderTools();
    document.querySelector(`[data-fav="${CSS.escape(id)}"]`)?.classList.add(adding ? "pop" : "unpop");
  });
}

function isVideoUrl(url = "") { return /\.(mp4|webm)([?#]|$)/i.test(url); }
// Video covers play only while visible on screen, and never when the visitor prefers reduced motion.
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let cardVideoObserver = null;
function watchCardVideos() {
  cardVideoObserver?.disconnect();
  const videos = document.querySelectorAll("[data-card-video]");
  if (!videos.length || reduceMotion?.matches) return;
  if (!("IntersectionObserver" in window)) { videos.forEach((v) => v.play().catch(() => {})); return; }
  cardVideoObserver = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause();
  }), { threshold: 0.25 });
  videos.forEach((v) => cardVideoObserver.observe(v));
}

function fillCommentTools() {
  const select = $("#commentTool");
  select.innerHTML = '<option value="">General / ninguna</option>' + catalog.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("");
}

// ---------- viewer for uploaded tools (sandboxed: no access to this site's data or sessions) ----------
// Sandboxed tools cannot use the site's localStorage. Each tool gets its own store instead:
// kept in this site's localStorage under "maxtool:<id>", isolated from the admin session and other keys.
const TOOL_STORE_PREFIX = "maxtool:";
const STORE_SHIM = `<script>(function(){var d=__DATA__,ID=__ID__;function save(){try{parent.postMessage({maxToolStore:ID,data:d},"*")}catch(e){}}
function mk(o,persist){return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(o,k)?o[k]:null},setItem:function(k,v){o[String(k)]=String(v);persist&&save()},removeItem:function(k){delete o[String(k)];persist&&save()},clear:function(){for(var k in o)delete o[k];persist&&save()},key:function(i){var ks=Object.keys(o);return i<ks.length?ks[i]:null},get length(){return Object.keys(o).length}}}
try{window.localStorage.length}catch(e){try{Object.defineProperty(window,"localStorage",{value:mk(d,true),configurable:true})}catch(_){}}
try{window.sessionStorage.length}catch(e){try{Object.defineProperty(window,"sessionStorage",{value:mk({},false),configurable:true})}catch(_){}}})();<\/script>`;
function readToolStore(id) {
  try { return JSON.parse(localStorage.getItem(TOOL_STORE_PREFIX + id) || "{}") || {}; } catch { return {}; }
}
function withStoreShim(html, id) {
  const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const shim = STORE_SHIM.replace("__DATA__", () => json(readToolStore(id))).replace("__ID__", () => json(id));
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + shim);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => m + shim);
  return shim + html;
}
let viewerFrame = null, viewerToolId = null, viewerReady = Promise.resolve();
window.addEventListener("message", (e) => {
  if (!viewerFrame || e.source !== viewerFrame.contentWindow) return;
  const msg = e.data;
  if (!msg || msg.maxToolStore !== viewerToolId || typeof msg.data !== "object" || msg.data === null) return;
  try { localStorage.setItem(TOOL_STORE_PREFIX + viewerToolId, JSON.stringify(msg.data)); }
  catch (err) { console.warn("MAX PAGE: tool storage full", err); }
});

let viewer = null;
function closeViewer(animate = false) {
  if (!viewer) return;
  const v = viewer;
  viewer = null; viewerFrame = null; viewerToolId = null;
  document.body.style.overflow = "";
  if (animate && !reduceMotion?.matches) { v.classList.add("viewer-leave"); setTimeout(() => v.remove(), 380); }
  else v.remove();
}
let returning = false;
// "← INICIO": a portal covers the tool, the viewer closes underneath, the portal opens on the home page.
// A tool can say it has unsaved work (window.maxpageUnsaved): ask before closing it.
function toolHasUnsaved() {
  try { const w = viewer?.querySelector("iframe")?.contentWindow; return !!(w && typeof w.maxpageUnsaved === "function" && w.maxpageUnsaved()); } catch { return false; }
}
function returnHome(e) {
  if (returning) return;
  if (toolHasUnsaved() && !confirm("Tienes cambios sin guardar en esta herramienta. Si sales ahora se perderán. ¿Salir igualmente?")) return;
  returning = true;
  const btn = e?.currentTarget, r = btn?.getBoundingClientRect();
  const x = e && e.clientX ? e.clientX : r ? r.left + r.width / 2 : innerWidth / 2, y = e && e.clientY ? e.clientY : r ? r.top + r.height / 2 : 40;
  window.maxBurst?.(x, y, { count: 30, power: 1.4, ring: 60 });
  const p = window.MAXFX?.cover({ x, y, title: "MAX PAGE", sub: "VOLVIENDO AL INICIO", icon: "M" });
  (p ? p.covered : Promise.resolve()).then(goHomeEntry).then(() => { setTimeout(() => { p?.close(); returning = false; }, 260); });
}
// The history entry of the home page the current tool was opened from (set in launchTool).
let homeEntryKey = null;
function forceHome() {
  closeViewer();
  if (location.hash.startsWith("#tool=")) history.replaceState(null, "", location.pathname + location.search);
}
// Back to the home page, however many steps the tool added to the history while it was used
// (every page or tab change inside a tool's frame adds one, so a single history.back() is not enough).
async function goHomeEntry() {
  if (!(history.state && history.state.maxTool)) { forceHome(); return; }
  suppressAnimatedClose = true;
  const ok = await unwindToHome();
  if (ok) closeViewer();
  else { suppressAnimatedClose = false; forceHome(); }
}
function unwindToHome() {
  const onTool = () => !!(history.state && history.state.maxTool);
  return new Promise((resolve) => {
    let done = false, guard = 0, poll = 0;
    const finish = (ok) => {
      if (done) return;
      done = true; clearTimeout(guard); clearInterval(poll); removeEventListener("popstate", onPop); resolve(ok);
    };
    const onPop = () => { if (!onTool()) finish(true); };
    addEventListener("popstate", onPop);
    // 1) Navigation API (current Chrome, Edge, Safari, Firefox): one jump straight to the home entry.
    const nav = window.navigation;
    if (nav && homeEntryKey && typeof nav.traverseTo === "function") {
      try {
        if (nav.entries().some((en) => en.key === homeEntryKey)) {
          const t = nav.traverseTo(homeEntryKey);
          t?.committed?.catch(() => {}); t?.finished?.catch(() => {});
          guard = setTimeout(() => finish(!onTool()), 2500);
          return;
        }
      } catch { /* fall through */ }
    }
    // 2) Older browsers: step back one entry at a time, only after the previous step has landed,
    //    and stop as soon as the home page is reached (never past it).
    const frame = viewer && viewer.querySelector("iframe");
    const sig = () => { try { return frame.contentWindow.location.href; } catch { return null; } };
    let last = sig(), steps = 0, since = 0, changedAt = 0;
    if (last === null) { finish(false); return; }
    const step = () => { if (++steps > 120) { finish(false); return; } last = sig(); since = performance.now(); changedAt = 0; history.back(); };
    poll = setInterval(() => {
      if (done) return;
      const now = sig();
      if (now !== null && now !== last) {
        if (!changedAt) changedAt = performance.now();
        else if (performance.now() - changedAt > 60) step(); // the step landed inside the tool: take the next one
      } else if (performance.now() - since > 1500) finish(false); // nothing moved: stop here, safely
    }, 30);
    step();
  });
}
// Tools inside the viewer call this from their own "MAX PAGE" link (tools/maxpage-home.js).
window.maxReturnHome = (win, x = 0, y = 0) => {
  const f = [...document.querySelectorAll(".tool-viewer iframe")].find((el) => el.contentWindow === win);
  if (!f || !viewer) return false;
  const r = f.getBoundingClientRect();
  returnHome({ clientX: r.left + x, clientY: r.top + y });
  return true;
};
let suppressAnimatedClose = false;
// Close button / Escape: step back in history if we pushed the tool, so Back and Close behave the same.
function requestCloseViewer() { goHomeEntry(); }
async function openViewer(tool) {
  closeViewer();
  let markReady; viewerReady = new Promise((res) => { markReady = res; });
  const direct = directUrl(tool);
  viewer = document.createElement("div");
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-label", tool.name);
  viewer.className = "tool-viewer" + (launching ? "" : " viewer-enter");
  viewer.innerHTML = `<div class="viewer-bar"><button type="button" class="viewer-home" data-viewer-home aria-label="Volver al inicio de MAX PAGE"><span class="viewer-home-arrow">←</span><span class="viewer-home-mark">M</span><b>INICIO</b></button><span class="viewer-title"><small>MAX PAGE /</small> ${esc(tool.name)}</span><span class="viewer-actions">${direct ? `<a class="viewer-newtab" href="${esc(direct)}" target="_blank" rel="noopener">PESTAÑA NUEVA ↗</a>` : ""}<button type="button" class="viewer-close" data-close-viewer aria-label="Cerrar herramienta">✕</button></span></div><div data-viewer-body class="viewer-body"><div class="viewer-loading"><i></i>Cargando herramienta…</div></div>`;
  document.body.appendChild(viewer);
  document.body.style.overflow = "hidden";
  viewer.querySelector("[data-close-viewer]").onclick = returnHome;
  viewer.querySelector("[data-viewer-home]").onclick = returnHome;
  viewer.querySelector("[data-viewer-home]").focus();
  if (direct) {
    // A tool hosted in this same repository: load its page directly (same site, works like visiting it).
    const frame = document.createElement("iframe");
    frame.title = tool.name;
    frame.allow = "clipboard-read; clipboard-write; fullscreen; microphone";
    frame.style.cssText = "width:100%;height:100%;border:0;background:#080611";
    frame.addEventListener("load", () => markReady(), { once: true });
    frame.src = direct;
    viewerFrame = null; viewerToolId = null;
    const body = viewer.querySelector("[data-viewer-body]");
    body.textContent = ""; body.classList.add("has-frame"); body.appendChild(frame);
    setTimeout(markReady, 4000);
    return;
  }
  try {
    const r = await fetch(tool.path, { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const html = await r.text();
    if (!viewer) return;
    const frame = document.createElement("iframe");
    frame.title = tool.name;
    frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups allow-downloads");
    frame.style.cssText = "width:100%;height:100%;border:0;background:#fff";
    viewerFrame = frame; viewerToolId = tool.id;
    frame.addEventListener("load", () => markReady(), { once: true });
    frame.srcdoc = withStoreShim(html, tool.id);
    const body = viewer.querySelector("[data-viewer-body]");
    body.textContent = ""; body.classList.add("has-frame"); body.appendChild(frame);
  } catch (error) {
    console.error("MAX PAGE viewer:", error);
    if (viewer) viewer.querySelector("[data-viewer-body]").textContent = "No se pudo abrir la herramienta. Inténtalo más tarde.";
    markReady();
  }
}
let viewerToolIdOpen = null;
function openToolFromHash() {
  const m = location.hash.match(/^#tool=(.+)$/);
  if (!m) { closeViewer(!suppressAnimatedClose); suppressAnimatedClose = false; viewerToolIdOpen = null; return; }
  const id = decodeURIComponent(m[1]);
  if (viewer && viewerToolIdOpen === id) return;
  const tool = catalog.find((t) => t.id === id && toolHref(t).startsWith("#tool="));
  if (!tool) return;
  if (!siteUser && !readUser()) {
    ensureUsername().then((ok) => {
      if (!ok) { if (location.hash === "#tool=" + m[1]) history.replaceState(null, "", location.pathname + location.search); return; }
      if (location.hash === "#tool=" + m[1] && !(viewer && viewerToolIdOpen === id)) { viewerToolIdOpen = id; openViewer(tool); }
    });
    return;
  }
  viewerToolIdOpen = id; openViewer(tool);
}
window.addEventListener("hashchange", openToolFromHash);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && viewer) returnHome(); });

// ---------- Username ----------
// Needed to use the tools. Saved in this browser with a private token (the server keeps only its hash);
// forgotten after 30 days without visiting, here and on the server.
const USER_KEY = "maxpage-user", USER_DAYS = 30;
const USERNAME_RE = /^[\p{L}\p{N}](?:[\p{L}\p{N}._-]*[\p{L}\p{N}])?$/u;
function readUser() {
  try {
    const u = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    if (!u || typeof u.id !== "string" || typeof u.token !== "string" || typeof u.username !== "string") return null;
    if (!u.seen || Date.now() - u.seen > USER_DAYS * 86400000) { localStorage.removeItem(USER_KEY); return null; }
    return u;
  } catch { return null; }
}
let siteUser = readUser();
function saveUser(u) {
  siteUser = { id: u.id, token: u.token, username: u.username, seen: Date.now() };
  try { localStorage.setItem(USER_KEY, JSON.stringify(siteUser)); } catch { /* private mode: kept for this visit only */ }
  renderUserChip();
}
function forgetUser() {
  siteUser = null;
  try { localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
  renderUserChip();
}
if (siteUser) saveUser(siteUser); // a visit counts as activity: the 30 days start again
function renderUserChip() {
  const chip = document.getElementById("userChip");
  if (!chip) return;
  chip.hidden = !siteUser;
  const name = chip.querySelector("span");
  if (name) name.textContent = siteUser ? siteUser.username : "";
}
document.getElementById("userChip")?.addEventListener("click", () => openUsernameGate({ rename: true }));
renderUserChip();

let gatePromise = null;
// Resolves true when the visitor has a Username (asking for one first if needed).
function ensureUsername() {
  if (siteUser || readUser()) { siteUser = siteUser || readUser(); return Promise.resolve(true); }
  return openUsernameGate();
}
const USERNAME_ERRORS = {
  length: "El Username debe tener entre 3 y 20 caracteres.",
  chars: "Usa solo letras, números, punto, guion o guion bajo (sin espacios), empezando y terminando por letra o número.",
  reserved: "Ese nombre está reservado. Elige otro.",
  taken: "Ese Username ya lo usa otra persona. Prueba con otro.",
  too_many: "Se han creado demasiados Usernames desde tu conexión hoy. Inténtalo mañana.",
  server: "No se pudo guardar ahora mismo. Inténtalo otra vez en unos segundos.",
  offline: "No hay conexión con MAX PAGE. Revisa tu Internet e inténtalo otra vez.",
};
function openUsernameGate({ rename = false } = {}) {
  if (gatePromise) return gatePromise;
  gatePromise = new Promise((resolve) => {
    const back = document.activeElement;
    const g = document.createElement("div");
    g.className = "ugate";
    g.innerHTML = `<form class="ugate-card" role="dialog" aria-modal="true" aria-labelledby="ugateTitle" aria-describedby="ugateSub" novalidate>
      <div class="ugate-badge" aria-hidden="true"><i></i><span>M</span></div>
      <h2 id="ugateTitle"></h2>
      <p id="ugateSub" class="ugate-sub"></p>
      <label class="ugate-field"><span class="sr-status">Username</span><b aria-hidden="true">@</b><input name="username" maxlength="20" autocomplete="nickname" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Tu Username" required></label>
      <p class="ugate-hint">3 a 20 caracteres: letras, números, punto, guion o guion bajo.</p>
      <p class="ugate-error" role="alert" aria-live="assertive"></p>
      <div class="ugate-actions"><button type="button" class="ugate-cancel" data-nofx>${rename ? "Cancelar" : "Ahora no"}</button><button type="submit" class="ugate-go">${rename ? "GUARDAR" : "ENTRAR"} <span aria-hidden="true">→</span></button></div>
    </form>`;
    const card = g.querySelector(".ugate-card"), input = g.querySelector("input"), err = g.querySelector(".ugate-error"), go = g.querySelector(".ugate-go");
    if (rename) {
      g.querySelector("h2").textContent = "Cambiar tu Username";
      g.querySelector(".ugate-sub").textContent = "Elige otro nombre. El anterior quedará libre.";
      input.value = siteUser?.username || "";
    } else {
      g.querySelector("h2").innerHTML = 'Hola, para usar las herramientas necesitas un <b>Username</b>';
      g.querySelector(".ugate-sub").textContent = "Elígelo una vez: se guarda en este navegador y te reconoceremos cada vez que vuelvas. Si no entras en 30 días, se borra.";
    }
    document.body.appendChild(g);
    document.documentElement.classList.add("ugate-open");
    requestAnimationFrame(() => g.classList.add("is-open"));
    setTimeout(() => { input.focus({ preventScroll: true }); if (rename) input.select(); }, reduceMotion?.matches ? 0 : 260);
    let busy = false;
    const close = (ok) => {
      document.removeEventListener("keydown", onKey, true);
      g.classList.remove("is-open"); g.classList.add("is-closing");
      document.documentElement.classList.remove("ugate-open");
      setTimeout(() => g.remove(), reduceMotion?.matches ? 0 : 320);
      try { back?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
      gatePromise = null;
      resolve(ok);
    };
    const fail = (msg) => {
      err.textContent = msg;
      card.classList.remove("ugate-shake"); void card.offsetWidth; card.classList.add("ugate-shake");
      input.setAttribute("aria-invalid", "true");
      input.focus({ preventScroll: true });
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!busy) close(false); }
      else if (e.key === "Tab") { // keep the focus inside the window
        const f = [...card.querySelectorAll("input,button")].filter((el) => !el.disabled);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey, true);
    g.addEventListener("pointerdown", (e) => { if (e.target === g && !busy) close(false); });
    g.querySelector(".ugate-cancel").addEventListener("click", () => { if (!busy) close(false); });
    input.addEventListener("input", () => { err.textContent = ""; input.removeAttribute("aria-invalid"); card.classList.remove("ugate-shake"); });
    card.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const name = input.value.normalize("NFC").trim();
      if (name.length < 3 || name.length > 20) return fail(USERNAME_ERRORS.length);
      if (!USERNAME_RE.test(name)) return fail(USERNAME_ERRORS.chars);
      if (rename && siteUser && name === siteUser.username) return close(true);
      if (!db) return fail(USERNAME_ERRORS.offline);
      busy = true; go.disabled = true; card.classList.add("is-busy");
      let data = null, error = null;
      try {
        ({ data, error } = await db.functions.invoke("visit", {
          body: { action: "claim", username: name, visit_id: presence.visit, user: siteUser ? { id: siteUser.id, token: siteUser.token } : undefined },
        }));
      } catch (x) { error = x; }
      busy = false; go.disabled = false; card.classList.remove("is-busy");
      if (error || !data) return fail(USERNAME_ERRORS.offline);
      if (!data.ok) return fail(USERNAME_ERRORS[data.error] || USERNAME_ERRORS.server);
      saveUser({ id: data.user.id, token: data.token || siteUser?.token, username: data.user.username });
      retrackPresence();
      // Welcome!
      card.classList.add("ugate-ok");
      card.querySelector("h2").textContent = rename ? "Username cambiado" : "¡Bienvenido!";
      card.querySelector(".ugate-sub").textContent = "";
      const hello = document.createElement("p");
      hello.className = "ugate-welcome";
      hello.textContent = data.user.username;
      card.querySelector(".ugate-sub").replaceWith(hello);
      const r = card.getBoundingClientRect();
      window.maxBurst?.(r.left + r.width / 2, r.top + r.height / 2, { count: 60, power: 2, ring: 110, stars: true });
      setTimeout(() => close(true), reduceMotion?.matches ? 500 : 1100);
    });
  });
  return gatePromise;
}

// ---------- visitors online ----------
// Each tab registers its visit on the server (IP and place are read there, never from the browser),
// then joins the live presence channel with that visit id so the admin can see who is online.
const presence = { channel: null, visit: null, subscribed: false };
async function registerVisit() {
  let id = null;
  try { id = sessionStorage.getItem("maxpage-visit"); } catch { /* ignore */ }
  try {
    let timezone = "";
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* ignore */ }
    const { data, error } = await db.functions.invoke("visit", {
      body: {
        visit_id: id,
        user: siteUser ? { id: siteUser.id, token: siteUser.token } : undefined,
        client: { timezone, language: navigator.language || "", screen: `${screen.width}x${screen.height}`, page: location.pathname },
      },
    });
    if (!error && data?.visit_id) {
      id = data.visit_id;
      try { sessionStorage.setItem("maxpage-visit", id); } catch { /* ignore */ }
      // The server no longer knows this Username (unused for 30 days, or removed): ask again next time.
      if (data.user_status === "unknown" && siteUser) forgetUser();
      else if (data.user_status === "ok" && data.user && siteUser) saveUser({ ...siteUser, username: data.user.username });
    }
  } catch (error) { console.warn("MAX PAGE visit:", error); }
  return id;
}
function presencePayload() {
  return { online_at: presence.since, visit: presence.visit, username: siteUser?.username || null };
}
function retrackPresence() {
  if (presence.channel && presence.subscribed) presence.channel.track(presencePayload()).catch(() => {});
}
async function initPresence() {
  const out = $("#onlineCount");
  if (!db) { out.textContent = "—"; return; }
  presence.visit = await registerVisit();
  presence.since = new Date().toISOString();
  const channel = db.channel("max-page-presence", { config: { presence: { key: crypto.randomUUID() } } });
  presence.channel = channel;
  channel.on("presence", { event: "sync" }, () => {
    const n = String(Object.keys(channel.presenceState()).length);
    if (out.textContent !== n) { out.textContent = n; out.classList.remove("bump"); void out.offsetWidth; out.classList.add("bump"); }
  });
  channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") { presence.subscribed = true; await channel.track(presencePayload()); }
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { presence.subscribed = false; console.warn("Presence unavailable:", status); out.textContent = "—"; }
  });
  window.addEventListener("pagehide", () => db.removeChannel(channel), { once: true });
}

// ---------- notifications from the admin ----------
const SEEN_KEY = "maxpage-seen-announcements";
function seenAnnouncements() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch { return []; } }
function markSeen(id) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seenAnnouncements(), id].slice(-30))); } catch { /* ignore */ }
}
function toastStack() {
  let el = document.querySelector(".max-toasts");
  if (!el) {
    el = document.createElement("div");
    el.className = "max-toasts";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  return el;
}
function showAnnouncement(a) {
  if (!a?.id || seenAnnouncements().includes(a.id)) return;
  markSeen(a.id);
  const icons = { info: "✦", alert: "⚠", success: "✔" };
  const t = document.createElement("div");
  t.className = `max-toast max-toast-${["info", "alert", "success"].includes(a.level) ? a.level : "info"}`;
  t.innerHTML = '<span class="max-toast-icon" aria-hidden="true"></span><div class="max-toast-body"><small>MENSAJE DE MAX PAGE</small><strong></strong><p></p></div><button type="button" aria-label="Cerrar notificación">✕</button>';
  t.querySelector(".max-toast-icon").textContent = icons[a.level] || icons.info;
  t.querySelector("strong").textContent = a.title || "";
  t.querySelector("p").textContent = a.message || "";
  const close = () => { t.classList.add("leaving"); setTimeout(() => t.remove(), 300); };
  t.querySelector("button").onclick = close;
  const stack = toastStack();
  stack.prepend(t);
  while (stack.children.length > 3) stack.lastElementChild.remove();
  setTimeout(close, 20000);
}
function initAnnouncements() {
  if (!db) return;
  db.channel("max-page-announcements")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" }, (payload) => showAnnouncement(payload.new))
    .subscribe();
  // Someone who arrives shortly after a notification still gets it once.
  db.from("announcements").select("id,title,message,level,created_at")
    .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString())
    .order("created_at", { ascending: false }).limit(1)
    .then(({ data }) => { if (data?.[0]) showAnnouncement(data[0]); });
}

// ---------- anonymous comments ----------
$("#commentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("#commentStatus"), message = $("#commentText").value.trim();
  if (!message) return;
  if (!db) { status.textContent = "COMENTARIOS AÚN NO CONFIGURADOS · CONTACTA AL ADMIN"; return; }
  const submit = e.submitter || e.target.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  status.textContent = "ENVIANDO MENSAJE...";
  try {
    const { error } = await db.from("comments").insert({ type: $("#commentType").value, tool_id: $("#commentTool").value || null, message });
    if (error) throw error;
    $("#commentText").value = "";
    status.textContent = "MENSAJE RECIBIDO · GRACIAS POR AYUDAR A MEJORAR MAX";
    if (submit) { submit.classList.remove("sent"); void submit.offsetWidth; submit.classList.add("sent"); window.MAXFX?.burstAt(submit, { count: 30, power: 1.3, stars: true, ring: 50 }); }
    e.target.classList.remove("form-ok"); void e.target.offsetWidth; e.target.classList.add("form-ok");
  } catch (error) {
    console.error(error);
    status.textContent = error?.code === "P0001" && error.message ? error.message.toUpperCase() : "NO SE PUDO ENVIAR · INTÉNTALO MÁS TARDE";
    e.target.classList.remove("form-error"); void e.target.offsetWidth; e.target.classList.add("form-error");
  } finally {
    if (submit) submit.disabled = false;
  }
});

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; $("#installBtn").classList.remove("hidden"); });
$("#installBtn").onclick = async () => { if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $("#installBtn").classList.add("hidden"); } };
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(console.warn));

// ---------- hero: ninja particles (synced with the sprite's power-up frames) + pointer tilt ----------
function initNinjaStage() {
  const stage = document.querySelector(".ninja-stage");
  const canvas = stage?.querySelector(".ninja-particles");
  if (!stage || !canvas?.getContext) return;
  if (reduceMotion?.matches) return;
  const ctx = canvas.getContext("2d");
  const sprite = stage.querySelector(".ninja-sprite");
  const COLORS = ["#f2aaff", "#c084fc", "#e879f9", "#a855f7", "#fbe8ff"];
  const COUNT = window.innerWidth < 700 ? 34 : 64;
  let w = 0, h = 0, parts = [], raf = 0, last = 0, onScreen = true;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function spawn(p, anywhere) {
    p.kind = Math.random() < 0.3 ? "shard" : "ember";
    p.x = w * (0.18 + Math.random() * 0.64);
    p.y = anywhere ? Math.random() * h : h * (0.7 + Math.random() * 0.3);
    p.vx = (Math.random() - 0.5) * 0.3;
    p.vy = -(0.25 + Math.random() * 0.75);
    p.r = p.kind === "shard" ? 2 + Math.random() * 3 : 0.8 + Math.random() * 1.8;
    p.life = 0; p.max = 240 + Math.random() * 320;
    p.c = COLORS[(Math.random() * COLORS.length) | 0];
    p.sway = Math.random() * 6.283;
    return p;
  }
  // 0..1 position in the sprite loop; frames 13-18 (≈0.5-0.75) are the power-up
  function phase() {
    try { const a = sprite.getAnimations().find((x) => x.animationName === "ninjaFrames"); const d = a.effect.getTiming().duration; return ((a.currentTime || 0) % d) / d; } catch { return 0; }
  }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(2.5, last ? (t - last) / 16.67 : 1); last = t;
    const ph = phase();
    const power = ph > 0.5 && ph < 0.76 ? 1 : 0;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const p of parts) {
      p.life += dt; p.sway += 0.02 * dt;
      p.x += (p.vx + Math.sin(p.sway) * 0.25) * dt;
      p.y += p.vy * dt * (1 + power * 1.4);
      const k = p.life / p.max;
      const a = (k < 0.15 ? k / 0.15 : k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1) * (0.75 + power * 0.25);
      ctx.globalAlpha = a;
      if (p.kind === "shard") {
        // square "pixel" shards to match the pixel-art sprite
        const s = Math.round(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      } else {
        const rr = p.r * (4 + power * 2);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, p.c); g.addColorStop(1, "rgba(168,85,247,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.283); ctx.fill();
      }
      if (p.life >= p.max || p.y < -12) spawn(p, false);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
  function start() { if (!raf && onScreen && !document.hidden) { last = 0; raf = requestAnimationFrame(draw); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  resize();
  parts = Array.from({ length: COUNT }, () => spawn({}, true));
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? start() : stop(); }).observe(stage);
  }
  start();

  // gentle 3D tilt toward the pointer (mouse / pen only)
  const tilt = stage.querySelector(".ninja-tilt");
  const hero = stage.closest(".hero") || stage;
  if (tilt && window.matchMedia?.("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      const y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      tilt.style.setProperty("--tilt-y", `${(x * 7).toFixed(2)}deg`);
      tilt.style.setProperty("--tilt-x", `${(-y * 5).toFixed(2)}deg`);
    });
    hero.addEventListener("pointerleave", () => { tilt.style.setProperty("--tilt-y", "0deg"); tilt.style.setProperty("--tilt-x", "0deg"); });
  }
}

// ---------- click effects: sparks on every click + "Katana Warp" when a tool opens ----------
let launching = false;
function launchTool(card, link, e) {
  const href = link.getAttribute("href") || "";
  if (!href || href === "#" || launching) return;
  const inViewer = href.startsWith("#tool=");
  const toolId = inViewer ? decodeURIComponent(href.slice(6)) : null;
  const tool = toolId ? catalog.find((t) => t.id === toolId) : null;
  const go = () => {
    if (inViewer && tool) { try { homeEntryKey = window.navigation?.currentEntry?.key || null; } catch { homeEntryKey = null; } history.pushState({ maxTool: toolId }, "", href); viewerToolIdOpen = toolId; openViewer(tool); }
    else if (inViewer) location.hash = href.slice(1);
    else location.assign(link.href);
  };
  if (reduceMotion?.matches) { go(); return; }
  launching = true;
  const r = card.getBoundingClientRect();
  const fromPointer = e && e.detail > 0 && e.clientX;
  const x = fromPointer ? e.clientX : r.left + r.width / 2, y = fromPointer ? e.clientY : r.top + r.height / 2;
  window.maxBurst?.(x, y, { count: 42, power: 1.7, ring: 70 });
  card.classList.add("launching");
  const ov = document.createElement("div");
  ov.className = "warp"; ov.setAttribute("aria-hidden", "true");
  ov.style.setProperty("--x", `${x}px`); ov.style.setProperty("--y", `${y}px`);
  const tint = card.style.getPropertyValue("--glow").trim();
  if (/^#[0-9a-f]{3,8}$/i.test(tint)) ov.style.setProperty("--tint", tint);
  ov.innerHTML = '<div class="warp-portal"><div class="warp-rays"></div><div class="warp-ring"></div><div class="warp-ring r2"></div><div class="warp-core"><span class="warp-icon"></span><strong class="warp-name"></strong><small>ABRIENDO HERRAMIENTA</small><i class="warp-bar"></i></div></div><span class="warp-slash s1"></span><span class="warp-slash s2"></span><span class="warp-flash"></span>';
  ov.querySelector(".warp-icon").textContent = card.querySelector(".visual-fallback")?.textContent || "✦";
  const name = card.querySelector("h3")?.textContent || "";
  ov.querySelector(".warp-name").textContent = name; ov.querySelector(".warp-name").dataset.text = name;
  document.body.appendChild(ov);
  const status = document.getElementById("warpStatus");
  if (status) status.textContent = `Abriendo ${name}`;
  const finish = () => { ov.remove(); card.classList.remove("launching"); launching = false; };
  const started = performance.now();
  setTimeout(() => {
    go();
    if (!inViewer) { setTimeout(finish, 5000); return; } // safety net if the browser stays on this page
    // The portal stays (full animation) until the tool has loaded, then closes over it.
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    Promise.race([viewerReady, wait(4500)])
      .then(() => wait(Math.max(0, 1500 - (performance.now() - started))))
      .then(() => { ov.classList.add("warp-out"); setTimeout(finish, 520); });
  }, 850);
}
// Coming back with the browser's Back button: clear any leftover warp.
window.addEventListener("pageshow", () => {
  document.querySelectorAll(".warp").forEach((n) => n.remove());
  document.querySelectorAll(".tool-card.launching").forEach((c) => c.classList.remove("launching"));
  launching = false;
});
// The whole card opens its tool (the star and modified clicks keep their normal behaviour).
document.getElementById("toolGrid").addEventListener("click", (e) => {
  if (e.target.closest("[data-fav]")) return;
  const card = e.target.closest(".tool-card"), link = card?.querySelector(".open-link");
  if (!card || !link) return;
  const onLink = e.target.closest(".open-link");
  if (!siteUser && !readUser()) { // a Username is needed first; then the tool opens as usual
    e.preventDefault();
    ensureUsername().then((ok) => { if (ok) launchTool(card, link, null); });
    return;
  }
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
    e.preventDefault();
    window.open(link.dataset.direct ? new URL(link.dataset.direct, location.href).href : link.href, "_blank", "noopener");
    return;
  }
  e.preventDefault();
  launchTool(card, link, e);
});

// ---------- Admin entrance: red horror "WELCOME ADMIN" ----------
function playHorrorSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = new AC(), now = ac.currentTime, master = ac.createGain();
    master.gain.value = .32; master.connect(ac.destination);
    // low detuned drone that opens up
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(160, now); lp.frequency.linearRampToValueAtTime(850, now + 1.7); lp.connect(master);
    const dg = ac.createGain(); dg.gain.setValueAtTime(0, now); dg.gain.linearRampToValueAtTime(.45, now + .3); dg.gain.linearRampToValueAtTime(0, now + 2); dg.connect(lp);
    [43.65, 46.2, 87.3].forEach((f) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, now); o.frequency.linearRampToValueAtTime(f * .93, now + 2); o.connect(dg); o.start(now); o.stop(now + 2.05); });
    // two heartbeats (lub-dub)
    [.28, .46, .82, 1.0].forEach((t, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(i % 2 ? 58 : 72, now + t); o.frequency.exponentialRampToValueAtTime(34, now + t + .2);
      g.gain.setValueAtTime(0, now + t); g.gain.linearRampToValueAtTime(i % 2 ? .6 : .95, now + t + .012); g.gain.exponentialRampToValueAtTime(.001, now + t + .25);
      o.connect(g); g.connect(master); o.start(now + t); o.stop(now + t + .3);
    });
    // burst of static at the start
    const len = Math.floor(ac.sampleRate * .4), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const ns = ac.createBufferSource(), hp = ac.createBiquadFilter(), ng = ac.createGain();
    ns.buffer = buf; hp.type = "highpass"; hp.frequency.value = 1500; ng.gain.value = .22;
    ns.connect(hp); hp.connect(ng); ng.connect(master); ns.start(now);
    setTimeout(() => ac.close().catch(() => {}), 2400);
  } catch { /* sound is optional */ }
}
function enterAdmin(e, link) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  if (reduceMotion?.matches) { location.assign(link.href); return; }
  if (document.querySelector(".horror")) return;
  try { sessionStorage.setItem("maxpage-admin-entry", String(Date.now())); } catch { /* ignore */ }
  playHorrorSound();
  const ov = document.createElement("div");
  ov.className = "horror"; ov.setAttribute("aria-hidden", "true");
  const drips = Array.from({ length: 9 }, (_, i) => `<i style="--l:${8 + i * 10.5 + (i % 3) * 2}%;--h:${50 + ((i * 37) % 90)}px;--d:${.55 + (i % 4) * .12}s;--w:${5 + (i % 3) * 3}px"></i>`).join("");
  ov.innerHTML = `<div class="horror-flicker"></div><div class="horror-vignette"></div><div class="horror-noise"></div>
    <div class="horror-text"><span class="horror-small">W E L C O M E</span><strong class="horror-big" data-text="ADMIN">ADMIN</strong><span class="horror-drips">${drips}</span><span class="horror-sub">ACCESO RESTRINGIDO · TE ESTÁBAMOS ESPERANDO</span></div>
    <div class="horror-scan"></div><div class="horror-black"></div>`;
  document.body.appendChild(ov);
  const status = document.getElementById("warpStatus");
  if (status) status.textContent = "Entrando al panel de administración";
  setTimeout(() => location.assign(link.href), 1950);
}
window.addEventListener("pageshow", () => {
  document.querySelectorAll(".horror").forEach((n) => n.remove());
});
document.querySelectorAll('a[href="admin/"], a[href="./admin/"], a.admin-link').forEach((a) => a.addEventListener("click", (e) => enterAdmin(e, a)));

// ---------- page motion: hero intro, scroll reveals, header, active section ----------
function countTo(el, n) {
  if (!el) return;
  const from = parseInt(el.textContent, 10) || 0, to = n;
  if (reduceMotion?.matches || from === to) { el.textContent = String(to).padStart(2, "0"); return; }
  const t0 = performance.now(), dur = 700;
  const tick = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = String(Math.round(from + (to - from) * e)).padStart(2, "0"); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}
function initPageMotion() {
  const FX = window.MAXFX;
  const html = document.documentElement;
  // header: compact + glow after scrolling
  const top = document.querySelector(".topbar");
  const onScroll = () => top?.classList.toggle("scrolled", scrollY > 30);
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  // nav: highlight the section on screen
  const links = [...document.querySelectorAll('.topbar nav a[href^="#"]')];
  if ("IntersectionObserver" in window && links.length) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("nav-active", a.getAttribute("href") === `#${e.target.id}`));
    }), { rootMargin: "-45% 0px -50% 0px" });
    ["home", "tools", "feedback"].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
  // internal pages open/close with a portal
  document.querySelectorAll('a.brand[href="./"]').forEach((a) => a.addEventListener("click", (e) => { if (location.hash && !viewer) { e.preventDefault(); history.pushState(null, "", "./"); scrollTo({ top: 0, behavior: reduceMotion?.matches ? "auto" : "smooth" }); } }));
  if (reduceMotion?.matches || !FX) return;
  // hero intro: letters rise one by one, then copy, button, art
  const h1 = document.querySelector(".hero h1");
  if (h1 && !h1.dataset.split) {
    h1.dataset.split = "1";
    let i = 0;
    const split = (node) => [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) { const frag = document.createDocumentFragment(); for (const c of ch.textContent) { const sp = document.createElement("span"); sp.className = "char"; sp.style.setProperty("--ch", i++); sp.textContent = c; if (c === " ") sp.innerHTML = "&nbsp;"; frag.appendChild(sp); } ch.replaceWith(frag); }
      else if (ch.nodeType === 1) split(ch);
    });
    split(h1);
    h1.setAttribute("aria-label", "MAX PAGE");
  }
  html.classList.add("intro");
  setTimeout(() => html.classList.remove("intro"), 2600);
  // reveals while scrolling
  FX.reveal(document.querySelectorAll(".tools-section .section-top, .tools-section .filter-row"), { kind: "up", stagger: true, step: 90 });
  FX.reveal(document.querySelectorAll(".feedback-copy"), { kind: "left" });
  FX.reveal(document.querySelectorAll(".feedback-form"), { kind: "right", delay: 120 });
  FX.reveal(document.querySelectorAll("footer, .site-privacy, .hero-bottom-line"), { kind: "up", stagger: true, step: 80 });
  FX.reveal(document.querySelectorAll(".feedback-orbit"), { kind: "zoom" });
}

loadCatalog(); initPresence(); initAnnouncements(); initNinjaStage(); initPageMotion();

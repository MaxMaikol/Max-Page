const $ = (s) => document.querySelector(s);
const config = window.MAX_PAGE_CONFIG || {};
const backendReady = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
const db = backendReady ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
let catalog = [], selectedCategory = "Todas", favoritesOnly = false, deferredPrompt = null;
const categoryIcons = { PDF: "▤", Imágenes: "▧", Vídeo: "▶", Gaming: "🎮", Utilidades: "✦", Otros: "◇" };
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
    const { data, error } = await db.from("tools").select("id,name,description,category,path,image_url,created_at")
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
  $("#toolCount").textContent = String(list.length).padStart(2, "0");
  $("#toolGrid").innerHTML = list.map((t) => {
    const image = safeUrl(t.image_url || t.image || "");
    const icon = t.icon || categoryIcons[t.category] || "✦";
    return `<article class="tool-card" style="--glow:${esc(/^#[0-9a-f]{3,8}$/i.test(t.color || "") ? t.color : "#a855f7")}"><div class="tool-visual">${image ? (isVideoUrl(image)
      ? `<video src="${esc(image)}#t=0.1" muted loop playsinline preload="metadata" aria-label="Vista previa de ${esc(t.name)}" data-card-video onerror="this.remove()"></video>`
      : `<img src="${esc(image)}" alt="Vista previa de ${esc(t.name)}" loading="lazy" onerror="this.remove()">`) : ""}<span class="visual-fallback">${esc(icon)}</span></div><div class="tool-content"><div class="tool-heading"><h3>${esc(t.name)}</h3><span class="tool-tag">${esc(t.category || "TOOL")}</span></div><p class="tool-description">${esc(t.description || "Herramienta digital")}</p><div class="tool-bottom"><span class="tool-meta">MAX TOOL / ${esc(String(t.id).slice(0, 12).toUpperCase())}</span><div><button class="favorite ${fav.includes(t.id) ? "active" : ""}" data-fav="${esc(t.id)}" aria-label="Añadir a favoritos">${fav.includes(t.id) ? "★" : "☆"}</button> <a class="open-link" href="${esc(toolHref(t))}" data-direct="${esc(directUrl(t))}">ABRIR TOOL <span>↗</span></a></div></div></div></article>`;
  }).join("");
  $("#emptyState").classList.toggle("hidden", list.length > 0);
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
function closeViewer() {
  if (!viewer) return;
  viewer.remove(); viewer = null; viewerFrame = null; viewerToolId = null;
  document.body.style.overflow = "";
}
// Close button / Escape: step back in history if we pushed the tool, so Back and Close behave the same.
function requestCloseViewer() {
  if (history.state && history.state.maxTool) { history.back(); return; }
  closeViewer();
  if (location.hash.startsWith("#tool=")) history.replaceState(null, "", location.pathname + location.search);
}
async function openViewer(tool) {
  closeViewer();
  let markReady; viewerReady = new Promise((res) => { markReady = res; });
  const direct = directUrl(tool);
  viewer = document.createElement("div");
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-label", tool.name);
  viewer.style.cssText = "position:fixed;inset:0;z-index:9999;background:#080611;display:flex;flex-direction:column";
  viewer.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;border-bottom:1px solid rgba(195,138,255,.35);color:#fff;font:600 14px system-ui"><span>${esc(tool.name)}</span><span style="display:flex;gap:8px;align-items:center">${direct ? `<a href="${esc(direct)}" target="_blank" rel="noopener" style="color:#d9b8ff;font:9px var(--mono,monospace);letter-spacing:1px;text-decoration:none;border:1px solid #a855f755;padding:8px 10px;border-radius:4px">PESTAÑA NUEVA ↗</a>` : ""}<button type="button" class="send-button" data-close-viewer>CERRAR ✕</button></span></div><div data-viewer-body style="flex:1;display:grid;place-items:center;color:#c9b8ff;font:14px system-ui">Cargando herramienta…</div>`;
  document.body.appendChild(viewer);
  document.body.style.overflow = "hidden";
  viewer.querySelector("[data-close-viewer]").onclick = requestCloseViewer;
  viewer.querySelector("[data-close-viewer]").focus();
  if (direct) {
    // A tool hosted in this same repository: load its page directly (same site, works like visiting it).
    const frame = document.createElement("iframe");
    frame.title = tool.name;
    frame.allow = "clipboard-read; clipboard-write; fullscreen";
    frame.style.cssText = "width:100%;height:100%;border:0;background:#080611";
    frame.addEventListener("load", () => markReady(), { once: true });
    frame.src = direct;
    viewerFrame = null; viewerToolId = null;
    const body = viewer.querySelector("[data-viewer-body]");
    body.textContent = ""; body.style.display = "block"; body.appendChild(frame);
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
    body.textContent = ""; body.style.display = "block"; body.appendChild(frame);
  } catch (error) {
    console.error("MAX PAGE viewer:", error);
    if (viewer) viewer.querySelector("[data-viewer-body]").textContent = "No se pudo abrir la herramienta. Inténtalo más tarde.";
    markReady();
  }
}
let viewerToolIdOpen = null;
function openToolFromHash() {
  const m = location.hash.match(/^#tool=(.+)$/);
  if (!m) { closeViewer(); viewerToolIdOpen = null; return; }
  const id = decodeURIComponent(m[1]);
  if (viewer && viewerToolIdOpen === id) return;
  const tool = catalog.find((t) => t.id === id && toolHref(t).startsWith("#tool="));
  if (tool) { viewerToolIdOpen = id; openViewer(tool); }
}
window.addEventListener("hashchange", openToolFromHash);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && viewer) requestCloseViewer(); });

// ---------- visitors online ----------
// Each tab registers its visit on the server (IP and place are read there, never from the browser),
// then joins the live presence channel with that visit id so the admin can see who is online.
async function registerVisit() {
  let id = null;
  try { id = sessionStorage.getItem("maxpage-visit"); } catch { /* ignore */ }
  try {
    let timezone = "";
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* ignore */ }
    const { data, error } = await db.functions.invoke("visit", {
      body: { visit_id: id, client: { timezone, language: navigator.language || "", screen: `${screen.width}x${screen.height}`, page: location.pathname } },
    });
    if (!error && data?.visit_id) {
      id = data.visit_id;
      try { sessionStorage.setItem("maxpage-visit", id); } catch { /* ignore */ }
    }
  } catch (error) { console.warn("MAX PAGE visit:", error); }
  return id;
}
async function initPresence() {
  const out = $("#onlineCount");
  if (!db) { out.textContent = "—"; return; }
  const visit = await registerVisit();
  const channel = db.channel("max-page-presence", { config: { presence: { key: crypto.randomUUID() } } });
  channel.on("presence", { event: "sync" }, () => { out.textContent = String(Object.keys(channel.presenceState()).length); });
  channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") await channel.track({ online_at: new Date().toISOString(), visit });
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { console.warn("Presence unavailable:", status); out.textContent = "—"; }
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
  } catch (error) {
    console.error(error);
    status.textContent = error?.code === "P0001" && error.message ? error.message.toUpperCase() : "NO SE PUDO ENVIAR · INTÉNTALO MÁS TARDE";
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
function initClickFx() {
  if (reduceMotion?.matches) return;
  const cv = document.createElement("canvas");
  cv.className = "fx-canvas"; cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  const g = cv.getContext("2d");
  const COLORS = ["#f2aaff", "#c084fc", "#e879f9", "#a855f7", "#fbe8ff"];
  const parts = [], rings = [];
  let W = 0, H = 0, raf = 0;
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); window.addEventListener("resize", size);
  function star(x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .4 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath(); g.fill();
  }
  function step() {
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life++;
      const k = r.life / r.dur, e = 1 - Math.pow(1 - k, 3);
      if (k >= 1) { rings.splice(i, 1); continue; }
      g.globalAlpha = (1 - k) * .9; g.strokeStyle = "#e9c6ff"; g.lineWidth = 2.5 * (1 - k) + .5;
      g.beginPath(); g.arc(r.x, r.y, 4 + r.max * e, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = (1 - k) * .45; g.strokeStyle = "#e879f9"; g.lineWidth = 1;
      g.beginPath(); g.arc(r.x, r.y, 2 + r.max * .6 * e, 0, Math.PI * 2); g.stroke();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life++;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx *= .93; p.vy = p.vy * .93 + .12; p.x += p.vx; p.y += p.vy;
      const a = 1 - p.life / p.max;
      g.globalAlpha = a; g.fillStyle = p.c;
      if (p.kind === "star") star(p.x, p.y, p.size * (0.6 + a * .6));
      else if (p.kind === "shard") { const s = Math.max(1, Math.round(p.size)); g.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
      else { const rr = p.size * 3; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr); gr.addColorStop(0, p.c); gr.addColorStop(1, "rgba(168,85,247,0)"); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rr, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    raf = parts.length || rings.length ? requestAnimationFrame(step) : 0;
  }
  window.maxBurst = (x, y, o = {}) => {
    const n = o.count || 16, pw = o.power || 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (1.8 + Math.random() * 4.5) * pw;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2 * pw, life: 0, max: 26 + Math.random() * 26,
        size: (o.stars ? 4 : 1.5) + Math.random() * (o.stars ? 3 : 2.5), c: COLORS[(Math.random() * COLORS.length) | 0],
        kind: o.stars ? (Math.random() < .7 ? "star" : "ember") : (Math.random() < .55 ? "shard" : "ember") });
    }
    rings.push({ x, y, max: (o.ring || 42) * pw, life: 0, dur: 24 });
    if (!raf) raf = requestAnimationFrame(step);
  };
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const el = e.target.closest("a, button, summary, label, .category-chip, .tool-card, [role=button]");
    if (!el || el.closest("[data-fav]")) return;
    window.maxBurst(e.clientX, e.clientY, { count: el.closest(".tool-card") ? 22 : 14, power: el.closest(".tool-card") ? 1.15 : 1 });
  }, { passive: true });
}

let launching = false;
function launchTool(card, link, e) {
  const href = link.getAttribute("href") || "";
  if (!href || href === "#" || launching) return;
  const inViewer = href.startsWith("#tool=");
  const toolId = inViewer ? decodeURIComponent(href.slice(6)) : null;
  const tool = toolId ? catalog.find((t) => t.id === toolId) : null;
  const go = () => {
    if (inViewer && tool) { history.pushState({ maxTool: toolId }, "", href); viewerToolIdOpen = toolId; openViewer(tool); }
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

loadCatalog(); initPresence(); initAnnouncements(); initNinjaStage(); initClickFx();

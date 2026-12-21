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
function toolHref(t) {
  return isUploadedTool(t) ? `#tool=${encodeURIComponent(t.id)}` : (safeUrl(t.path) || "#");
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
      : `<img src="${esc(image)}" alt="Vista previa de ${esc(t.name)}" loading="lazy" onerror="this.remove()">`) : ""}<span class="visual-fallback">${esc(icon)}</span></div><div class="tool-content"><div class="tool-heading"><h3>${esc(t.name)}</h3><span class="tool-tag">${esc(t.category || "TOOL")}</span></div><p class="tool-description">${esc(t.description || "Herramienta digital")}</p><div class="tool-bottom"><span class="tool-meta">MAX TOOL / ${esc(String(t.id).slice(0, 12).toUpperCase())}</span><div><button class="favorite ${fav.includes(t.id) ? "active" : ""}" data-fav="${esc(t.id)}" aria-label="Añadir a favoritos">${fav.includes(t.id) ? "★" : "☆"}</button> <a class="open-link" href="${esc(toolHref(t))}">ABRIR TOOL <span>↗</span></a></div></div></div></article>`;
  }).join("");
  $("#emptyState").classList.toggle("hidden", list.length > 0);
  watchCardVideos();
  document.querySelectorAll("[data-fav]").forEach((b) => b.onclick = () => {
    let a = readFavorites();
    a = a.includes(b.dataset.fav) ? a.filter((x) => x !== b.dataset.fav) : [...a, b.dataset.fav];
    localStorage.setItem("maxpage-favorites", JSON.stringify(a));
    renderTools();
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
let viewerFrame = null, viewerToolId = null;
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
  if (location.hash.startsWith("#tool=")) history.replaceState(null, "", location.pathname + location.search);
}
async function openViewer(tool) {
  closeViewer();
  viewer = document.createElement("div");
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-label", tool.name);
  viewer.style.cssText = "position:fixed;inset:0;z-index:9999;background:#080611;display:flex;flex-direction:column";
  viewer.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;border-bottom:1px solid rgba(195,138,255,.35);color:#fff;font:600 14px system-ui"><span>${esc(tool.name)}</span><button type="button" class="send-button" data-close-viewer>CERRAR ✕</button></div><div data-viewer-body style="flex:1;display:grid;place-items:center;color:#c9b8ff;font:14px system-ui">Cargando herramienta…</div>`;
  document.body.appendChild(viewer);
  document.body.style.overflow = "hidden";
  viewer.querySelector("[data-close-viewer]").onclick = closeViewer;
  viewer.querySelector("[data-close-viewer]").focus();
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
    frame.srcdoc = withStoreShim(html, tool.id);
    const body = viewer.querySelector("[data-viewer-body]");
    body.textContent = ""; body.style.display = "block"; body.appendChild(frame);
  } catch (error) {
    console.error("MAX PAGE viewer:", error);
    if (viewer) viewer.querySelector("[data-viewer-body]").textContent = "No se pudo abrir la herramienta. Inténtalo más tarde.";
  }
}
function openToolFromHash() {
  const m = location.hash.match(/^#tool=(.+)$/);
  if (!m) { closeViewer(); return; }
  const id = decodeURIComponent(m[1]);
  const tool = catalog.find((t) => t.id === id && isUploadedTool(t));
  if (tool) openViewer(tool);
}
window.addEventListener("hashchange", openToolFromHash);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeViewer(); });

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

loadCatalog(); initPresence(); initAnnouncements(); initNinjaStage();

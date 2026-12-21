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
let viewer = null;
function closeViewer() {
  if (!viewer) return;
  viewer.remove(); viewer = null;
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
    frame.srcdoc = html;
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
function initPresence() {
  const out = $("#onlineCount");
  if (!db) { out.textContent = "—"; return; }
  const channel = db.channel("max-page-presence", { config: { presence: { key: crypto.randomUUID() } } });
  channel.on("presence", { event: "sync" }, () => { out.textContent = String(Object.keys(channel.presenceState()).length); });
  channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") await channel.track({ online_at: new Date().toISOString() });
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") { console.warn("Presence unavailable:", status); out.textContent = "—"; }
  });
  window.addEventListener("pagehide", () => db.removeChannel(channel), { once: true });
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
loadCatalog(); initPresence();

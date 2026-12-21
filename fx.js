/* MAX PAGE · shared motion layer (public page + admin): click sparks, scroll reveals and
   portal transitions between pages. Everything is skipped for prefers-reduced-motion. */
(() => {
  const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const FX = (window.MAXFX = { reduce });

  /* ---------- sparks + shockwave at the click point ---------- */
  const COLORS = ["#f2aaff", "#c084fc", "#e879f9", "#a855f7", "#fbe8ff"];
  let cv = null, g = null, W = 0, H = 0, raf = 0;
  const parts = [], rings = [];
  function ensureCanvas() {
    if (cv) return;
    cv = document.createElement("canvas");
    cv.className = "fx-canvas"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    g = cv.getContext("2d");
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size(); window.addEventListener("resize", size);
  }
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
      g.globalAlpha = (1 - k) * .9; g.strokeStyle = r.color || "#e9c6ff"; g.lineWidth = 2.5 * (1 - k) + .5;
      g.beginPath(); g.arc(r.x, r.y, 4 + r.max * e, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = (1 - k) * .45; g.strokeStyle = r.color2 || "#e879f9"; g.lineWidth = 1;
      g.beginPath(); g.arc(r.x, r.y, 2 + r.max * .6 * e, 0, Math.PI * 2); g.stroke();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life++;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx *= .93; p.vy = p.vy * .93 + .12; p.x += p.vx; p.y += p.vy;
      const a = 1 - p.life / p.max;
      g.globalAlpha = a; g.fillStyle = p.c;
      if (p.kind === "star") star(p.x, p.y, p.size * (.6 + a * .6));
      else if (p.kind === "shard") { const s = Math.max(1, Math.round(p.size)); g.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
      else { const rr = p.size * 3, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr); gr.addColorStop(0, p.c); gr.addColorStop(1, "rgba(168,85,247,0)"); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rr, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    raf = parts.length || rings.length ? requestAnimationFrame(step) : 0;
  }
  window.maxBurst = FX.burst = (x, y, o = {}) => {
    if (reduce) return;
    ensureCanvas();
    const n = o.count || 16, pw = o.power || 1, palette = o.colors || COLORS;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (1.8 + Math.random() * 4.5) * pw;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2 * pw, life: 0, max: 26 + Math.random() * 26,
        size: (o.stars ? 4 : 1.5) + Math.random() * (o.stars ? 3 : 2.5), c: palette[(Math.random() * palette.length) | 0],
        kind: o.stars ? (Math.random() < .7 ? "star" : "ember") : (Math.random() < .55 ? "shard" : "ember") });
    }
    rings.push({ x, y, max: (o.ring || 42) * pw, life: 0, dur: 24, color: o.ringColor, color2: o.ringColor2 });
    if (!raf) raf = requestAnimationFrame(step);
  };
  FX.burstAt = (el, o) => { if (!el) return; const r = el.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, o); };
  if (!reduce) {
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const el = e.target.closest("a, button, summary, label, select, .category-chip, .tool-card, .media-item, [role=button]");
      if (!el || el.closest("[data-fav]") || el.closest("[data-nofx]")) return;
      const big = !!el.closest(".tool-card");
      FX.burst(e.clientX, e.clientY, { count: big ? 22 : 14, power: big ? 1.15 : 1 });
    }, { passive: true });
  }

  /* ---------- reveal on scroll ---------- */
  const io = !reduce && "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { threshold: .12, rootMargin: "0px 0px -6% 0px" })
    : null;
  // FX.reveal(elements, { kind: "up" | "left" | "right" | "zoom" | "blur", stagger: true, step: 70 })
  FX.reveal = (els, o = {}) => {
    [...els].forEach((el, i) => {
      if (!el || el.classList.contains("is-in")) return;
      el.dataset.reveal = o.kind || el.dataset.reveal || "up";
      el.style.setProperty("--rd", `${(o.delay || 0) + (o.stagger ? i * (o.step || 70) : 0)}ms`);
      if (!io) el.classList.add("is-in"); else io.observe(el);
    });
  };

  /* ---------- portal (same visual language as the tool launch) ---------- */
  function buildPortal({ x = innerWidth / 2, y = innerHeight / 2, title = "MAX PAGE", sub = "VOLVIENDO AL INICIO", icon = "M", still = false } = {}) {
    const ov = document.createElement("div");
    ov.className = "warp warp-return" + (still ? " warp-static" : "");
    ov.setAttribute("aria-hidden", "true");
    ov.style.setProperty("--x", `${x}px`); ov.style.setProperty("--y", `${y}px`);
    ov.innerHTML = '<div class="warp-portal"><div class="warp-rays"></div><div class="warp-ring"></div><div class="warp-ring r2"></div><div class="warp-core"><span class="warp-icon warp-logo"></span><strong class="warp-name"></strong><small></small><i class="warp-bar"></i></div></div>' + (still ? "" : '<span class="warp-slash s1"></span><span class="warp-slash s2"></span>');
    ov.querySelector(".warp-icon").textContent = icon;
    const nm = ov.querySelector(".warp-name"); nm.textContent = title; nm.dataset.text = title;
    ov.querySelector("small").textContent = sub;
    document.body.appendChild(ov);
    return ov;
  }
  FX.portal = buildPortal;
  // Cover the screen with a portal; resolves once the screen is covered. close() reveals again.
  FX.cover = (opts = {}) => {
    if (reduce) return { covered: Promise.resolve(), close: () => {} };
    const ov = buildPortal(opts);
    const covered = new Promise((r) => setTimeout(r, opts.hold || 780));
    return { covered, el: ov, close: () => { ov.classList.add("warp-out"); setTimeout(() => ov.remove(), 520); } };
  };
  // Navigate to another page of the site with a portal; the next page closes it on arrival.
  FX.goTo = (url, e, opts = {}) => {
    const x = e && e.clientX ? e.clientX : innerWidth / 2, y = e && e.clientY ? e.clientY : innerHeight / 2;
    try { sessionStorage.setItem("maxpage-arrive", JSON.stringify({ t: Date.now(), title: opts.arriveTitle || "MAX PAGE", sub: opts.arriveSub || "BIENVENIDO DE VUELTA", icon: opts.icon || "M" })); } catch { /* ignore */ }
    if (reduce) { location.assign(url); return; }
    FX.burst(x, y, { count: 34, power: 1.5, ring: 64 });
    buildPortal({ x, y, title: opts.title || "MAX PAGE", sub: opts.sub || "VOLVIENDO AL INICIO", icon: opts.icon || "M" });
    setTimeout(() => location.assign(url), 880);
  };

  /* ---------- arrival: close the portal the previous page opened ---------- */
  function arrive() {
    let data = null;
    try { data = JSON.parse(sessionStorage.getItem("maxpage-arrive") || "null"); sessionStorage.removeItem("maxpage-arrive"); } catch { /* ignore */ }
    const html = document.documentElement;
    if (!data || Date.now() - data.t > 8000 || reduce) { html.classList.remove("maxfx-arriving"); return; }
    const ov = buildPortal({ title: data.title, sub: data.sub, icon: data.icon, still: true });
    html.classList.remove("maxfx-arriving");
    const done = () => setTimeout(() => { ov.classList.add("warp-out"); setTimeout(() => ov.remove(), 520); }, 380);
    if (document.readyState === "complete") done(); else window.addEventListener("load", done, { once: true });
    setTimeout(() => ov.isConnected && (ov.classList.add("warp-out"), setTimeout(() => ov.remove(), 520)), 4000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrive, { once: true }); else arrive();
  window.addEventListener("pageshow", (e) => { if (e.persisted) document.querySelectorAll(".warp, .horror").forEach((n) => n.remove()); });
})();

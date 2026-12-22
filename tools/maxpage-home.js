/* MAX PAGE: a way back to the home page from every tool, with the portal animation.
   - Inside the MAX PAGE viewer: links to MAX PAGE close the viewer (instead of loading the home page inside the tool).
   - Opened on its own: links to MAX PAGE play the portal; tools without such a link get a floating "← MAX PAGE" button.
   External file on purpose, so tools with a strict Content-Security-Policy (no inline scripts) can use it too. */
(function () {
  if (window.__maxpageHome) return;
  window.__maxpageHome = true;
  var HOME = new URL("../../", location.href).href;
  var framed = window.top !== window;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A Username is needed to use the tools. Opened on its own without one: go to MAX PAGE, which asks for it
  // and then opens this same tool. (Inside the MAX PAGE viewer the Username was already asked for.)
  if (!framed) {
    var hasUser = true;
    try {
      var u = JSON.parse(localStorage.getItem("maxpage-user") || "null");
      hasUser = !!(u && u.id && u.token && u.username && u.seen && Date.now() - u.seen <= 30 * 86400000);
    } catch (e) { hasUser = true; /* storage blocked: never lock the tool */ }
    var m = location.pathname.match(/\/tools\/([^\/]+)\//);
    if (!hasUser && m) {
      document.documentElement.style.visibility = "hidden";
      location.replace(HOME + "#tool=" + encodeURIComponent(m[1]));
      return;
    }
  }

  function isHomeLink(a) {
    if (!a || !a.getAttribute("href")) return false;
    var u = String(a.href || "").replace(/[?#].*$/, "");
    return u === HOME || u === HOME + "index.html" || /^https:\/\/maxmaikol\.github\.io\/Max-Page\/?(index\.html)?$/i.test(u);
  }

  function viewerHome(x, y) {
    try {
      if (framed && typeof window.top.maxReturnHome === "function") { window.top.maxReturnHome(window, x, y); return true; }
    } catch (e) { /* not MAX PAGE, or another origin */ }
    return false;
  }

  function go(e) {
    var x = (e && e.clientX) || innerWidth / 2, y = (e && e.clientY) || 30;
    if (framed) { if (viewerHome(x, y)) return; } // the MAX PAGE viewer asks about unsaved work itself
    var unsaved = false;
    try { unsaved = typeof window.maxpageUnsaved === "function" && window.maxpageUnsaved(); } catch (_) {}
    if (unsaved && !confirm("Tienes cambios sin guardar. Si sales ahora se perderán. ¿Salir igualmente?")) return;
    // leaving on purpose: no second warning from the page itself
    window.maxpageUnsaved = function () { return false; };
    try { sessionStorage.setItem("maxpage-arrive", JSON.stringify({ t: Date.now(), title: "MAX PAGE", sub: "BIENVENIDO DE VUELTA", icon: "M" })); } catch (_) {}
    var nav = function () { try { (framed ? window.top : window).location.href = HOME; } catch (_) { location.href = HOME; } };
    if (reduce) { nav(); return; }
    var p = document.createElement("div");
    p.className = "maxpage-portal";
    p.setAttribute("aria-hidden", "true");
    p.style.setProperty("--x", x + "px");
    p.style.setProperty("--y", y + "px");
    document.body.appendChild(p);
    setTimeout(nav, 720);
  }

  var css = ".maxpage-home{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;display:inline-flex;align-items:center;gap:7px;padding:7px 12px 7px 7px;border-radius:999px;background:linear-gradient(135deg,#2c1748f0,#120b20f0);border:1px solid #c084fc99;color:#f2e8ff;font:700 10px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:1.4px;text-decoration:none;box-shadow:0 8px 24px #0009,0 0 18px #a855f766;direction:ltr;transition:box-shadow .25s,border-color .25s,transform .25s;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);animation:mpIn .6s .4s cubic-bezier(.2,.9,.3,1.3) both}"
    + ".maxpage-home:hover{border-color:#f0abfc;box-shadow:0 8px 24px #0009,0 0 28px #d946ef99;transform:translateX(-50%) translateY(1px)}"
    + ".maxpage-home i{display:grid;place-items:center;width:20px;height:20px;border-radius:6px;background:linear-gradient(145deg,#c084fc,#6d28d9);color:#fff;font:900 11px system-ui,sans-serif;font-style:normal}"
    + "@keyframes mpIn{from{opacity:0;translate:0 -14px}}"
    + ".maxpage-portal{position:fixed;inset:0;z-index:2147483001;background:radial-gradient(circle at var(--x) var(--y),#3a1466,#170a2b 40%,#06030c 80%);clip-path:circle(0 at var(--x) var(--y));animation:mpOpen .72s cubic-bezier(.75,0,.2,1) forwards}"
    + "@keyframes mpOpen{to{clip-path:circle(150vmax at var(--x) var(--y))}}"
    + "@media(max-width:700px){.maxpage-home{left:10px;top:auto;bottom:calc(96px + env(safe-area-inset-bottom));transform:none;padding:6px;gap:4px;font-size:0;letter-spacing:0}.maxpage-home:hover{transform:none}.maxpage-home span{font-size:13px;padding-left:2px}.maxpage-home{opacity:.82}.maxpage-home.mp-typing{opacity:0;pointer-events:none;translate:-70px 0}}"
    + ".maxpage-home{transition:box-shadow .25s,border-color .25s,transform .25s,opacity .25s,translate .3s}"
    + "@media(prefers-reduced-motion:reduce){.maxpage-home{animation:none}}";

  // Any link to MAX PAGE (the tool's own one or our button) goes home with the animation.
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!isHomeLink(a) || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(e);
  }, true);

  function setup() {
    var st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    if (framed) return; // the MAX PAGE viewer already has its own "← INICIO" button
    var hasOwn = function () {
      return Array.prototype.some.call(document.querySelectorAll("a"), function (a) { return isHomeLink(a) && !a.classList.contains("maxpage-home"); });
    };
    if (hasOwn()) return;
    var b = document.createElement("a");
    b.href = HOME;
    b.className = "maxpage-home";
    b.setAttribute("aria-label", "Volver al inicio de MAX PAGE");
    b.innerHTML = '<span aria-hidden="true">\u2190</span><i aria-hidden="true">M</i>MAX PAGE';
    document.body.appendChild(b);
    // While the visitor is typing in a field (phone keyboard open), slide the button out of the way.
    var typing = function () {
      var el = document.activeElement;
      b.classList.toggle("mp-typing", !!el && el !== b && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!(el && el.isContentEditable));
    };
    document.addEventListener("focusin", typing);
    document.addEventListener("focusout", function () { setTimeout(typing, 0); });
    // Tools that draw their own "MAX PAGE" link after loading: once it shows up, our button is not needed.
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { if (hasOwn()) { b.remove(); mo.disconnect(); } });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 15000);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setup();
})();

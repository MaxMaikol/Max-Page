const $=s=>document.querySelector(s);
let catalog=[], selectedCategory="Todas", favoritesOnly=false, deferredPrompt=null;
const categoryIcons={"PDF":"▤","Imágenes":"▧","Vídeo":"▶","Gaming":"🎮","Utilidades":"✦","Otros":"◇"};
async function loadCatalog(){
  const emptyTitle=$("#emptyState h3"), emptyMessage=$("#emptyState p");
  try {
    const r=await fetch("./data/tools.json", {cache:"no-store"});
    if(!r.ok) throw new Error(`No se pudo cargar data/tools.json (HTTP ${r.status})`);
    const data=await r.json();
    if(!Array.isArray(data)) throw new Error("data/tools.json debe contener una lista JSON");
    catalog=data;
    emptyTitle.textContent="No encontramos herramientas";
    emptyMessage.textContent="Prueba otra búsqueda o añade herramientas desde Administración.";
  } catch(e) {
    console.error("MAX Page: error cargando el catálogo:", e);
    catalog=[];
    emptyTitle.textContent="No se pudo cargar el catálogo";
    emptyMessage.textContent="Revisa que data/tools.json exista en GitHub y contenga JSON válido. Abre la consola del navegador para ver el error.";
  }
  renderCategories();renderTools();
}
function renderCategories(){const cats=["Todas",...new Set(catalog.map(t=>t.category||"Otros"))];$("#categoryList").innerHTML=cats.map(c=>`<button class="category-chip ${selectedCategory===c?"active":""}" data-category="${esc(c)}">${categoryIcons[c]||"✦"} &nbsp;${esc(c)}</button>`).join("");document.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{selectedCategory=b.dataset.category;renderCategories();renderTools()})}
function renderTools(){const q=$("#searchInput").value.toLowerCase().trim();const fav=JSON.parse(localStorage.getItem("maxpage-favorites")||"[]");let list=catalog.filter(t=>(selectedCategory==="Todas"||t.category===selectedCategory)&&(!favoritesOnly||fav.includes(t.id))&&(`${t.name} ${t.description} ${t.category} ${t.tags||""}`).toLowerCase().includes(q));$("#toolCount").textContent=`${catalog.length} herramientas`;$("#listingTitle").textContent=favoritesOnly?"Tus favoritos":selectedCategory==="Todas"?"Todas las herramientas":selectedCategory;$("#toolGrid").innerHTML=list.map(t=>`<article class="tool-card glass" style="--glow:${esc(t.color||"#8b5cf6")}"><div class="tool-top"><div class="tool-icon">${esc(t.icon||"✦")}</div><button class="favorite ${fav.includes(t.id)?"active":""}" data-fav="${esc(t.id)}" aria-label="Favorito">${fav.includes(t.id)?"★":"☆"}</button></div><h3>${esc(t.name)}</h3><p>${esc(t.description||"Herramienta digital")}</p><div class="tool-bottom"><span class="tag">${esc(t.category||"Otros")}</span><a class="open-link" href="${esc(t.path)}">ABRIR ↗</a></div></article>`).join("");$("#emptyState").classList.toggle("hidden",list.length!==0);document.querySelectorAll("[data-fav]").forEach(b=>b.onclick=()=>{let a=JSON.parse(localStorage.getItem("maxpage-favorites")||"[]");a=a.includes(b.dataset.fav)?a.filter(x=>x!==b.dataset.fav):[...a,b.dataset.fav];localStorage.setItem("maxpage-favorites",JSON.stringify(a));renderTools()})}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("#searchInput").addEventListener("input",renderTools);$("#favoritesToggle").onclick=()=>{favoritesOnly=!favoritesOnly;$("#favoritesToggle").textContent=favoritesOnly?"☆ Ver todas":"☆ Favoritos";renderTools()};$("#allCategories").onclick=()=>{selectedCategory="Todas";renderCategories();renderTools()};
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").classList.remove("hidden")});$("#installBtn").onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").classList.add("hidden")}};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
loadCatalog();

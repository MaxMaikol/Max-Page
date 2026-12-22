/* MAX PAGE admin: login through the admin-guard function, admin check, tools, comments,
   visitors online and private letters about access attempts. */
(() => {
  const $ = (s) => document.querySelector(s);
  const TRAP_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const MAX_HTML_BYTES = 10 * 1024 * 1024;
  const FAIL_LABELS = {
    wrong_password: '🔑 Contraseña incorrecta',
    blocked: '⛔ Intento estando bloqueado (enviado a la trampa)',
    not_admin: '🚨 Cuenta que no es admin (enviada a la trampa)',
    admin_ok: '✅ Acceso correcto del admin',
  };

  const loginPanel = $('#loginPanel');
  const dashboard = $('#dashboard');
  const loginForm = $('#loginForm');
  const loginStatus = $('#loginStatus');
  const config = window.MAX_PAGE_CONFIG || {};
  let supabase = null;
  let presenceChannel = null;
  let securityTimer = null;

  // ---------- helpers ----------
  function status(message, kind = 'info') {
    if (!loginStatus) return;
    loginStatus.textContent = message;
    loginStatus.dataset.kind = kind;
    loginStatus.style.color = kind === 'error' ? '#ff8b9a' : kind === 'success' ? '#9df5c5' : '';
  }
  function say(selector, message, kind = 'info') {
    const el = $(selector);
    if (!el) return;
    el.textContent = message;
    el.style.color = kind === 'error' ? '#ff8b9a' : kind === 'success' ? '#9df5c5' : '';
  }
  const FX = window.MAXFX || { burst() {}, burstAt() {}, reduce: true };
  const replay = (el, cls) => { if (!el || FX.reduce) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  // Lists animate in the first time they are filled (not on every auto-refresh).
  function animateList(el) { if (!el || el.dataset.animated || FX.reduce) return; el.dataset.animated = '1'; el.classList.add('list-in'); setTimeout(() => el.classList.remove('list-in'), 1600); }
  function showLogin(message = '', kind = 'error') {
    const wasDash = dashboard && !dashboard.classList.contains('hidden');
    dashboard?.classList.add('hidden');
    loginPanel?.classList.remove('hidden');
    if (wasDash) replay(loginPanel, 'panel-in');
    if (message) status(message, kind);
  }
  function showDashboard() {
    const reveal = () => {
      loginPanel?.classList.add('hidden'); loginPanel?.classList.remove('unlock');
      dashboard?.classList.remove('hidden');
      replay(dashboard, 'dash-in');
    };
    if (loginPanel && !loginPanel.classList.contains('hidden') && !FX.reduce) {
      loginPanel.classList.add('unlock');
      FX.burstAt(loginPanel, { count: 46, power: 2, ring: 120, stars: true });
      setTimeout(reveal, 520);
    } else reveal();
  }
  function sendToTrap() {
    location.replace(TRAP_URL);
  }
  function escapeHtml(value = '') {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function readableError(error) {
    const msg = error?.message || String(error || 'Error desconocido');
    if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
    if (/email not confirmed/i.test(msg)) return 'Tu correo todavía no está confirmado (Authentication → Users).';
    if (/fetch|network/i.test(msg)) return 'No se pudo conectar con Supabase. Revisa tu conexión.';
    return msg;
  }
  function clientInfo() {
    let timezone = '';
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* ignore */ }
    return {
      timezone,
      language: navigator.language || '',
      screen: `${screen.width}x${screen.height}`,
    };
  }
  function describeDevice(ua = '') {
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Sistema desconocido';
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
      : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /curl|python|node|axios|go-http/i.test(ua) ? 'Script o bot' : 'Navegador desconocido';
    return `${browser} en ${os}`;
  }
  // Same grouping as the server: blocks count by network block (a.b.c.* for IPv4).
  function netPattern(ip = '') {
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip.split('.').slice(0, 3).join('.') + '.%';
    if (ip.includes(':')) return ip.toLowerCase().split(':').slice(0, 4).join(':') + ':%';
    return ip;
  }
  async function guard(body) {
    const { data, error } = await supabase.functions.invoke('admin-guard', { body });
    if (error) {
      let message = 'No se pudo contactar con el servidor de seguridad.';
      try { const j = await error.context?.json?.(); if (j?.message) message = j.message; } catch { /* ignore */ }
      throw new Error(message);
    }
    return data || {};
  }

  // ---------- access ----------
  async function authorizeAndOpen(session) {
    if (!session?.user) { showLogin(); return; }
    status('Verificando permisos de administrador…');
    const { data, error } = await supabase.from('admin_users').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (error) { showLogin('No se pudieron comprobar tus permisos: ' + readableError(error)); return; }
    if (!data) {
      await supabase.auth.signOut();
      sendToTrap();
      return;
    }
    showDashboard();
    status('Sesión iniciada correctamente.', 'success');
    loadComments();
    loadTools();
    loadSecurity();
    loadNotifications();
    ensureVisitorsPanel();
    ensureHistoryPanels();
    startPresence();
    loadWeek(); loadUsers();
    clearInterval(visitorsTimer);
    visitorsTimer = setInterval(renderVisitors, 30000);
    clearInterval(historyTimer);
    historyTimer = setInterval(() => { loadWeek(); loadUsers(); }, 60000);
    clearInterval(securityTimer);
    securityTimer = setInterval(loadSecurity, 60000);
  }

  // ---------- comments ----------
  async function loadComments() {
    const target = $('#commentsList');
    if (!target) return;
    target.textContent = 'Cargando comentarios…';
    const { data, error } = await supabase.from('comments').select('id,type,tool_id,message,created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (error) { target.textContent = 'No se pudieron cargar los comentarios: ' + readableError(error); return; }
    if (!data?.length) { target.textContent = 'Todavía no hay comentarios.'; return; }
    target.innerHTML = data.map((c) => `<article class="admin-item"><div class="grow"><strong>${escapeHtml(c.type || 'otro')} · ${escapeHtml(c.tool_id || 'General')}</strong><p>${escapeHtml(c.message)}</p><small>${new Date(c.created_at).toLocaleString()}</small></div><button type="button" data-comment-delete="${Number(c.id)}">Eliminar</button></article>`).join('');
    animateList(target);
    target.querySelectorAll('[data-comment-delete]').forEach((button) => button.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este comentario?')) return;
      const { error: deleteError } = await supabase.from('comments').delete().eq('id', Number(button.dataset.commentDelete));
      if (deleteError) alert('No se pudo eliminar: ' + readableError(deleteError)); else loadComments();
    }));
  }

  // ---------- tools: publish, edit, hide/show ----------
  const COVER_TYPES = /^(image\/(png|jpe?g|gif|webp|avif|svg\+xml)|video\/(mp4|webm))$/;
  const MAX_COVER_IMAGE = 5 * 1024 * 1024;   // images and animated GIFs
  const MAX_COVER_VIDEO = 15 * 1024 * 1024;  // MP4 / WebM
  const STORAGE_MARK = '/storage/v1/object/public/tools/';
  let toolsById = new Map();

  function slugify(name) {
    const base = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'tool';
    return `${base}-${Date.now().toString(36)}`;
  }
  function checkCover(file) {
    if (!file) return '';
    if (!COVER_TYPES.test(file.type)) return 'La portada debe ser una imagen (PNG, JPG, WebP, SVG), un GIF animado o un vídeo MP4/WebM.';
    const isVideo = file.type.startsWith('video/');
    const max = isVideo ? MAX_COVER_VIDEO : MAX_COVER_IMAGE;
    if (file.size > max) return `La portada supera ${max / 1024 / 1024} MB (${isVideo ? 'vídeo' : 'imagen'}).`;
    return '';
  }
  function isVideoUrl(url = '') { return /\.(mp4|webm)([?#]|$)/i.test(url); }
  // Covers can be https URLs (Supabase Storage) or paths relative to the site root (repo assets).
  function adminMediaUrl(url = '') {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//')) return '';
    return '../' + u.replace(/^\/+/, '');
  }
  function coverHtml(url, big = false) {
    const src = adminMediaUrl(url);
    const inner = !src ? 'Sin portada'
      : isVideoUrl(src) ? `<video src="${escapeHtml(src)}" muted loop autoplay playsinline preload="metadata"></video>`
      : `<img src="${escapeHtml(src)}" alt="" loading="lazy">`;
    return `<div class="admin-thumb${big ? ' big' : ''}">${inner}</div>`;
  }
  function storagePathFromUrl(url = '') {
    const i = url.indexOf(STORAGE_MARK);
    if (i < 0 || !url.startsWith(config.supabaseUrl)) return null;
    return decodeURIComponent(url.slice(i + STORAGE_MARK.length).split(/[?#]/)[0]);
  }
  async function uploadCover(file, slug) {
    const path = `covers/${slug}-${Date.now().toString(36)}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-60)}`;
    const { error } = await supabase.storage.from('tools').upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return { path, url: supabase.storage.from('tools').getPublicUrl(path).data.publicUrl };
  }
  async function checkHtml(file) {
    if (!file) return '';
    if (!/\.html?$/i.test(file.name)) return 'El archivo de la herramienta debe ser .html.';
    if (file.size > MAX_HTML_BYTES) return 'El HTML supera 10 MB.';
    const head = await file.slice(0, 8192).text();
    if (!/<(!doctype|html|head|body|script|main|div)[\s>]/i.test(head)) return 'Ese archivo no parece una página HTML.';
    return '';
  }
  async function uploadHtml(file, slug) {
    // A new file name on every update, so nobody gets an old cached copy.
    const path = `${slug}/index-${Date.now().toString(36)}.html`;
    const { error } = await supabase.storage.from('tools').upload(path, file, { contentType: 'text/html', upsert: false });
    if (error) throw error;
    return { path, url: supabase.storage.from('tools').getPublicUrl(path).data.publicUrl };
  }
  function toolOpenUrl(t) {
    return storagePathFromUrl(t.path || '') ? `../#tool=${encodeURIComponent(t.id)}` : adminMediaUrl(t.path || '');
  }
  function formatBytes(n) { return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`; }

  function categoryOptions(current) {
    const cats = [...document.querySelectorAll('#toolCategory option')].map((o) => o.value || o.textContent);
    if (current && !cats.includes(current)) cats.push(current);
    return cats.map((c) => `<option${c === current ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('');
  }

  function ensureToolsList() {
    let list = $('#toolsList');
    if (list) return list;
    const form = $('#toolForm');
    if (!form) return null;
    const wrap = document.createElement('div');
    wrap.innerHTML = '<h2 style="margin-top:28px">Herramientas</h2><p class="hint">Editar cambia nombre, descripción, categoría, portada (imagen, GIF o vídeo) y el archivo HTML de la herramienta. Ocultar la retira de la página pública sin borrarla.</p><div id="toolsList"><p class="hint">Cargando…</p></div>';
    form.after(wrap);
    return $('#toolsList');
  }
  async function loadTools() {
    const list = ensureToolsList();
    if (!list) return;
    const { data, error } = await supabase.from('tools').select('id,name,description,category,image_url,path,published,created_at')
      .order('sort_order').order('created_at');
    if (error) { list.textContent = 'No se pudieron cargar las herramientas: ' + readableError(error); return; }
    if (!data?.length) { list.textContent = 'Todavía no hay herramientas.'; return; }
    toolsById = new Map(data.map((t) => [t.id, t]));
    list.innerHTML = data.map((t) => `<article class="admin-item">${coverHtml(t.image_url)}<div class="grow"><strong>${escapeHtml(t.name)}</strong><small>${escapeHtml(t.category || 'Otros')} · ${t.published ? 'Publicada' : 'Oculta'}</small></div><div class="tool-row-actions"><a class="ghost-link" href="${escapeHtml(toolOpenUrl(t))}" target="_blank" rel="noopener">Probar ↗</a><button type="button" data-tool-edit="${escapeHtml(t.id)}">Editar</button><button type="button" data-tool-toggle="${escapeHtml(t.id)}" data-published="${t.published ? '1' : '0'}">${t.published ? 'Ocultar' : 'Publicar'}</button><button type="button" class="danger-button" data-tool-delete="${escapeHtml(t.id)}">Eliminar</button></div></article><div class="tool-editor hidden" data-editor-for="${escapeHtml(t.id)}"></div>`).join('');
    animateList(list);
    list.querySelectorAll('[data-tool-toggle]').forEach((button) => button.addEventListener('click', async () => {
      const publish = button.dataset.published !== '1';
      button.disabled = true;
      const { error: updateError } = await supabase.from('tools').update({ published: publish }).eq('id', button.dataset.toolToggle);
      if (updateError) alert('No se pudo cambiar: ' + readableError(updateError));
      loadTools();
    }));
    list.querySelectorAll('[data-tool-edit]').forEach((button) => button.addEventListener('click', () => openEditor(button.dataset.toolEdit)));
    list.querySelectorAll('[data-tool-delete]').forEach((button) => button.addEventListener('click', () => deleteTool(button.dataset.toolDelete, button)));
  }

  async function deleteTool(id, button) {
    const tool = toolsById.get(id);
    if (!tool) return;
    const inRepo = !storagePathFromUrl(tool.path || '');
    if (!confirm(`¿Eliminar “${tool.name}” para siempre?\n\nDesaparecerá de la página pública y se borrarán sus archivos subidos (HTML y portada).${inRepo ? '\nSus archivos del repositorio de GitHub se quedan como copia.' : ''}\n\nEsto no se puede deshacer.`)) return;
    button.disabled = true;
    try {
      const { data, error } = await supabase.from('tools').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No se borró: tu cuenta no tiene permiso.');
      // Remove the tool's uploaded files: every version of its HTML folder and its cover.
      const files = [];
      const htmlPath = storagePathFromUrl(tool.path || '');
      if (htmlPath && htmlPath.includes('/')) {
        const folder = htmlPath.split('/')[0];
        const { data: list } = await supabase.storage.from('tools').list(folder, { limit: 100 });
        (list || []).forEach((o) => files.push(`${folder}/${o.name}`));
      }
      const cover = storagePathFromUrl(tool.image_url || '');
      if (cover) files.push(cover);
      if (files.length) await supabase.storage.from('tools').remove(files).catch(() => {});
      say('#toolStatus', `“${tool.name}” eliminada.`, 'success');
    } catch (error) {
      alert('No se pudo eliminar: ' + readableError(error));
    }
    loadTools();
  }

  function openEditor(id) {
    const tool = toolsById.get(id);
    const box = [...document.querySelectorAll('[data-editor-for]')].find((el) => el.dataset.editorFor === id);
    if (!tool || !box) return;
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    document.querySelectorAll('[data-editor-for]').forEach((el) => { el.classList.add('hidden'); el.innerHTML = ''; });
    box.innerHTML = `<form class="tool-edit-form" novalidate>
      <label>NOMBRE<input name="name" maxlength="80" required value="${escapeHtml(tool.name)}"></label>
      <label>DESCRIPCIÓN<textarea name="description" maxlength="220" rows="3" required>${escapeHtml(tool.description || '')}</textarea></label>
      <label>CATEGORÍA<select name="category">${categoryOptions(tool.category || 'Otros')}</select></label>
      <label>PORTADA ACTUAL</label>${coverHtml(tool.image_url, true)}
      <label>NUEVA PORTADA: IMAGEN, GIF O VÍDEO (MÁX. 5 MB IMAGEN · 15 MB VÍDEO)<input name="cover" type="file" accept="image/*,video/mp4,video/webm"></label>
      <div data-cover-preview></div>
      ${tool.image_url ? '<label class="check"><input name="removeCover" type="checkbox"> QUITAR PORTADA (VOLVER AL ICONO)</label>' : ''}
      <label>ACTUALIZAR LA HERRAMIENTA: NUEVO ARCHIVO HTML (OPCIONAL · MÁX. 10 MB)<input name="html" type="file" accept=".html,.htm,text/html"></label>
      <p class="hint" data-html-info>${storagePathFromUrl(tool.path || '')
        ? 'Sustituye la versión actual. Los datos que la herramienta guarda en el navegador de cada visitante se conservan.'
        : `Ahora mismo se sirve desde el repositorio (<code>${escapeHtml(tool.path || '')}</code>). Si subes un HTML nuevo, pasará a servirse desde Supabase y se abrirá en el visor seguro de la página. El archivo del repositorio queda como copia.`}</p>
      <div class="form-actions"><button class="send-button" type="submit">GUARDAR CAMBIOS ↗</button><button class="ghost-button" type="button" data-cancel>CANCELAR</button></div>
      <p class="hint" data-edit-status></p>
    </form>`;
    box.classList.remove('hidden');
    const form = box.querySelector('form');
    const field = (n) => form.elements.namedItem(n);
    const statusEl = form.querySelector('[data-edit-status]');
    const setStatus = (msg, kind = 'info') => { statusEl.textContent = msg; statusEl.style.color = kind === 'error' ? '#ff8b9a' : kind === 'success' ? '#9df5c5' : ''; };
    let previewUrl = null;

    field('cover').addEventListener('change', () => {
      const file = field('cover').files[0];
      const preview = form.querySelector('[data-cover-preview]');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null; preview.innerHTML = '';
      if (!file) return;
      const problem = checkCover(file);
      if (problem) { setStatus(problem, 'error'); field('cover').value = ''; return; }
      setStatus('');
      previewUrl = URL.createObjectURL(file);
      preview.innerHTML = `<label>VISTA PREVIA</label><div class="admin-thumb big">${file.type.startsWith('video/')
        ? `<video src="${previewUrl}" muted loop autoplay playsinline></video>` : `<img src="${previewUrl}" alt="">`}</div>`;
      if (field('removeCover')) field('removeCover').checked = false;
    });
    field('html').addEventListener('change', async () => {
      const file = field('html').files[0];
      if (!file) return setStatus('');
      const problem = await checkHtml(file);
      if (problem) { setStatus(problem, 'error'); field('html').value = ''; return; }
      setStatus(`Nuevo HTML listo: ${file.name} (${formatBytes(file.size)}). Se aplicará al guardar.`);
    });
    form.querySelector('[data-cancel]').addEventListener('click', () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      box.classList.add('hidden'); box.innerHTML = '';
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = field('name').value.trim();
      const description = field('description').value.trim();
      const category = field('category').value;
      const file = field('cover').files[0];
      const removeCover = Boolean(field('removeCover')?.checked) && !file;
      const htmlFile = field('html').files[0];
      if (name.length < 2 || name.length > 80) return setStatus('El nombre debe tener entre 2 y 80 caracteres.', 'error');
      if (description.length < 5 || description.length > 220) return setStatus('La descripción debe tener entre 5 y 220 caracteres.', 'error');
      const problem = checkCover(file) || await checkHtml(htmlFile);
      if (problem) return setStatus(problem, 'error');
      if (htmlFile && !confirm(`¿Actualizar “${tool.name}” con ${htmlFile.name}? Los visitantes verán la nueva versión al abrirla.`)) return;

      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      let uploaded = null, uploadedHtml = null;
      try {
        let imageUrl = tool.image_url;
        let path = tool.path;
        if (htmlFile) {
          setStatus(`Subiendo ${htmlFile.name} (${formatBytes(htmlFile.size)})…`);
          uploadedHtml = await uploadHtml(htmlFile, id);
          path = uploadedHtml.url;
        }
        if (file) {
          setStatus(file.type.startsWith('video/') ? 'Subiendo vídeo…' : 'Subiendo portada…');
          uploaded = await uploadCover(file, id);
          imageUrl = uploaded.url;
        } else if (removeCover) {
          imageUrl = null;
        }
        setStatus('Guardando cambios…');
        const { data, error } = await supabase.from('tools')
          .update({ name, description, category, image_url: imageUrl, path }).eq('id', id).select('id');
        if (error) throw error;
        if (!data?.length) throw new Error('No se guardó: tu cuenta no tiene permiso para editar esta herramienta.');

        // Remove the previous cover from Storage when it was replaced or removed (repo assets are left alone).
        const oldPath = imageUrl !== tool.image_url ? storagePathFromUrl(tool.image_url || '') : null;
        if (oldPath) await supabase.storage.from('tools').remove([oldPath]).catch(() => {});
        // Same for the previous HTML version (a repo file stays where it is).
        const oldHtml = path !== tool.path ? storagePathFromUrl(tool.path || '') : null;
        if (oldHtml) await supabase.storage.from('tools').remove([oldHtml]).catch(() => {});

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        say('#toolStatus', htmlFile ? `“${name}” actualizada con el nuevo HTML.` : `“${name}” actualizada.`, 'success');
        FX.burstAt(button, { count: 30, power: 1.3, stars: true, ring: 56 });
        loadTools();
      } catch (error) {
        console.error(error);
        const cleanup = [uploaded?.path, uploadedHtml?.path].filter(Boolean);
        if (cleanup.length) await supabase.storage.from('tools').remove(cleanup).catch(() => {});
        setStatus('Error al guardar: ' + readableError(error), 'error');
        button.disabled = false;
      }
    });
    field('name').focus();
  }

  $('#toolForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = $('#toolName')?.value.trim() || '';
    const description = $('#toolDescription')?.value.trim() || '';
    const category = $('#toolCategory')?.value || 'Otros';
    const html = $('#toolFile')?.files?.[0];
    const image = $('#toolImage')?.files?.[0];
    const button = event.target.querySelector('button[type="submit"]');

    if (name.length < 2 || name.length > 80) return say('#toolStatus', 'El nombre debe tener entre 2 y 80 caracteres.', 'error');
    if (description.length < 5 || description.length > 220) return say('#toolStatus', 'La descripción debe tener entre 5 y 220 caracteres.', 'error');
    if (!html) return say('#toolStatus', 'Elige el archivo HTML de la herramienta.', 'error');
    if (!/\.html?$/i.test(html.name)) return say('#toolStatus', 'El archivo principal debe ser .html.', 'error');
    if (html.size > MAX_HTML_BYTES) return say('#toolStatus', 'El HTML supera 10 MB.', 'error');
    const htmlProblem = await checkHtml(html);
    if (htmlProblem) return say('#toolStatus', htmlProblem, 'error');
    const coverProblem = checkCover(image);
    if (coverProblem) return say('#toolStatus', coverProblem, 'error');

    const slug = slugify(name);
    const uploaded = [];
    if (button) button.disabled = true;
    say('#toolStatus', 'Subiendo archivos…');
    try {
      const htmlPath = `${slug}/index.html`;
      let { error } = await supabase.storage.from('tools').upload(htmlPath, html, { contentType: 'text/html', upsert: false });
      if (error) throw error;
      uploaded.push(htmlPath);
      const htmlUrl = supabase.storage.from('tools').getPublicUrl(htmlPath).data.publicUrl;

      let imageUrl = null;
      if (image) {
        const cover = await uploadCover(image, slug);
        uploaded.push(cover.path);
        imageUrl = cover.url;
      }

      ({ error } = await supabase.from('tools').insert({ id: slug, name, description, category, path: htmlUrl, image_url: imageUrl, published: true }));
      if (error) throw error;

      say('#toolStatus', 'Herramienta publicada correctamente.', 'success');
      FX.burstAt(button, { count: 34, power: 1.4, stars: true, ring: 60 });
      event.target.reset();
      loadTools();
    } catch (error) {
      console.error(error);
      if (uploaded.length) await supabase.storage.from('tools').remove(uploaded).catch(() => {});
      say('#toolStatus', 'Error al publicar: ' + readableError(error), 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });

  // ---------- private letters: access attempts ----------
  function ensureSecurityPanel() {
    let list = $('#securityList');
    if (list) return list;
    const layout = $('#dashboard .admin-layout');
    if (!layout) return null;
    const panel = document.createElement('div');
    panel.className = 'admin-panel glass';
    panel.style.gridColumn = '1 / -1';
    panel.innerHTML = `<h2>🚨 Intentos de acceso <small id="securityCount" class="hint"></small></h2>
      <p class="hint">Cartas privadas: cada intento de entrar en este panel. Solo tú puedes verlas. Tras 4 contraseñas incorrectas, esa red (misma IP o IPs vecinas del mismo proveedor) queda bloqueada 24 h y se la envía a la trampa.</p>
      <button id="securityRefresh" class="send-button" type="button" style="margin-bottom:12px">ACTUALIZAR</button>
      <div id="securityList"><p class="hint">Cargando…</p></div>`;
    layout.appendChild(panel);
    $('#securityRefresh')?.addEventListener('click', loadSecurity);
    return $('#securityList');
  }
  async function loadSecurity() {
    const list = ensureSecurityPanel();
    if (!list) return;
    const { data, error } = await supabase.from('security_events')
      .select('id,created_at,kind,ip,country,region,city,isp,user_agent,language,timezone,screen,email_tried')
      .order('created_at', { ascending: false }).limit(100);
    if (error) { list.textContent = 'No se pudieron cargar los intentos: ' + readableError(error); return; }
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recent = (data || []).filter((e) => e.kind !== 'admin_ok' && new Date(e.created_at).getTime() > dayAgo).length;
    const count = $('#securityCount');
    if (count) count.textContent = recent ? `· ${recent} en las últimas 24 h` : '· ninguno en las últimas 24 h';
    if (!data?.length) { list.textContent = 'Nadie ha intentado entrar todavía.'; return; }

    list.innerHTML = data.map((e) => {
      const place = [e.city, e.region, e.country].filter(Boolean).join(', ') || 'Ubicación desconocida';
      const extra = [
        e.email_tried ? `Correo usado: ${escapeHtml(e.email_tried)}` : '',
        e.language ? `Idioma: ${escapeHtml(e.language)}` : '',
        e.timezone ? `Zona horaria: ${escapeHtml(e.timezone)}` : '',
        e.screen ? `Pantalla: ${escapeHtml(e.screen)}` : '',
      ].filter(Boolean).join(' · ');
      const unblock = e.kind !== 'admin_ok' && e.ip ? `<button type="button" data-sec-unblock="${escapeHtml(e.ip)}">Desbloquear IP</button>` : '';
      return `<article class="admin-item"${e.kind === 'admin_ok' ? ' style="opacity:.65"' : ''}><div class="grow">
        <strong>${FAIL_LABELS[e.kind] || escapeHtml(e.kind)} · ${new Date(e.created_at).toLocaleString()}</strong>
        <p>IP: <b>${escapeHtml(e.ip || 'desconocida')}</b> · ${escapeHtml(place)}${e.isp ? ` · Proveedor: ${escapeHtml(e.isp)}` : ''}</p>
        <p title="${escapeHtml(e.user_agent || '')}">Dispositivo: ${escapeHtml(describeDevice(e.user_agent || ''))}</p>
        ${extra ? `<small>${extra}</small>` : ''}
      </div><div style="display:flex;flex-direction:column;gap:6px">${unblock}<button type="button" data-sec-delete="${Number(e.id)}">Borrar carta</button></div></article>`;
    }).join('');
    animateList(list);

    list.querySelectorAll('[data-sec-delete]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Borrar esta carta?')) return;
      const { error: delError } = await supabase.from('security_events').delete().eq('id', Number(b.dataset.secDelete));
      if (delError) alert('No se pudo borrar: ' + readableError(delError)); else loadSecurity();
    }));
    list.querySelectorAll('[data-sec-unblock]').forEach((b) => b.addEventListener('click', async () => {
      const net = netPattern(b.dataset.secUnblock);
      if (!confirm(`¿Desbloquear ${net.replace('%', '*')}? Se borrarán los intentos fallidos de esa red.`)) return;
      const { error: delError } = await supabase.from('security_events').delete()
        .like('ip', net).in('kind', ['wrong_password', 'blocked', 'not_admin']);
      if (delError) alert('No se pudo desbloquear: ' + readableError(delError)); else loadSecurity();
    }));
  }

  // ---------- notifications to everyone online ----------
  const LEVEL_LABELS = { info: '✦ Información', alert: '⚠ Aviso importante', success: '✔ Buena noticia' };
  function ensureNotifyPanel() {
    if ($('#notifyForm')) return;
    const anchor = $('#adminOnline')?.closest('p');
    if (!anchor) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<h2 style="margin-top:22px">📣 Enviar notificación</h2>
      <p class="hint">Aparece al momento a todos los que tienen la página abierta (y a quien entre en los 10 minutos siguientes).</p>
      <form id="notifyForm" class="notify-form" novalidate>
        <div class="two"><label>TÍTULO<input name="title" maxlength="80" required placeholder="Nueva herramienta disponible"></label>
        <label>TIPO<select name="level"><option value="info">${LEVEL_LABELS.info}</option><option value="alert">${LEVEL_LABELS.alert}</option><option value="success">${LEVEL_LABELS.success}</option></select></label></div>
        <label>MENSAJE<textarea name="message" maxlength="500" rows="3" required placeholder="Escribe lo que quieres que vean…"></textarea></label>
        <div class="form-actions"><button class="send-button" type="submit">ENVIAR A TODOS ↗</button></div>
        <p class="hint" id="notifyStatus"></p>
      </form>
      <h2 style="margin-top:18px;font-size:15px">Enviadas recientemente</h2><div id="notifyList"><p class="hint">Cargando…</p></div>`;
    anchor.after(wrap);
    $('#notifyForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const f = (n) => form.elements.namedItem(n);
      const title = f('title').value.trim(), message = f('message').value.trim(), level = f('level').value;
      if (!title || !message) return say('#notifyStatus', 'Escribe un título y un mensaje.', 'error');
      const online = presenceChannel ? Object.keys(presenceChannel.presenceState()).length : 0;
      if (!confirm(`¿Enviar “${title}” a ${online === 1 ? '1 persona conectada' : `${online} personas conectadas`}?`)) return;
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      const { error } = await supabase.from('announcements').insert({ title, message, level });
      button.disabled = false;
      if (error) return say('#notifyStatus', 'No se pudo enviar: ' + readableError(error), 'error');
      form.reset();
      say('#notifyStatus', `Enviada a ${online === 1 ? '1 persona conectada' : `${online} personas conectadas`}.`, 'success');
      FX.burstAt(button, { count: 40, power: 1.6, stars: true, ring: 70 });
      loadNotifications();
    });
  }
  async function loadNotifications() {
    ensureNotifyPanel();
    const list = $('#notifyList');
    if (!list) return;
    const { data, error } = await supabase.from('announcements').select('id,created_at,title,message,level')
      .order('created_at', { ascending: false }).limit(8);
    if (error) { list.textContent = 'No se pudieron cargar: ' + readableError(error); return; }
    if (!data?.length) { list.innerHTML = '<p class="hint">Todavía no has enviado ninguna.</p>'; return; }
    list.innerHTML = data.map((a) => `<article class="admin-item"><div class="grow"><strong>${escapeHtml(a.title)}</strong><p style="margin:4px 0;font-size:11px;white-space:pre-line">${escapeHtml(a.message)}</p><small>${escapeHtml(LEVEL_LABELS[a.level] || a.level)} · ${new Date(a.created_at).toLocaleString()}</small></div><button type="button" data-notify-delete="${Number(a.id)}">Borrar</button></article>`).join('');
    animateList(list);
    list.querySelectorAll('[data-notify-delete]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Borrar esta notificación del historial? (Quien ya la vio no se ve afectado.)')) return;
      const { error: delError } = await supabase.from('announcements').delete().eq('id', Number(b.dataset.notifyDelete));
      if (delError) alert('No se pudo borrar: ' + readableError(delError)); else loadNotifications();
    }));
  }

  // ---------- who is online (below the access attempts) ----------
  let visitorsTimer = null, historyTimer = null;
  function ensureVisitorsPanel() {
    let list = $('#visitorsList');
    if (list) return list;
    const layout = $('#dashboard .admin-layout');
    if (!layout) return null;
    ensureSecurityPanel();
    const panel = document.createElement('div');
    panel.className = 'admin-panel glass';
    panel.style.gridColumn = '1 / -1';
    panel.innerHTML = `<h2><span class="live-dot"></span>Conectados ahora <small id="visitorsCount" class="hint"></small></h2>
      <p class="hint">Quién tiene la página abierta en este momento: IP, ubicación aproximada según la IP, proveedor, dispositivo y desde cuándo. Se actualiza solo. Los registros de visitas se borran a los 7 días.</p>
      <div id="visitorsList"><p class="hint">Cargando…</p></div>`;
    layout.appendChild(panel);
    return $('#visitorsList');
  }
  function timeAgo(date) {
    const m = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
    if (m < 1) return 'ahora mismo';
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    return `hace ${h} h ${m % 60} min`;
  }
  function isMobileUa(ua = '') { return /Android|iPhone|iPad|Mobile/i.test(ua); }
  async function renderVisitors() {
    const list = ensureVisitorsPanel();
    if (!list || !presenceChannel) return;
    const entries = Object.values(presenceChannel.presenceState()).flat();
    const byVisit = new Map();
    let unknown = 0;
    for (const e of entries) {
      if (typeof e.visit === 'string' && /^[0-9a-f-]{36}$/i.test(e.visit)) {
        const cur = byVisit.get(e.visit) || { tabs: 0, since: e.online_at, username: null };
        if (typeof e.username === 'string' && e.username) cur.username = e.username.slice(0, 20);
        cur.tabs += 1;
        if (e.online_at && (!cur.since || e.online_at < cur.since)) cur.since = e.online_at;
        byVisit.set(e.visit, cur);
      } else unknown += 1;
    }
    const count = $('#visitorsCount');
    if (count) count.textContent = `· ${entries.length} ${entries.length === 1 ? 'pestaña abierta' : 'pestañas abiertas'}`;
    if (!entries.length) { list.innerHTML = '<p class="hint">Ahora mismo no hay nadie en la página pública.</p>'; return; }
    let rows = [];
    if (byVisit.size) {
      const { data, error } = await supabase.from('visits')
        .select('id,created_at,ip,country,region,city,isp,user_agent,language,timezone,screen,page,username')
        .in('id', [...byVisit.keys()].slice(0, 200));
      if (error) { list.textContent = 'No se pudieron cargar los conectados: ' + readableError(error); return; }
      rows = (data || []).sort((a, b) => (byVisit.get(a.id).since || '').localeCompare(byVisit.get(b.id).since || ''));
      unknown += byVisit.size - rows.length;
    }
    list.innerHTML = rows.map((v) => {
      const live = byVisit.get(v.id);
      const since = live.since ? new Date(live.since) : new Date(v.created_at);
      const place = [v.city, v.region, v.country].filter(Boolean).join(', ') || 'Ubicación desconocida';
      const extra = [v.language && `Idioma: ${escapeHtml(v.language)}`, v.timezone && `Zona horaria: ${escapeHtml(v.timezone)}`, v.screen && `Pantalla: ${escapeHtml(v.screen)}`, live.tabs > 1 && `${live.tabs} pestañas`].filter(Boolean).join(' · ');
      return `<article class="admin-item visitor-row"><div class="admin-thumb" aria-hidden="true">${isMobileUa(v.user_agent || '') ? '📱' : '💻'}</div><div class="grow">
        <strong>${userBadge(live.username || v.username)} ${escapeHtml(describeDevice(v.user_agent || ''))} · conectado ${timeAgo(since)}</strong>
        <p style="margin:4px 0;font-size:11px">IP: <b>${escapeHtml(v.ip || 'desconocida')}</b> · ${escapeHtml(place)}${v.isp ? ` · ${escapeHtml(v.isp)}` : ''}</p>
        <small title="${escapeHtml(v.user_agent || '')}">Desde las ${since.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${extra ? ' · ' + extra : ''}</small>
      </div></article>`;
    }).join('') + (unknown ? `<p class="hint">${unknown === 1 ? '1 conexión' : `${unknown} conexiones`} sin datos todavía (se están registrando o usan una versión antigua de la página).</p>` : '');
    animateList(list);
    renderWeek(); renderUsers();
  }
  function userBadge(name) {
    return name ? `<span class="user-badge">👤 ${escapeHtml(name)}</span>` : '<span class="user-badge none">Sin Username</span>';
  }
  function onlineNow() {
    const visits = new Set(), users = new Set();
    if (presenceChannel) for (const e of Object.values(presenceChannel.presenceState()).flat()) {
      if (typeof e.visit === 'string') visits.add(e.visit);
      if (typeof e.username === 'string' && e.username) users.add(e.username.toLowerCase());
    }
    return { visits, users };
  }
  const fmtDate = (d) => new Date(d).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const placeOf = (v) => [v.city, v.region, v.country].filter(Boolean).join(', ') || 'Ubicación desconocida';
  function matches(q, ...fields) { return !q || fields.some((f) => String(f || '').toLowerCase().includes(q)); }

  // ---------- everyone who visited in the last 7 days ----------
  let weekRows = [], weekError = '';
  function ensureHistoryPanels() {
    if ($('#weekList')) return;
    const layout = $('#dashboard .admin-layout');
    if (!layout) return;
    ensureVisitorsPanel();
    const week = document.createElement('div');
    week.className = 'admin-panel glass';
    week.style.gridColumn = '1 / -1';
    week.innerHTML = `<h2>Visitas de los últimos 7 días <small id="weekCount" class="hint"></small></h2>
      <p class="hint">Todas las visitas a la página pública de esta semana, la más reciente primero: Username, dispositivo, IP, ubicación aproximada, proveedor, cuándo llegó y cuándo se le vio por última vez. Se borran solas a los 7 días.</p>
      <input id="weekFilter" class="admin-filter" type="search" placeholder="Buscar por Username, IP, ciudad, país o dispositivo…" autocomplete="off">
      <div id="weekList" class="admin-scroll"><p class="hint">Cargando…</p></div>`;
    layout.appendChild(week);
    const users = document.createElement('div');
    users.className = 'admin-panel glass';
    users.style.gridColumn = '1 / -1';
    users.innerHTML = `<h2>Usernames <small id="usersCount" class="hint"></small></h2>
      <p class="hint">Cada persona que ha elegido un Username: cuándo lo creó, su última visita, cuántas visitas lleva, IP, ubicación y dispositivo. Un Username que no vuelve en 30 días se borra solo y queda libre. Si lo borras tú, a esa persona se le pedirá uno nuevo.</p>
      <input id="usersFilter" class="admin-filter" type="search" placeholder="Buscar Username, IP o ciudad…" autocomplete="off">
      <div id="usersList" class="admin-scroll"><p class="hint">Cargando…</p></div>`;
    layout.appendChild(users);
    $('#weekFilter').addEventListener('input', renderWeek);
    $('#usersFilter').addEventListener('input', renderUsers);
  }
  async function loadWeek() {
    ensureHistoryPanels();
    const { data, error } = await supabase.from('visits')
      .select('id,created_at,last_seen,ip,country,region,city,isp,user_agent,language,timezone,screen,page,username')
      .gt('last_seen', new Date(Date.now() - 7 * 86400000).toISOString())
      .order('last_seen', { ascending: false }).limit(1000);
    weekError = error ? readableError(error) : '';
    weekRows = data || [];
    renderWeek();
  }
  function renderWeek() {
    const list = $('#weekList');
    if (!list) return;
    if (weekError) { list.textContent = 'No se pudieron cargar las visitas: ' + weekError; return; }
    const q = ($('#weekFilter')?.value || '').trim().toLowerCase();
    const live = onlineNow();
    const rows = weekRows.filter((v) => matches(q, v.username, v.ip, v.city, v.region, v.country, v.isp, describeDevice(v.user_agent || '')));
    const people = new Set(weekRows.map((v) => v.username ? 'u:' + v.username.toLowerCase() : 'ip:' + v.ip)).size;
    const named = new Set(weekRows.filter((v) => v.username).map((v) => v.username.toLowerCase())).size;
    const count = $('#weekCount');
    if (count) count.textContent = `· ${weekRows.length} ${weekRows.length === 1 ? 'visita' : 'visitas'} · ~${people} ${people === 1 ? 'persona' : 'personas'} · ${named} con Username`;
    if (!weekRows.length) { list.innerHTML = '<p class="hint">Todavía no hay visitas esta semana.</p>'; return; }
    if (!rows.length) { list.innerHTML = '<p class="hint">Ninguna visita coincide con la búsqueda.</p>'; return; }
    list.innerHTML = rows.slice(0, 400).map((v) => {
      const on = live.visits.has(v.id);
      const extra = [v.language && `Idioma: ${escapeHtml(v.language)}`, v.timezone && `Zona: ${escapeHtml(v.timezone)}`, v.screen && `Pantalla: ${escapeHtml(v.screen)}`].filter(Boolean).join(' · ');
      return `<article class="admin-item visitor-row${on ? ' is-online' : ''}"><div class="admin-thumb" aria-hidden="true">${isMobileUa(v.user_agent || '') ? '📱' : '💻'}</div><div class="grow">
        <strong>${userBadge(v.username)} ${escapeHtml(describeDevice(v.user_agent || ''))}${on ? ' <span class="online-tag"><i></i>ONLINE</span>' : ''}</strong>
        <p style="margin:4px 0;font-size:11px">IP: <b>${escapeHtml(v.ip || 'desconocida')}</b> · ${escapeHtml(placeOf(v))}${v.isp ? ` · ${escapeHtml(v.isp)}` : ''}</p>
        <small title="${escapeHtml(v.user_agent || '')}">Llegó ${fmtDate(v.created_at)} · última vez ${on ? 'ahora' : timeAgoLong(new Date(v.last_seen))}${extra ? ' · ' + extra : ''}</small>
      </div></article>`;
    }).join('') + (rows.length > 400 ? `<p class="hint">Mostrando 400 de ${rows.length}. Usa la búsqueda para encontrar el resto.</p>` : '');
    animateList(list);
  }
  function timeAgoLong(date) {
    const m = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
    if (m < 60 * 24) return timeAgo(date);
    const d = Math.floor(m / 1440);
    return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
  }

  // ---------- Usernames ----------
  let userRows = [], usersError = '';
  async function loadUsers() {
    ensureHistoryPanels();
    const { data, error } = await supabase.from('site_users')
      .select('id,username,created_at,last_seen,visits,last_ip,country,region,city,isp,user_agent')
      .order('last_seen', { ascending: false }).limit(1000);
    usersError = error ? readableError(error) : '';
    userRows = data || [];
    renderUsers();
  }
  function renderUsers() {
    const list = $('#usersList');
    if (!list) return;
    if (usersError) { list.textContent = 'No se pudieron cargar los Usernames: ' + usersError; return; }
    const q = ($('#usersFilter')?.value || '').trim().toLowerCase();
    const live = onlineNow();
    const rows = userRows.filter((u) => matches(q, u.username, u.last_ip, u.city, u.region, u.country, u.isp));
    const onlineCount = userRows.filter((u) => live.users.has(u.username.toLowerCase())).length;
    const count = $('#usersCount');
    if (count) count.textContent = `· ${userRows.length} ${userRows.length === 1 ? 'Username' : 'Usernames'} · ${onlineCount} online ahora`;
    if (!userRows.length) { list.innerHTML = '<p class="hint">Todavía nadie ha elegido un Username.</p>'; return; }
    if (!rows.length) { list.innerHTML = '<p class="hint">Ningún Username coincide con la búsqueda.</p>'; return; }
    list.innerHTML = rows.slice(0, 400).map((u) => {
      const on = live.users.has(u.username.toLowerCase());
      const expires = new Date(new Date(u.last_seen).getTime() + 30 * 86400000);
      return `<article class="admin-item visitor-row${on ? ' is-online' : ''}"><div class="admin-thumb user-avatar" aria-hidden="true">${escapeHtml((u.username[0] || '?').toUpperCase())}</div><div class="grow">
        <strong>${userBadge(u.username)}${on ? ' <span class="online-tag"><i></i>ONLINE</span>' : ''} <span class="visit-count">· ${Number(u.visits) || 1} ${Number(u.visits) === 1 ? 'visita' : 'visitas'}</span></strong>
        <p style="margin:4px 0;font-size:11px">Última IP: <b>${escapeHtml(u.last_ip || 'desconocida')}</b> · ${escapeHtml(placeOf(u))}${u.isp ? ` · ${escapeHtml(u.isp)}` : ''} · ${escapeHtml(describeDevice(u.user_agent || ''))}</p>
        <small>Creado ${fmtDate(u.created_at)} · última visita ${on ? 'ahora' : timeAgoLong(new Date(u.last_seen))} · se borra el ${expires.toLocaleDateString()} si no vuelve</small>
      </div><button type="button" class="danger-button" data-user-delete="${escapeHtml(u.id)}" data-user-name="${escapeHtml(u.username)}">Borrar</button></article>`;
    }).join('');
    animateList(list);
    list.querySelectorAll('[data-user-delete]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(`¿Borrar el Username “${b.dataset.userName}”? Quedará libre y a esa persona se le pedirá uno nuevo la próxima vez que abra una herramienta.`)) return;
      b.disabled = true;
      const { error } = await supabase.from('site_users').delete().eq('id', b.dataset.userDelete);
      if (error) { alert('No se pudo borrar: ' + readableError(error)); b.disabled = false; return; }
      loadUsers(); loadWeek();
    }));
  }
  let renderVisitorsSoon = null;
  function scheduleVisitors() { clearTimeout(renderVisitorsSoon); renderVisitorsSoon = setTimeout(renderVisitors, 700); }

  // ---------- visitors online (same channel as the public page; the admin is not counted) ----------
  function startPresence() {
    if (!supabase || presenceChannel) return;
    presenceChannel = supabase.channel('max-page-presence');
    presenceChannel.on('presence', { event: 'sync' }, () => {
      const output = $('#adminOnline');
      if (output) output.textContent = String(Object.keys(presenceChannel.presenceState()).length);
      scheduleVisitors();
    }).subscribe((state) => {
      if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
        const output = $('#adminOnline');
        if (output) output.textContent = 'sin conexión';
      }
    });
  }

  // ---------- background video ----------
  (() => {
    const bg = document.querySelector('.admin-bg-video');
    if (!bg) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const apply = () => { if (reduce?.matches) bg.pause(); else bg.play().catch(() => {}); };
    apply();
    reduce?.addEventListener?.('change', apply);
  })();

  // ---------- back to MAX PAGE with a portal ----------
  document.querySelectorAll('header a[href="../"]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || !window.MAXFX?.goTo) return;
    e.preventDefault();
    window.MAXFX.goTo('../', e, { title: 'MAX PAGE', sub: 'VOLVIENDO AL INICIO', arriveSub: 'BIENVENIDO DE VUELTA' });
  }));

  // ---------- start ----------
  if (!window.supabase?.createClient) {
    showLogin('No se pudo cargar la librería de Supabase. Comprueba tu conexión o el CDN.');
    return;
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    showLogin('Falta configurar backend-config.js con la Project URL y la Publishable Key.');
    return;
  }
  try {
    supabase = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  } catch (error) {
    showLogin('Configuración de Supabase inválida: ' + readableError(error));
    return;
  }

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = $('#email')?.value.trim();
    const password = $('#password')?.value;
    const button = loginForm.querySelector('button[type="submit"]');
    if (!email || !password) { status('Introduce tu correo y contraseña.', 'error'); return; }
    if (button) { button.disabled = true; button.textContent = 'VERIFICANDO…'; }
    status('Verificando…');
    try {
      const result = await guard({ action: 'login', email, password, client: clientInfo() });
      if (result.blocked) { sendToTrap(); return; }
      if (!result.ok || !result.session) {
        const left = Number.isFinite(result.remaining) ? result.remaining : null;
        const warning = left === 0 ? ' No quedan intentos: el próximo te bloqueará.' : left !== null ? ` Intentos restantes: ${left}.` : '';
        status((result.message || 'No se pudo iniciar sesión.') + warning, 'error');
        $('#password').value = '';
        replay(loginPanel, 'denied');
        FX.burstAt($('#password'), { count: 16, power: .9, colors: ['#ff5a6e', '#ff9aa8', '#ff2a4a'], ringColor: '#ff7a8a', ringColor2: '#ff2a4a' });
        return;
      }
      const { data, error } = await supabase.auth.setSession(result.session);
      if (error) throw error;
      await authorizeAndOpen(data.session);
    } catch (error) {
      status('Error al iniciar sesión: ' + readableError(error), 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'INICIAR SESIÓN ↗'; }
    }
  });

  $('#logoutBtn')?.addEventListener('click', async () => {
    clearInterval(securityTimer);
    clearInterval(visitorsTimer); clearInterval(historyTimer);
    if (presenceChannel) { await supabase.removeChannel(presenceChannel); presenceChannel = null; }
    await supabase.auth.signOut();
    if (!FX.reduce && dashboard) { dashboard.classList.add('dash-out'); await new Promise((r) => setTimeout(r, 420)); dashboard.classList.remove('dash-out'); }
    showLogin('Sesión cerrada.', 'info');
  });

  (async () => {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data.session) { authorizeAndOpen(data.session); return; }
    try {
      const check = await guard({ action: 'check' });
      if (check.blocked) { sendToTrap(); return; }
    } catch { /* if the guard is unreachable, still show the form; the server checks again on login */ }
    showLogin('Introduce tu correo y contraseña de administrador.', 'info');
  })();
})();

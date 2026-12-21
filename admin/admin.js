/* MAX PAGE admin: login through the admin-guard function, admin check, tools, comments,
   visitors online and private letters about access attempts. */
(() => {
  const $ = (s) => document.querySelector(s);
  const TRAP_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const MAX_HTML_BYTES = 2 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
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
  function showLogin(message = '', kind = 'error') {
    loginPanel?.classList.remove('hidden');
    dashboard?.classList.add('hidden');
    if (message) status(message, kind);
  }
  function showDashboard() {
    loginPanel?.classList.add('hidden');
    dashboard?.classList.remove('hidden');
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
    startPresence();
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
    target.querySelectorAll('[data-comment-delete]').forEach((button) => button.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este comentario?')) return;
      const { error: deleteError } = await supabase.from('comments').delete().eq('id', Number(button.dataset.commentDelete));
      if (deleteError) alert('No se pudo eliminar: ' + readableError(deleteError)); else loadComments();
    }));
  }

  // ---------- tools: publish, hide/show ----------
  function slugify(name) {
    const base = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'tool';
    return `${base}-${Date.now().toString(36)}`;
  }
  function ensureToolsList() {
    let list = $('#toolsList');
    if (list) return list;
    const form = $('#toolForm');
    if (!form) return null;
    const wrap = document.createElement('div');
    wrap.innerHTML = '<h2 style="margin-top:28px">Herramientas</h2><p class="hint">Ocultar retira una herramienta de la página pública sin borrarla.</p><div id="toolsList"><p class="hint">Cargando…</p></div>';
    form.after(wrap);
    return $('#toolsList');
  }
  async function loadTools() {
    const list = ensureToolsList();
    if (!list) return;
    const { data, error } = await supabase.from('tools').select('id,name,category,published,created_at')
      .order('sort_order').order('created_at');
    if (error) { list.textContent = 'No se pudieron cargar las herramientas: ' + readableError(error); return; }
    if (!data?.length) { list.textContent = 'Todavía no hay herramientas.'; return; }
    list.innerHTML = data.map((t) => `<article class="admin-item"><div class="grow"><strong>${escapeHtml(t.name)}</strong><small>${escapeHtml(t.category || 'Otros')} · ${t.published ? 'Publicada' : 'Oculta'}</small></div><button type="button" data-tool-toggle="${escapeHtml(t.id)}" data-published="${t.published ? '1' : '0'}">${t.published ? 'Ocultar' : 'Publicar'}</button></article>`).join('');
    list.querySelectorAll('[data-tool-toggle]').forEach((button) => button.addEventListener('click', async () => {
      const publish = button.dataset.published !== '1';
      button.disabled = true;
      const { error: updateError } = await supabase.from('tools').update({ published: publish }).eq('id', button.dataset.toolToggle);
      if (updateError) alert('No se pudo cambiar: ' + readableError(updateError));
      loadTools();
    }));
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
    if (html.size > MAX_HTML_BYTES) return say('#toolStatus', 'El HTML supera 2 MB.', 'error');
    if (image && (!image.type.startsWith('image/') || image.size > MAX_IMAGE_BYTES)) return say('#toolStatus', 'La portada debe ser una imagen de 2 MB como máximo.', 'error');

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
        const imagePath = `covers/${slug}-${image.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
        ({ error } = await supabase.storage.from('tools').upload(imagePath, image, { contentType: image.type, upsert: false }));
        if (error) throw error;
        uploaded.push(imagePath);
        imageUrl = supabase.storage.from('tools').getPublicUrl(imagePath).data.publicUrl;
      }

      ({ error } = await supabase.from('tools').insert({ id: slug, name, description, category, path: htmlUrl, image_url: imageUrl, published: true }));
      if (error) throw error;

      say('#toolStatus', 'Herramienta publicada correctamente.', 'success');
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

  // ---------- visitors online (same channel as the public page; the admin is not counted) ----------
  function startPresence() {
    if (!supabase || presenceChannel) return;
    presenceChannel = supabase.channel('max-page-presence');
    presenceChannel.on('presence', { event: 'sync' }, () => {
      const output = $('#adminOnline');
      if (output) output.textContent = String(Object.keys(presenceChannel.presenceState()).length);
    }).subscribe((state) => {
      if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
        const output = $('#adminOnline');
        if (output) output.textContent = 'sin conexión';
      }
    });
  }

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
    if (presenceChannel) { await supabase.removeChannel(presenceChannel); presenceChannel = null; }
    await supabase.auth.signOut();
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

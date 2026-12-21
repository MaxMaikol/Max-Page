/* MAX PAGE admin: Supabase authentication + admin authorization. */
(() => {
  const $ = (s) => document.querySelector(s);
  const loginPanel = $('#loginPanel');
  const dashboard = $('#dashboard');
  const loginForm = $('#loginForm');
  const loginStatus = $('#loginStatus');
  const config = window.MAX_PAGE_CONFIG || {};
  let supabase = null;
  let presenceChannel = null;

  function status(message, kind = 'info') {
    if (!loginStatus) return;
    loginStatus.textContent = message;
    loginStatus.dataset.kind = kind;
    loginStatus.style.color = kind === 'error' ? '#ff8b9a' : kind === 'success' ? '#9df5c5' : '';
  }
  function showLogin(message = '') {
    loginPanel?.classList.remove('hidden');
    dashboard?.classList.add('hidden');
    if (message) status(message, 'error');
  }
  function showDashboard() {
    loginPanel?.classList.add('hidden');
    dashboard?.classList.remove('hidden');
  }
  function readableError(error) {
    const msg = error?.message || String(error || 'Error desconocido');
    if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
    if (/email not confirmed/i.test(msg)) return 'Tu correo todavía no está confirmado. Revisa Authentication → Users o desactiva la confirmación de correo si estás configurando el proyecto.';
    if (/fetch/i.test(msg) || /network/i.test(msg)) return 'No se pudo conectar con Supabase. Revisa la Project URL, la Publishable Key y tu conexión.';
    return msg;
  }

  async function authorizeAndOpen(session) {
    if (!session?.user) { showLogin(); return; }
    status('Verificando permisos de administrador…');
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (error) {
      showLogin('No se pudieron comprobar tus permisos: ' + readableError(error));
      return;
    }
    if (!data) {
      await supabase.auth.signOut();
      showLogin('La cuenta inició sesión, pero todavía no tiene permisos de administrador en admin_users.');
      return;
    }
    showDashboard();
    status('Sesión iniciada correctamente.', 'success');
    loadComments();
    startPresence();
  }

  async function loadComments() {
    const target = $('#commentsList');
    if (!target) return;
    target.textContent = 'Cargando comentarios…';
    const { data, error } = await supabase.from('comments').select('id,type,tool_id,message,created_at').order('created_at', { ascending: false }).limit(100);
    if (error) { target.textContent = 'No se pudieron cargar los comentarios: ' + readableError(error); return; }
    if (!data?.length) { target.textContent = 'Todavía no hay comentarios.'; return; }
    target.innerHTML = data.map(c => `<article class="admin-item"><div class="grow"><strong>${escapeHtml(c.type)} · ${escapeHtml(c.tool_id || 'General')}</strong><p>${escapeHtml(c.message)}</p><small>${new Date(c.created_at).toLocaleString()}</small></div><button type="button" data-comment-delete="${c.id}">Eliminar</button></article>`).join('');
    target.querySelectorAll('[data-comment-delete]').forEach(button => button.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este comentario?')) return;
      const { error: deleteError } = await supabase.from('comments').delete().eq('id', Number(button.dataset.commentDelete));
      if (deleteError) alert('No se pudo eliminar: ' + readableError(deleteError)); else loadComments();
    }));
  }
  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function startPresence() {
    if (!supabase || presenceChannel) return;
    presenceChannel = supabase.channel('max-page-live-visitors', { config: { presence: { key: 'admin-' + Math.random().toString(36).slice(2) } } });
    presenceChannel.on('presence', { event: 'sync' }, () => {
      const state = presenceChannel.presenceState();
      const count = Object.values(state).reduce((sum, entries) => sum + entries.length, 0);
      const output = $('#adminOnline'); if (output) output.textContent = String(count);
    }).subscribe(async (state) => {
      if (state === 'SUBSCRIBED') await presenceChannel.track({ role: 'admin', online_at: new Date().toISOString() });
    });
  }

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
    status('Conectando con Supabase…');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { status(readableError(error), 'error'); return; }
      await authorizeAndOpen(data.session);
    } catch (error) {
      status('Error al iniciar sesión: ' + readableError(error), 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'INICIAR SESIÓN ↗'; }
    }
  });

  $('#logoutBtn')?.addEventListener('click', async () => {
    if (presenceChannel) { await supabase.removeChannel(presenceChannel); presenceChannel = null; }
    await supabase.auth.signOut();
    showLogin('Sesión cerrada.');
  });

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) showLogin('No se pudo recuperar la sesión: ' + readableError(error));
    else if (data.session) authorizeAndOpen(data.session);
    else showLogin('Introduce tu correo y contraseña de administrador.');
  });
})();

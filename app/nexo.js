// =============================================================
//  NEXO · viajes en grupo a carreras
//  La carrera es la excusa: lo que se recuerda es el viaje. Quién
//  va, qué planes hacéis esos días, coches, camas y dorsales.
// =============================================================
(function () {
  'use strict';
  const D = window.data;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), scrim = $('#scrim'), sheetBody = $('#sheetBody'), toastEl = $('#toast');
  const S = { me: null, screen: 'boot', tab: 'home', fromApp: false, tripTab: {} };
  const PENDING = 'nexo-invite';

  const CITIES = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza', 'Málaga', 'Murcia', 'Palma', 'Las Palmas de Gran Canaria', 'Bilbao', 'Alicante', 'Córdoba', 'Valladolid', 'Vigo', 'Gijón', 'A Coruña', 'Vitoria-Gasteiz', 'Granada', 'Elche', 'Oviedo', 'Santa Cruz de Tenerife', 'Pamplona', 'Almería', 'San Sebastián', 'Santander', 'Burgos', 'Castellón de la Plana', 'Albacete', 'Logroño', 'Badajoz', 'Salamanca', 'Huelva', 'Marbella', 'León', 'Tarragona', 'Cádiz', 'Jaén', 'Ourense', 'Girona', 'Lugo', 'Cáceres', 'Toledo', 'Santiago de Compostela', 'Pontevedra', 'Segovia', 'Ávila', 'Guadalajara', 'Huesca', 'Teruel', 'Soria', 'Cuenca', 'Zamora', 'Palencia', 'Lisboa', 'Oporto', 'París', 'Berlín', 'Londres', 'Roma', 'Ámsterdam', 'Nueva York'];
  const DISTANCES = ['5K', '10K', '15K', '21K', '42K', 'Trail', 'Ultra'];

  // ---------- iconos (trazo propio, 24×24) ----------
  const I = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.5M12 17h.01"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="M5 16v2M19 16v2M3 13l2-6a2 2 0 012-1.4h10A2 2 0 0119 7l2 6v3H3z"/><circle cx="7.5" cy="13.5" r=".5"/><circle cx="16.5" cy="13.5" r=".5"/></svg>',
    shirt: '<svg viewBox="0 0 24 24"><path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 01-8 0z"/></svg>',
    fuel: '<svg viewBox="0 0 24 24"><path d="M4 21V5a2 2 0 012-2h7a2 2 0 012 2v16M3 21h13M7 8h5M15 9h2a2 2 0 012 2v6a1.5 1.5 0 003 0V9l-3-3"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1121 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/><path d="M11.5 13.5L20 4"/></svg>',
    bed: '<svg viewBox="0 0 24 24"><path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 00-3-3h-7v6M7 11.5a1.5 1.5 0 100-.01"/></svg>',
    bib: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M8 14h5M7 5V3M17 5V3"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .6 3.2 2.4 3.6 5.5"/></svg>'
  };
  // tipos de plan
  const KIND = {
    carrera: ['La carrera', '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>'],
    cena: ['Cena', '<svg viewBox="0 0 24 24"><path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 21V3c-2 1-3 4-3 7h3"/></svg>'],
    comida: ['Comida', '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7"/><circle cx="12" cy="13" r="3.5"/><path d="M12 3v3"/></svg>'],
    visita: ['Visita', '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'],
    fiesta: ['Fiesta', '<svg viewBox="0 0 24 24"><path d="M8 3h8l-4 8zM12 11v9M8 21h8"/></svg>'],
    deporte: ['Rodaje', '<svg viewBox="0 0 24 24"><circle cx="14" cy="4.5" r="1.8"/><path d="M6 20l3.5-5 2.5 2 1.5-5 3 3h3M9 9l3-2.5 2.5 2"/></svg>'],
    viaje: ['Viaje', '<svg viewBox="0 0 24 24"><path d="M5 16v2M19 16v2M3 13l2-6a2 2 0 012-1.4h10A2 2 0 0119 7l2 6v3H3z"/></svg>'],
    otro: ['Otro plan', '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>']
  };
  const PLAN_KINDS = ['cena', 'comida', 'visita', 'fiesta', 'deporte', 'viaje', 'otro'];

  // ---------- fechas (los días van como AAAA-MM-DD) ----------
  const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DOW3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MON3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const D_ = s => new Date(String(s).slice(0, 10) + 'T12:00:00');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayIso = () => iso(new Date());
  const daysTo = s => Math.round((D_(s) - D_(todayIso())) / 864e5);
  const addDays = (s, n) => { const d = D_(s); d.setDate(d.getDate() + n); return iso(d); };
  const longDay = s => { const d = D_(s); return `${DOW[d.getDay()]} ${d.getDate()} de ${MON[d.getMonth()]}`; };
  const shortDay = s => { const d = D_(s); return `${DOW3[d.getDay()]} ${d.getDate()}`; };
  function range(a, b) {
    const x = D_(a), y = D_(b);
    if (a === b) return cap(longDay(a));
    if (x.getMonth() === y.getMonth()) return `Del ${DOW3[x.getDay()]} ${x.getDate()} al ${DOW3[y.getDay()]} ${y.getDate()} de ${MON[y.getMonth()]}`;
    return `Del ${x.getDate()} de ${MON[x.getMonth()]} al ${y.getDate()} de ${MON[y.getMonth()]}`;
  }
  const daysList = t => { const out = []; for (let d = t.start_date; d <= t.end_date; d = addDays(d, 1)) out.push(d); return out; };
  function countdown(t) {
    const n = daysTo(t.start_date), m = daysTo(t.end_date);
    if (t.status === 'cancelled') return { big: '—', small: 'Viaje cancelado' };
    if (m < 0) return { big: '✓', small: 'Viaje terminado' };
    if (n <= 0) return { big: 'Hoy', small: daysTo(t.race_date) === 0 ? 'es el día de la carrera' : 'estáis de viaje' };
    if (n === 1) return { big: '1', small: 'día para salir' };
    return { big: String(n), small: 'días para salir' };
  }
  const euros = n => n == null ? '' : `${n} €`;

  // ---------- mensajes legibles ----------
  function msg(e) {
    const m = String(e?.message || e || '');
    if (/Invalid login/i.test(m)) return 'Email o contraseña incorrectos.';
    if (/already registered|already been registered/i.test(m)) return 'Ya hay una cuenta con ese email.';
    if (/Email not confirmed/i.test(m)) return 'Confirma tu email: te hemos enviado un enlace.';
    if (/Password should be|at least 6/i.test(m)) return 'La contraseña necesita al menos 6 caracteres.';
    if (/rate limit|security purposes/i.test(m)) return 'Demasiados intentos. Espera un minuto.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión. Inténtalo de nuevo.';
    if (e?.code === 'PGRST202' || /Could not find the function|schema cache/i.test(m)) return 'Falta preparar la base de datos: ejecuta viajes.sql en Supabase.';
    return m || 'Algo ha fallado. Inténtalo de nuevo.';
  }
  let tt;
  function toast(t, bad) { toastEl.textContent = t; toastEl.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => { toastEl.className = 'toast'; }, 3200); }
  const fail = e => toast(msg(e), true);
  async function busy(btn, fn) {
    if (!btn || btn.disabled) return; const t = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin sm"></span>';
    try { return await fn(); } catch (e) { fail(e); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = t; } }
  }
  const initial = n => esc((n || '?').trim().charAt(0).toUpperCase());
  const avatars = (names, extra = 0) => `<span class="avs">${names.slice(0, 5).map(n => `<i>${initial(n)}</i>`).join('')}${extra > 0 ? `<i class="more">+${extra}</i>` : ''}</span>`;
  const loading = '<div class="boot" style="height:40vh"><div class="spin"></div></div>';
  const mapUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  // ---------- hoja inferior ----------
  let onClose = null;
  function openSheet(html, after) { sheetBody.innerHTML = html; sheet.scrollTop = 0; scrim.classList.add('on'); sheet.classList.add('on'); after && after(sheetBody); }
  function closeSheet() { scrim.classList.remove('on'); sheet.classList.remove('on'); const f = onClose; onClose = null; f && f(); }
  scrim.addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
  function confirmSheet({ k, h, p, ok, bad }) {
    return new Promise(res => {
      openSheet(`<p class="sh-k ${bad ? 'hot' : ''}">${esc(k)}</p><h2 class="sh-h">${esc(h)}</h2><p class="sh-p">${p}</p>
        <div class="actions"><button class="btn ghost" data-x>Volver</button><button class="btn ${bad ? 'hot' : ''}" data-ok>${esc(ok)}</button></div>`, b => {
        b.querySelector('[data-x]').onclick = () => { closeSheet(); };
        b.querySelector('[data-ok]').onclick = () => { onClose = null; res(true); closeSheet(); };
      });
      onClose = () => res(false);
    });
  }

  // ---------- navegación ----------
  // pestañas: # (tus viajes), #perfil · pantallas: #v=<id>, #unirse=<código>, #viaje-nuevo, #viaje-editar=<id>
  const TAB_HASH = { home: '', me: 'perfil' };
  function setTab(t) { S.tab = t; $$('button', tabs).forEach(b => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
  $$('button', tabs).forEach(b => b.addEventListener('click', () => nav(TAB_HASH[b.dataset.tab], true)));
  function nav(h, reset) { if (reset) S.fromApp = false; else S.fromApp = true; if (location.hash.slice(1) === h) route(); else location.hash = h; }
  function back() { if (S.fromApp && history.length > 1) history.back(); else location.hash = TAB_HASH[S.tab] || ''; }
  const hashNow = () => decodeURIComponent(location.hash.slice(1));
  function route() {
    const h = hashNow(); let m;
    closeSheet();
    if ((m = h.match(/^unirse=([A-Za-z0-9]+)$/))) { localStorage.removeItem(PENDING); return renderInvite(m[1].toUpperCase()); }
    if ((m = h.match(/^v=(.+)$/))) return renderTrip(m[1]);
    if ((m = h.match(/^chat=(.+)$/))) return renderChat(m[1]);
    if ((m = h.match(/^viaje-editar=(.+)$/))) return renderTripForm(m[1]);
    if (h === 'viaje-nuevo') return renderTripForm(null);
    if (h === 'perfil') { setTab('me'); return renderMe(); }
    setTab('home'); return renderHome();
  }
  window.addEventListener('hashchange', () => { if (S.me) route(); });
  const fullScreen = () => { tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0; };
  const tabScreen = () => { tabs.hidden = false; view.className = 'view'; view.scrollTop = 0; };
  const stillOn = h => hashNow() === h;

  // ---------- arranque ----------
  async function boot() {
    // si llegas con una invitación y aún no has entrado, la guardamos para después
    const inv = hashNow().match(/^unirse=([A-Za-z0-9]+)$/); if (inv) localStorage.setItem(PENDING, inv[1].toUpperCase());
    D.onAuth((ev) => {
      if (ev === 'PASSWORD_RECOVERY') return sheetNewPassword();
      if (ev === 'SIGNED_IN' && S.screen === 'auth') return loadMe();
      if (ev === 'SIGNED_OUT') { S.me = null; tabs.hidden = true; closeSheet(); renderAuth(); }
    });
    try { const u = await D.session(); if (!u) return renderAuth(); await loadMe(); } catch (e) { renderError(e); }
  }
  function resumeInvite() { const c = localStorage.getItem(PENDING); if (c) { localStorage.removeItem(PENDING); history.replaceState(null, '', location.pathname + location.search + '#unirse=' + c); } }
  async function loadMe() {
    S.screen = 'loading';
    try { S.me = await D.me(); } catch (e) { return renderError(e); }
    if (!S.me) return renderOnboarding();
    S.screen = 'app'; resumeInvite(); route();
  }
  async function refreshMe() { try { S.me = await D.me() || S.me; } catch (e) { /* sigue con lo que hay */ } }
  const brand = '<p class="wm"><img src="../icons/mark.svg" alt="" width="32" height="32">Nexo</p>';
  function renderError(e) {
    S.screen = 'error'; tabs.hidden = true; view.className = 'view full';
    view.innerHTML = `<div class="auth">${brand}<h1>No hemos podido <i>cargar</i>.</h1><p class="lede">${esc(msg(e))}</p><form><button type="button" class="btn block" id="retry">Reintentar</button></form></div>`;
    $('#retry').onclick = () => location.reload();
  }

  // ---------- acceso ----------
  function renderAuth(mode = 'up') {
    S.screen = 'auth'; tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0;
    const invited = !!localStorage.getItem(PENDING);
    view.innerHTML = `<div class="auth">${brand}
      <h1>${invited ? 'Te han invitado a un <i>viaje</i>.' : 'Vamos todos a la carrera. <i>Lo demás es el plan.</i>'}</h1>
      <p class="lede">${invited ? 'Crea tu cuenta o entra para ver quién va y qué planes hay.' : 'Organiza el viaje del grupo: quién va, la cena de la víspera, el tapeo, la celebración, los coches y dónde dormís.'}</p>
      <ol class="facts">
        <li>Crea el viaje y pasa el enlace al grupo.</li>
        <li>Cada uno propone planes y se apunta a los que quiere.</li>
        <li>Coches, camas y dorsales, sin hilos eternos de WhatsApp.</li>
      </ol>
      <form id="af" novalidate>
        <div class="seg"><button type="button" data-m="up" aria-pressed="${mode === 'up'}">Crear cuenta</button><button type="button" data-m="in" aria-pressed="${mode === 'in'}">Entrar</button></div>
        <input class="input" type="email" name="email" placeholder="Email" autocomplete="email">
        <input class="input" type="password" name="pw" placeholder="Contraseña${mode === 'up' ? ' (6 caracteres o más)' : ''}" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}">
        <p class="err" id="aerr"></p>
        <button class="btn block" type="submit">${mode === 'up' ? 'Crear cuenta' : 'Entrar'}</button>
        ${mode === 'in' ? '<p class="fine"><button type="button" class="link" id="forgot">He olvidado mi contraseña</button></p>' : '<p class="fine">Tu nombre lo verá solo la gente de tus viajes.</p>'}
      </form>
      ${D.demo ? '<p class="demo-b"><b>Demo</b> Los datos se guardan solo en este navegador.</p>' : ''}
    </div>`;
    $$('[data-m]', view).forEach(b => b.onclick = () => renderAuth(b.dataset.m));
    const f = $('#af'), err = $('#aerr');
    f.onsubmit = async ev => {
      ev.preventDefault(); err.textContent = '';
      const email = f.email.value.trim(), pw = f.pw.value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return err.textContent = 'Escribe un email válido.';
      if (pw.length < 6) return err.textContent = 'La contraseña necesita al menos 6 caracteres.';
      await busy(f.querySelector('[type=submit]'), async () => {
        S.screen = 'busy';
        try {
          if (mode === 'up') { const r = await D.signUp(email, pw); if (r.needsConfirm) { S.screen = 'auth'; return renderCheckEmail(email); } }
          else await D.signIn(email, pw);
        } catch (e) { S.screen = 'auth'; err.textContent = msg(e); return; }
        await loadMe();
      });
    };
    const fg = $('#forgot');
    if (fg) fg.onclick = async () => {
      const email = f.email.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return err.textContent = 'Escribe primero tu email.';
      try { await D.resetPassword(email); toast('Te hemos enviado un enlace para cambiarla.'); } catch (e) { err.textContent = msg(e); }
    };
  }
  function renderCheckEmail(email) {
    view.innerHTML = `<div class="auth">${brand}<h1>Mira tu <i>correo</i>.</h1><p class="lede">Te hemos enviado un enlace a <b>${esc(email)}</b>. Ábrelo desde este móvil para entrar.${localStorage.getItem(PENDING) ? ' Después verás la invitación al viaje.' : ''}</p>
      <form><button type="button" class="btn ghost block" id="bk">Volver</button></form></div>`;
    $('#bk').onclick = () => renderAuth('in');
  }
  function sheetNewPassword() {
    openSheet(`<p class="sh-k">Contraseña</p><h2 class="sh-h">Elige una nueva</h2>
      <form class="form" id="npf"><input class="input" type="password" name="pw" placeholder="Nueva contraseña" autocomplete="new-password"><p class="err"></p><button class="btn block">Guardar</button></form>`, b => {
      const f = $('#npf', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); if (f.pw.value.length < 6) return f.querySelector('.err').textContent = 'Al menos 6 caracteres.';
        await busy(f.querySelector('button'), async () => { await D.setPassword(f.pw.value); closeSheet(); toast('Contraseña cambiada.'); if (!S.me) loadMe(); });
      };
    });
  }

  // ---------- perfil (alta y edición) ----------
  function renderOnboarding(edit) {
    S.screen = edit ? 'app' : 'onb'; fullScreen();
    const p = edit ? S.me : { name: '', city: '' };
    view.innerHTML = `${edit ? `<div class="topbar"><button class="iconbtn" id="x" aria-label="Volver">${I.back}</button><h2>Editar perfil</h2><span class="sp40"></span></div>` : ''}
      <div class="top">${edit ? '' : brand}<p class="eyebrow" style="margin-top:${edit ? 0 : 30}px">${edit ? 'Tu perfil' : 'Un paso y listo'}</p><h1 class="title">${edit ? 'Tus <i>datos</i>' : '¿Cómo te <i>llamamos</i>?'}</h1>
      ${edit ? '' : '<p class="lede">Así te verá el grupo en el viaje.</p>'}</div>
      <form class="form" id="pf" novalidate style="margin-top:14px">
        <div class="field"><label for="pn">Nombre</label><input class="input" id="pn" name="name" maxlength="40" autocomplete="given-name" value="${esc(p.name)}" placeholder="Cómo quieres que te llamen"></div>
        <div class="field"><label for="pc">Ciudad desde la que sales</label><input class="input" id="pc" name="city" list="cities" maxlength="60" value="${esc(p.city)}" placeholder="Madrid"></div>
        <datalist id="cities">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <p class="err" id="perr"></p>
        <button class="btn block" type="submit">${edit ? 'Guardar cambios' : 'Empezar'}</button>
        ${edit ? '' : '<p class="fine"><button type="button" class="link" id="so">Salir</button></p>'}
      </form>`;
    if (edit) $('#x').onclick = () => nav('perfil', true);
    const so = $('#so'); if (so) so.onclick = () => D.signOut();
    const f = $('#pf');
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#perr'); e.textContent = '';
      const name = f.name.value.trim(), city = f.city.value.trim();
      if (name.length < 2) return e.textContent = 'Escribe tu nombre.';
      if (city.length < 2) return e.textContent = 'Escribe tu ciudad.';
      const cityFix = CITIES.find(c => c.toLowerCase() === city.toLowerCase()) || city;
      await busy(f.querySelector('[type=submit]'), async () => {
        await D.saveProfile({ name, city: cityFix });
        if (edit) { await refreshMe(); toast('Perfil guardado.'); nav('perfil', true); }
        else { S.me = await D.me(); S.screen = 'app'; resumeInvite(); route(); if (!localStorage.getItem('nexo-viajes-howto')) { localStorage.setItem('nexo-viajes-howto', '1'); setTimeout(sheetHowTo, 600); } }
      });
    };
  }

  // ---------- tus viajes ----------
  function tripCard(t, big) {
    const c = countdown(t), extra = t.going - Math.min(5, t.names.length);
    const np = t.next_plan && t.status === 'open' && daysTo(t.end_date) >= 0 ? `<div class="tc-next">${KIND[t.next_plan.kind]?.[1] || ''}<span>Próximo plan: <b>${esc(t.next_plan.title)}</b> · ${esc(shortDay(t.next_plan.day))}${t.next_plan.at_time ? ', ' + esc(t.next_plan.at_time) : ''}</span></div>` : '';
    const me = t.my ? (t.my.status === 'maybe' ? '<span class="tag">Quizá</span>' : `<span class="tag ok">Vas${t.my.distance ? ' · ' + esc(t.my.distance) : ''}</span>`) : '';
    return `<button class="tcard${big ? ' big' : ''}${t.status === 'cancelled' ? ' off' : ''}" data-t="${esc(t.id)}">
      <div class="tc-top"><div class="tc-count"><b>${esc(c.big)}</b><span>${esc(c.small)}</span></div>${me}</div>
      <h3>${esc(t.title)}</h3>
      <p class="tc-m">${esc(t.race)} · ${esc(t.city)}</p>
      <p class="tc-d">${I.cal}${esc(range(t.start_date, t.end_date))}</p>
      <div class="tc-f">${avatars(t.names, extra)}<span>${plural(t.going, 'va', 'van')}${t.maybe ? ` · ${t.maybe} quizá` : ''} · ${plural(t.plans, 'plan', 'planes')}</span></div>
      ${big ? np : ''}
    </button>`;
  }
  async function renderHome() {
    S.screen = 'app'; tabScreen();
    const greet = `Hola, <i>${esc(S.me.name.split(' ')[0])}</i>`;
    const head = extra => `<header class="top"><p class="eyebrow">Tus viajes</p><h1 class="title">${greet}</h1>${extra || ''}</header>`;
    view.innerHTML = head() + loading;
    let list = [];
    try { list = await D.trips(); } catch (e) { fail(e); }
    if (!stillOn('')) return;
    const live = list.filter(t => t.status === 'open' && daysTo(t.end_date) >= 0), past = list.filter(t => !live.includes(t));
    const lede = live.length ? `<p class="lede">${live.length === 1 ? 'Tienes un viaje en marcha.' : `Tienes ${live.length} viajes en marcha.`} El siguiente, ${esc(live[0].city)}.</p>` : '<p class="lede">La carrera es la excusa. El viaje con el grupo es lo que se recuerda.</p>';
    view.innerHTML = head(lede) +
      (live.length ? `<div class="tcards">${live.map((t, i) => tripCard(t, i === 0)).join('')}</div>` :
        `<div class="empty"><h4>Aún no tienes viajes</h4><p>Organiza uno para tu grupo o pide a alguien el enlace del suyo.</p></div>`) +
      `<div class="home-act"><button class="btn block" id="nt">${I.plus}Organizar un viaje</button><button class="btn ghost block" id="hl">${I.link}Tengo un enlace de invitación</button></div>` +
      (past.length ? `<section class="sec"><div class="sec-h"><h3>Anteriores</h3><span>${past.length}</span></div><div class="tcards flat">${past.map(t => tripCard(t)).join('')}</div></section>` : '') +
      (D.demo ? `<p class="fine" style="margin:18px 22px 0">En la demo, prueba el enlace <b>BILBAO10</b>.</p>` : '') + '<div style="height:24px"></div>';
    $$('[data-t]', view).forEach(b => b.onclick = () => nav('v=' + b.dataset.t));
    $('#nt').onclick = () => nav('viaje-nuevo');
    $('#hl').onclick = sheetCode;
  }
  function sheetCode() {
    openSheet(`<p class="sh-k">Invitación</p><h2 class="sh-h">Pega el enlace o el código</h2><p class="sh-p">Quien organiza el viaje lo tiene en el botón «Invitar».</p>
      <form class="form" id="lf"><input class="input mono" name="code" placeholder="Enlace o código" autocomplete="off" autocapitalize="characters"><p class="err"></p><button class="btn block">Ver el viaje</button></form>`, b => {
      const f = $('#lf', b);
      f.onsubmit = ev => {
        ev.preventDefault(); const v = f.code.value.trim(); const m = v.match(/unirse=([A-Za-z0-9]+)/) || v.match(/^([A-Za-z0-9]{6,12})$/);
        if (!m) return f.querySelector('.err').textContent = 'No reconocemos ese enlace.';
        closeSheet(); nav('unirse=' + m[1].toUpperCase());
      };
      setTimeout(() => f.code.focus(), 300);
    });
  }

  // ---------- invitación ----------
  async function renderInvite(code) {
    S.screen = 'app'; fullScreen();
    const bar = `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>Invitación</h2><span class="sp40"></span></div>`;
    view.innerHTML = bar + loading; $('#bk').onclick = () => nav('', true);
    let t; try { t = await D.invite(code); } catch (e) { fail(e); }
    if (!stillOn('unirse=' + code)) return;
    if (t?.member) { history.replaceState(null, '', location.pathname + location.search + '#v=' + t.id); return route(); }
    if (!t || t.past) { view.innerHTML = bar + `<div class="empty"><h4>${t ? 'Este viaje ya terminó' : 'Esta invitación ya no vale'}</h4><p>Pide a quien organiza un enlace nuevo.</p><button class="btn" id="hm">Ir a tus viajes</button></div>`; $('#bk').onclick = () => nav('', true); $('#hm').onclick = () => nav('', true); return; }
    const extra = t.going - Math.min(5, t.names.length);
    view.innerHTML = bar + `
      <article class="invite">
        <p class="eyebrow">${esc(t.owner_name || 'Alguien')} te invita</p>
        <h1 class="title">${esc(t.title)}</h1>
        <p class="lede">${esc(t.race)} · ${esc(t.city)}</p>
        <p class="tc-d">${I.cal}${esc(range(t.start_date, t.end_date))}</p>
        ${t.about ? `<p class="t-note">${esc(t.about)}</p>` : ''}
        <div class="tc-f">${avatars(t.names, extra)}<span>${plural(t.going, 'persona va', 'personas van')} · ${plural(t.plans, 'plan', 'planes')} preparados</span></div>
      </article>
      <div class="dock"><button class="btn block" id="go">Me apunto al viaje</button><button class="btn ghost block" id="mb">Quizá, quiero verlo</button>
        <p class="fine">Podrás decir después si corres, a qué distancia, si necesitas cama o plaza en un coche.</p></div>`;
    $('#bk').onclick = () => nav('', true);
    const join = (btn, st) => busy(btn, async () => { const id = await D.join(code, st); toast(st === 'going' ? '¡Dentro! Cuéntale al grupo tu parte.' : 'Te hemos apuntado como «quizá».'); history.replaceState(null, '', location.pathname + location.search + '#v=' + id); S.fromApp = false; route(); });
    $('#go').onclick = e => join(e.currentTarget, 'going');
    $('#mb').onclick = e => join(e.currentTarget, 'maybe');
  }

  // ---------- el viaje ----------
  async function renderTrip(id, keepScroll) {
    S.screen = 'app'; fullScreen();
    const y = keepScroll ? view.scrollTop : 0;
    const bar = t => `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>${t}</h2><button class="iconbtn" id="sh" aria-label="Invitar">${I.share}</button></div>`;
    if (!keepScroll) { view.innerHTML = bar('Viaje') + loading; $('#bk').onclick = back; }
    let t; try { t = await D.trip(id); } catch (e) { fail(e); }
    if (!stillOn('v=' + id)) return;
    if (!t) { view.innerHTML = bar('Viaje') + `<div class="empty"><h4>Este viaje no está disponible</h4><p>Puede que lo hayan cancelado o que no estés en el grupo.</p><button class="btn" id="hm">Ir a tus viajes</button></div>`; $('#bk').onclick = back; $('#sh').hidden = true; $('#hm').onclick = () => nav('', true); return; }
    const owner = t.role === 'owner', open = t.status === 'open' && daysTo(t.end_date) >= 0, c = countdown(t);
    const tab = S.tripTab[id] || 'plan';
    const runners = t.people.filter(p => p.status === 'going' && p.distance), regd = runners.filter(p => p.registered).length;
    const my = t.my || {};
    const myLine = !t.my ? '' : my.status === 'maybe' ? 'Has dicho <b>quizá</b>. ¿Te animas?' :
      [my.distance ? `Corres <b>${esc(my.distance)}</b>${my.registered ? ' con dorsal' : ', <span class="hot">sin dorsal aún</span>'}` : 'Vas <b>a animar</b>',
        my.seats ? `llevas coche (${my.seats} plazas)` : my.ride_with ? `vas en el coche de ${esc(t.people.find(p => p.id === my.ride_with)?.name || 'alguien')}` : my.need_ride ? '<span class="hot">buscas coche</span>' : '',
        my.room ? 'necesitas cama' : ''].filter(Boolean).join(' · ');
    view.innerHTML = bar(esc(t.title)) + `
      <header class="trip-h">
        <div class="th-count"><b>${esc(c.big)}</b><span>${esc(c.small)}</span></div>
        <p class="eyebrow">${esc(t.race)}</p>
        <h1 class="title">${esc(t.title)}</h1>
        <p class="tc-d">${I.cal}${esc(range(t.start_date, t.end_date))} · ${esc(t.city)}</p>
        ${t.about ? `<p class="t-note">${esc(t.about)}</p>` : ''}
        <div class="facts3"><div><b>${t.going}</b><span>${t.going === 1 ? 'va' : 'van'}${t.maybe ? ` · ${t.maybe} quizá` : ''}</span></div><div><b>${t.plan_list.length}</b><span>${t.plan_list.length === 1 ? 'plan' : 'planes'}</span></div><div><b>${runners.length}</b><span>${runners.length === 1 ? 'corre' : 'corren'}</span></div></div>
        ${t.status === 'cancelled' ? `<div class="notice hot">${I.info}<span>Este viaje está cancelado.</span></div>` : ''}
      </header>
      ${t.my ? `<button class="chatc" id="chatc"><span class="chatc-i">${I.chat}<em id="chatn" hidden></em></span><span><b>Chat del grupo</b><small id="chatp">Habla con el grupo del viaje</small></span>${I.chev}</button>` : ''}
      ${t.my && open ? `<button class="mine" id="mine"><span class="ini s">${initial(S.me.name)}</span><span><small>Tu parte</small>${myLine}</span>${I.edit}</button>` : ''}
      <nav class="filters" role="tablist">${[['plan', 'Plan'], ['gente', 'Gente'], ['logistica', 'Coches y camas']].map(([k, l]) => `<button class="ftab" role="tab" data-tab2="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</nav>
      <div id="tabc">${tab === 'plan' ? planTab(t, open) : tab === 'gente' ? peopleTab(t) : logisticsTab(t, open, regd, runners.length)}</div>
      ${owner || (t.my && t.role !== 'owner') ? `<nav class="menu">
        ${owner && open ? `<button id="m-inv">${I.link}<span>Invitar al grupo</span><em>enlace</em>${I.chev}</button><button id="m-ed">${I.edit}<span>Editar el viaje</span>${I.chev}</button>` : ''}
        ${owner && t.status === 'open' ? `<button id="m-cn" class="bad">${I.trash}<span>Cancelar el viaje</span></button>` : ''}
        ${!owner && open ? `<button id="m-lv" class="bad">${I.out}<span>Salir del viaje</span></button>` : ''}
      </nav>` : ''}<div style="height:30px"></div>`;
    view.scrollTop = y;
    $('#bk').onclick = back;
    const inviteUrl = () => location.origin + location.pathname + '#unirse=' + t.code;
    const inviteTxt = `Vente a ${t.city}: ${t.title}. ${t.race}, ${range(t.start_date, t.end_date).toLowerCase()}. Mira los planes y apúntate:`;
    $('#sh').onclick = () => t.code ? share(inviteTxt, inviteUrl()) : null;
    $$('[data-tab2]', view).forEach(b => b.onclick = () => { S.tripTab[id] = b.dataset.tab2; renderTrip(id, true); });
    const on = (k, f) => { const b = $('#' + k); if (b) b.onclick = f; };
    on('mine', () => sheetMine(t));
    on('chatc', () => nav('chat=' + t.id));
    if (t.my) chatPreview(t.id);
    on('m-inv', () => sheetInvite(t, inviteUrl(), inviteTxt));
    on('m-ed', () => nav('viaje-editar=' + t.id));
    on('m-cn', async () => {
      if (!await confirmSheet({ k: 'Cancelar el viaje', h: `¿Cancelas «${t.title}»?`, p: `Las ${t.going + t.maybe} personas del grupo lo verán como cancelado. No se puede deshacer.`, ok: 'Cancelar el viaje', bad: true })) return;
      try { await D.cancelTrip(t.id); toast('Viaje cancelado.'); renderTrip(id); } catch (e) { fail(e); }
    });
    on('m-lv', async () => {
      if (!await confirmSheet({ k: 'Salir del viaje', h: '¿Te bajas del viaje?', p: 'Saldrás del grupo y de los planes a los que te apuntaste. Si llevabas gente en tu coche, volverán a buscar plaza.', ok: 'Salir del viaje', bad: true })) return;
      try { await D.leave(t.id); toast('Has salido del viaje.'); nav('', true); } catch (e) { fail(e); }
    });
    // pestaña plan
    $$('[data-join]', view).forEach(b => b.onclick = () => busy(b, async () => { const on = await D.togglePlan(b.dataset.join); toast(on ? '¡Apuntado al plan!' : 'Te has quitado del plan.'); renderTrip(id, true); }));
    $$('[data-pe]', view).forEach(b => b.onclick = () => sheetPlan(t, t.plan_list.find(p => p.id === b.dataset.pe)));
    on('fuelb', () => sheetFuel(t));
    $$('[data-paid]', view).forEach(b => b.onclick = () => busy(b, async () => { await D.fuelPaid(t.id, b.dataset.paid, !!b.dataset.v); toast(b.dataset.v ? 'Marcado como pagado.' : 'Marcado como pendiente.'); renderTrip(id, true); }));
    $$('[data-mypaid]', view).forEach(b => b.onclick = () => busy(b, async () => { await D.fuelPaid(t.id, S.me.id, !!b.dataset.mypaid); toast(b.dataset.mypaid ? '¡Apuntado! Tu conductor ya lo ve.' : 'Marcado como pendiente.'); renderTrip(id, true); }));
    const sc = $('#shirt'); if (sc) { const m = $('canvas', sc); drawShirt(m, t, true); if (document.fonts) document.fonts.ready.then(() => drawShirt(m, t, true)); sc.onclick = () => sheetShirt(t); }
    $$('[data-pd]', view).forEach(b => b.onclick = () => sheetPlan(t, null, b.dataset.pd));
    $$('[data-idea]', view).forEach(b => b.onclick = () => busy(b, async () => { const [kind, title, day, at_time, note] = IDEAS(t)[+b.dataset.idea]; await D.savePlan({ trip_id: t.id, kind, title, day, at_time, note, place: '', price: null }); toast(`«${title}» propuesto al grupo.`); renderTrip(id, true); }));
    $$('[data-who]', view).forEach(b => b.onclick = () => { const p = t.plan_list.find(x => x.id === b.dataset.who); openSheet(`<p class="sh-k">${esc(KIND[p.kind]?.[0] || 'Plan')}</p><h2 class="sh-h">${esc(p.title)}</h2><p class="sh-p">${plural(p.count, 'persona apuntada', 'personas apuntadas')}</p><div class="list">${p.who.map(n => `<div><span><b>${esc(n)}</b></span></div>`).join('')}</div>`); });
    // pestaña coches y camas
    $$('[data-ride]', view).forEach(b => b.onclick = () => busy(b, async () => { await D.ride(t.id, b.dataset.ride || null); toast(b.dataset.ride ? '¡Plaza cogida!' : 'Has dejado la plaza.'); renderTrip(id, true); }));
    on('rq', () => sheetMine(t));
  }

  // ideas con un toque para un viaje recién creado
  const IDEAS = t => {
    const eve = t.race_date > t.start_date ? addDays(t.race_date, -1) : t.race_date;
    return [['cena', 'Cena de pasta', eve, '21:00', 'La víspera, carga de hidratos todos juntos.'], ['visita', 'Recoger dorsales', eve, '11:00', ''],
      ['comida', 'Comida de celebración', t.race_date, '14:30', 'Medallas puestas.'], ['visita', 'Paseo por la ciudad', t.start_date === t.race_date ? t.race_date : t.start_date, '18:00', '']]
      .filter(([, title]) => !t.plan_list.some(p => p.title === title));
  };
  function ideasBox(t) {
    const ideas = IDEAS(t); if (t.plan_list.length > 2 || !ideas.length) return '';
    return `<div class="ideas"><b>Ideas para empezar el plan</b><p>Un toque y lo propones al grupo. Luego cada uno se apunta.</p><div class="chips">${ideas.map((x, i) => `<button type="button" class="chip" data-idea="${i}">${KIND[x[0]][1]}${esc(x[1])}</button>`).join('')}</div></div>`;
  }
  function planTab(t, open) {
    const runners = t.people.filter(p => p.status === 'going' && p.distance), cheer = t.people.filter(p => p.status === 'going' && !p.distance);
    const where = p => p.place ? `<p class="pc-pl">${I.pin}<a href="${mapUrl(p.place + ', ' + t.city)}" target="_blank" rel="noopener">${esc(p.place)}</a></p>` : '';
    const edit = p => p.mine_edit && open ? `<button class="pc-ed" data-pe="${esc(p.id)}" aria-label="Editar el plan">${I.edit}</button>` : '';
    const card = p => p.kind === 'carrera' ? `<article class="pc race">
        <header class="pc-h"><span class="pc-time">${p.at_time ? esc(p.at_time) : 'Hora por decidir'}</span><span class="pc-k">${KIND.carrera[1]}La carrera</span>${edit(p)}</header>
        <h4>${esc(p.title)}</h4>${where(p)}${p.note ? `<p class="pc-n">${esc(p.note)}</p>` : ''}
        <footer class="pc-f"><span class="pc-who">${avatars(runners.map(r => r.name), runners.length - Math.min(5, runners.length))}<span>${plural(runners.length, 'corre', 'corren')}${cheer.length ? ` · ${cheer.length} ${cheer.length === 1 ? 'anima' : 'animan'}` : ''}</span></span></footer></article>`
      : `<article class="pc${p.joined ? ' on' : ''}">
        <header class="pc-h"><span class="pc-time">${p.at_time ? esc(p.at_time) : 'Sin hora'}</span><span class="pc-k">${KIND[p.kind]?.[1] || ''}${esc(KIND[p.kind]?.[0] || 'Plan')}</span>${p.price != null ? `<span class="pc-pr">~${esc(euros(p.price))}</span>` : ''}${edit(p)}</header>
        <h4>${esc(p.title)}</h4>${where(p)}${p.note ? `<p class="pc-n">${esc(p.note)}</p>` : ''}
        <footer class="pc-f"><button class="pc-who" data-who="${esc(p.id)}">${avatars(p.who, p.count - Math.min(5, p.who.length))}<span>${p.count ? plural(p.count, 'se apunta', 'se apuntan') : 'Nadie aún'}</span></button>
          ${open ? `<button class="pc-j${p.joined ? ' on' : ''}" data-join="${esc(p.id)}">${p.joined ? `${I.check}Voy` : 'Me apunto'}</button>` : ''}</footer>
        <p class="pc-by">Lo propone ${esc(p.by || 'alguien')}</p></article>`;
    return (open ? ideasBox(t) : '') + daysList(t).map(d => {
      const ps = t.plan_list.filter(p => p.day === d), race = d === t.race_date, dt = D_(d);
      return `<section class="pday${race ? ' race' : ''}">
        <div class="pd-h"><div class="pd-n"><b>${dt.getDate()}</b><span>${esc(MON[dt.getMonth()].slice(0, 3))}</span></div>
          <div class="pd-t"><h3>${esc(cap(DOW[dt.getDay()]))}</h3><small>${ps.length ? plural(ps.length, 'plan', 'planes') : 'Sin planes todavía'}</small></div>
          ${race ? `<span class="pd-race">${KIND.carrera[1]}Día de carrera</span>` : ''}</div>
        <div class="tl">${ps.map(card).join('')}
          ${open ? `<button class="pc-add" data-pd="${esc(d)}">${I.plus}Proponer un plan el ${esc(DOW[dt.getDay()])}</button>` : ''}</div>
      </section>`;
    }).join('');
  }

  function personRow(p, t) {
    const tags = [p.distance ? `<span class="pt">${I.bib}${esc(p.distance)}${p.registered ? ' · dorsal' : ' · sin dorsal'}</span>` : '',
      p.seats ? `<span class="pt">${I.car}${p.seats} plazas</span>` : '', p.room ? `<span class="pt">${I.bed}cama</span>` : ''].join('');
    return `<div class="who"><span class="ini s">${initial(p.name)}</span><div><b>${esc(p.name)}</b>${p.id === S.me.id ? ' <span class="mute">(tú)</span>' : ''}<small>${p.role === 'owner' ? 'Organiza · ' : ''}${esc(p.city || '')}</small>${tags ? `<div class="pts">${tags}</div>` : ''}</div></div>`;
  }
  function peopleTab(t) {
    const going = t.people.filter(p => p.status === 'going'), maybe = t.people.filter(p => p.status === 'maybe');
    const byDist = t.distances.map(d => [d, going.filter(p => p.distance === d)]).filter(([, ps]) => ps.length);
    const cheer = going.filter(p => !p.distance || !t.distances.includes(p.distance));
    return byDist.map(([d, ps]) => `<section class="sec"><div class="sec-h"><h3>Corren ${esc(d)}</h3><span>${ps.filter(p => p.registered).length} de ${ps.length} con dorsal</span></div>${ps.map(p => personRow(p, t)).join('')}</section>`).join('') +
      (cheer.length ? `<section class="sec"><div class="sec-h"><h3>Vienen a animar</h3><span>${cheer.length}</span></div>${cheer.map(p => personRow(p, t)).join('')}</section>` : '') +
      (maybe.length ? `<section class="sec"><div class="sec-h"><h3>Quizá</h3><span>${maybe.length}</span></div>${maybe.map(p => personRow(p, t)).join('')}</section>` : '');
  }

  // alojamiento: búsqueda en Booking con la ciudad, las fechas y la gente (con el afiliado si está configurado)
  const CFG = window.NEXO_CONFIG || {};
  function stayUrl(t, n) {
    const out = t.end_date > t.start_date ? t.end_date : addDays(t.start_date, 1);
    const q = new URLSearchParams({ ss: t.city, checkin: t.start_date, checkout: out, group_adults: String(n), no_rooms: '1', group_children: '0' });
    if (CFG.BOOKING_AID) { q.set('aid', CFG.BOOKING_AID); q.set('label', 'nexo-viaje'); }
    return 'https://www.booking.com/searchresults.es.html?' + q.toString();
  }

  // camiseta del viaje: se dibuja en un lienzo (vista previa y archivo para la imprenta, fondo transparente)
  function drawShirt(cv, t, dark) {
    const W = 1800, H = 2000, x = cv.getContext('2d'), k = cv.width / W;
    const ink = dark ? '#ffffff' : '#0f1f45', acc = dark ? '#ffd23f' : '#1f4fe0', soft = dark ? 'rgba(255,255,255,.7)' : 'rgba(15,31,69,.65)';
    const F = '"Barlow Condensed", "Arial Narrow", sans-serif';
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center';
    const size = (txt, w, max, wt) => { let s = max; x.font = `${wt} ${s}px ${F}`; while (x.measureText(txt).width > w && s > 40) { s -= 4; x.font = `${wt} ${s}px ${F}`; } return s; };
    const wrap = (txt, w) => { const out = []; let l = ''; txt.split(/\s+/).forEach(v => { const tr = l ? l + ' ' + v : v; if (x.measureText(tr).width > w && l) { out.push(l); l = v; } else l = tr; }); if (l) out.push(l); return out; };
    let y = 220;
    x.fillStyle = acc; size(t.title.toUpperCase(), 1500, 76, 700); x.fillText(t.title.toUpperCase(), W / 2, y);
    x.fillStyle = ink; x.font = `800 220px ${F}`;
    let lines = wrap(t.race.toUpperCase(), 1560);
    if (lines.length > 2) { x.font = `800 160px ${F}`; lines = wrap(t.race.toUpperCase(), 1560).slice(0, 3); }
    const base = parseInt(x.font.split(' ')[1]);
    y += 50;
    lines.forEach(l => { const s = size(l, 1560, base, 800); y += s * .9; x.fillText(l, W / 2, y); });
    y += 110;
    x.fillStyle = acc; x.fillRect(W / 2 - 300, y - 40, 600, 10);
    x.fillStyle = ink; size('x', 1560, 84, 700); x.fillText(`${t.city.toUpperCase()} · ${t.race_date.split('-').reverse().join('.')}`, W / 2, y + 70);
    y += 230;
    const names = t.people.filter(p => p.status === 'going').map(p => p.name.toUpperCase() + (p.distance ? ' · ' + p.distance : '')).slice(0, 48);
    const cols = names.length > 24 ? 3 : names.length > 8 ? 2 : 1, rows = Math.max(1, Math.ceil(names.length / cols)), colW = 1560 / cols;
    const fs = Math.max(40, Math.min(74, Math.floor((H - y - 180) / rows / 1.3)));
    x.fillStyle = soft;
    names.forEach((n, i) => { const c = Math.floor(i / rows), r = i % rows; size(n, colW - 30, fs, 600); x.fillText(n, 120 + colW * c + colW / 2, y + r * fs * 1.3); });
    x.font = `600 40px ${F}`; x.fillText('ORGANIZADO CON NEXO', W / 2, H - 90);
  }
  function sheetShirt(t) {
    let dark = true;
    openSheet(`<p class="sh-k">Camiseta del viaje</p><h2 class="sh-h">${esc(t.title)}</h2>
      <div class="seg"><button type="button" data-c="1" aria-pressed="true">Camiseta oscura</button><button type="button" data-c="0" aria-pressed="false">Camiseta clara</button></div>
      <div class="shirt-big" id="sb"><canvas id="scv" width="900" height="1000"></canvas></div>
      <p class="hint" style="margin:0 0 14px">Se actualiza sola con quien se apunta. Descargadla cuando el grupo esté cerrado.</p>
      ${CFG.SHIRTS_URL ? `<a class="btn block" href="${esc(CFG.SHIRTS_URL)}" target="_blank" rel="noopener sponsored">${I.shirt}Pedir las camisetas</a>` : ''}
      <button class="btn ${CFG.SHIRTS_URL ? 'ghost ' : ''}block" id="sdl" style="margin-top:10px">Descargar el diseño (PNG)</button>`, b => {
      const cv = $('#scv', b), draw = () => { $('#sb', b).classList.toggle('light', !dark); drawShirt(cv, t, dark); };
      draw(); if (document.fonts) document.fonts.ready.then(draw);
      $$('[data-c]', b).forEach(e => e.onclick = () => { dark = e.dataset.c === '1'; $$('[data-c]', b).forEach(o => o.setAttribute('aria-pressed', o === e)); draw(); });
      $('#sdl', b).onclick = () => {
        const big = document.createElement('canvas'); big.width = 1800; big.height = 2000; drawShirt(big, t, dark);
        big.toBlob(bl => {
          if (!bl) return toast('No se ha podido descargar.', true);
          const a = document.createElement('a'); a.href = URL.createObjectURL(bl);
          a.download = 'camiseta-' + t.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + (dark ? '-oscura' : '-clara') + '.png';
          document.body.appendChild(a); a.click(); a.parentNode.removeChild(a); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Diseño descargado.');
        }, 'image/png');
      };
    });
  }

  // gasolina: lo que cuesta el coche, dividido entre quienes van (conductor incluido)
  const eur = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
  function sheetFuel(t) {
    const me = t.people.find(p => p.id === S.me.id) || {}, riders = t.people.filter(p => p.ride_with === S.me.id && p.status === 'going').length;
    openSheet(`<p class="sh-k">Gasolina del coche</p><h2 class="sh-h">¿Cuánto cuesta el viaje en tu coche?</h2>
      <p class="sh-p">Gasolina y peajes, ida y vuelta. Se divide entre todos los que vais en el coche, tú incluido.</p>
      <form class="form" id="ff">
        <div class="calc"><p class="lab">Calcúlalo (opcional)</p>
          <div class="calc-g">
            <label>Km de ida<input class="input" type="number" inputmode="decimal" min="0" max="3000" name="km" placeholder="530"></label>
            <label>Litros / 100 km<input class="input" type="number" inputmode="decimal" step="0.1" min="2" max="20" name="l" value="6.5"></label>
            <label>€ / litro<input class="input" type="number" inputmode="decimal" step="0.01" min="0.5" max="4" name="pr" placeholder="1,60"></label>
            <label>Peajes (€)<input class="input" type="number" inputmode="decimal" step="0.01" min="0" max="500" name="tl" value="0"></label>
          </div></div>
        <div class="field"><label for="fc">Total del coche (€)</label><input class="input big" id="fc" type="number" inputmode="decimal" step="0.01" min="0" max="2000" name="cost" value="${me.fuel_cost || ''}" placeholder="0" required></div>
        <p class="fsplit" id="fs"></p>
        <p class="err"></p><button class="btn block">Guardar</button>
        ${me.fuel_cost > 0 ? '<button type="button" class="link bad" id="f0" style="margin-top:14px">Quitar la gasolina</button>' : ''}</form>`, b => {
      const f = $('#ff', b), n = riders + 1;
      const split = () => { const c = parseFloat(f.cost.value); $('#fs', b).innerHTML = c > 0 ? `Entre ${n} ${n === 1 ? 'persona' : 'personas'}: <b>${eur(c / n)}</b> cada una.` : ''; };
      const calc = () => { const km = parseFloat(f.km.value), l = parseFloat(f.l.value), pr = parseFloat(f.pr.value), tl = parseFloat(f.tl.value) || 0; if (km > 0 && l > 0 && pr > 0) { f.cost.value = (Math.round((km * 2 * l / 100 * pr + tl) * 100) / 100).toFixed(2); split(); } };
      ['km', 'l', 'pr', 'tl'].forEach(k => f[k].oninput = calc); f.cost.oninput = split; split();
      const go = (v, msg) => busy(f.querySelector('.btn'), async () => { await D.fuel(t.id, v); closeSheet(); toast(msg); renderTrip(t.id, true); });
      f.onsubmit = ev => { ev.preventDefault(); const v = parseFloat(f.cost.value); if (!(v >= 0) || v > 2000) { $('.err', b).textContent = 'Pon una cantidad entre 0 y 2.000 €.'; return; } go(v, 'Gasolina guardada. Tus pasajeros ya ven lo que les toca.'); };
      const z = $('#f0', b); if (z) z.onclick = () => go(0, 'Gasolina quitada.');
    });
  }

  // ---------- chat del grupo ----------
  const SEEN = 'nexo-chat-seen';
  const seenGet = id => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}')[id] || 0; } catch (e) { return 0; } };
  const seenSet = (id, n) => { try { const o = JSON.parse(localStorage.getItem(SEEN) || '{}'); if ((o[id] || 0) < n) { o[id] = n; localStorage.setItem(SEEN, JSON.stringify(o)); } } catch (e) { /* nada */ } };
  const hhmm = iso => { const d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dayKey = iso => { const d = new Date(iso); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
  function dayLabel(iso) {
    const d = new Date(iso), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
    if (dayKey(iso) === dayKey(n.toISOString())) return 'Hoy';
    if (dayKey(iso) === dayKey(y.toISOString())) return 'Ayer';
    return cap(DOW[d.getDay()]) + ' ' + d.getDate() + ' de ' + MON[d.getMonth()];
  }
  const linkify = txt => esc(txt).replace(/(https?:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow">${u}</a>`).replace(/\n/g, '<br>');
  async function chatPreview(id) {
    try {
      const ms = await D.chat(id, null); const p = $('#chatp'), n = $('#chatn'); if (!p || !stillOn('v=' + id)) return;
      const last = ms[ms.length - 1], unread = ms.filter(m => !m.mine && m.id > seenGet(id)).length;
      p.textContent = last ? `${last.mine ? 'Tú' : last.name}: ${last.body}` : 'Aún no hay mensajes. ¡Rompe el hielo!';
      if (unread) { n.hidden = false; n.textContent = unread > 9 ? '9+' : unread; }
    } catch (e) { /* si el chat aún no está instalado, la tarjeta se queda con su texto */ }
  }
  async function renderChat(id) {
    S.screen = 'app'; fullScreen(); view.classList.add('chatv');
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2 id="ct">Chat del grupo</h2><span style="width:44px"></span></div>${loading}`;
    $('#bk').onclick = back;
    let t, ms;
    try { [t, ms] = await Promise.all([D.trip(id), D.chat(id, null)]); } catch (e) { return fail(e); }
    if (!stillOn('chat=' + id)) return;
    if (!t) { view.innerHTML = `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>Chat</h2><span style="width:44px"></span></div><div class="empty"><h4>Este chat no está disponible</h4><p>Solo pueden verlo quienes están en el viaje.</p></div>`; $('#bk').onclick = back; return; }
    const open = t.status === 'open';
    view.innerHTML = `<div class="topbar chat-top"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button>
        <div class="chat-tt"><h2>${esc(t.title)}</h2><small>${plural(t.going, 'persona', 'personas')} · ${esc(t.race)}</small></div><span style="width:44px"></span></div>
      <div class="msgs" id="msgs" aria-live="polite"></div>
      ${open ? `<form class="composer" id="cf"><textarea id="cm" rows="1" maxlength="1000" placeholder="Escribe al grupo…" aria-label="Mensaje"></textarea><button class="send" id="cs" aria-label="Enviar" disabled>${I.send}</button></form>`
        : '<p class="hint" style="text-align:center;padding:16px">Este viaje está cancelado: el chat es solo de lectura.</p>'}`;
    $('#bk').onclick = back;
    const box = $('#msgs');
    let lastId = 0, lastUser = null, lastDay = null;
    const nearBottom = () => view.scrollHeight - view.scrollTop - view.clientHeight < 140;
    const toBottom = () => { view.scrollTop = view.scrollHeight; requestAnimationFrame(() => { view.scrollTop = view.scrollHeight; }); };
    function add(list) {
      const html = list.map(m => {
        let out = '';
        const dk = dayKey(m.at);
        if (dk !== lastDay) { out += `<div class="mday"><span>${esc(dayLabel(m.at))}</span></div>`; lastDay = dk; lastUser = null; }
        const first = m.user !== lastUser; lastUser = m.user; lastId = Math.max(lastId, m.id);
        return out + `<div class="msg${m.mine ? ' me' : ''}${first ? ' first' : ''}" data-mid="${m.id}" ${m.can_delete ? 'data-del="1"' : ''}>
          ${!m.mine && first ? `<span class="m-av">${initial(m.name)}</span>` : '<span class="m-sp"></span>'}
          <div class="bub">${!m.mine && first ? `<b class="m-n">${esc(m.name)}</b>` : ''}<p>${linkify(m.body)}</p><time>${hhmm(m.at)}</time></div></div>`;
      }).join('');
      if (html) box.insertAdjacentHTML('beforeend', html);
      seenSet(id, lastId);
    }
    if (!ms.length) box.innerHTML = `<div class="chat-empty">${I.chat}<b>Empieza la conversación</b><p>Todo lo del viaje en un sitio: horarios, quién lleva qué, fotos de la carrera…</p></div>`;
    add(ms); toBottom();
    box.onclick = async ev => {
      const el = ev.target.closest('.msg[data-del]'); if (!el || ev.target.closest('a')) return;
      if (!await confirmSheet({ k: 'Mensaje', h: '¿Borrar este mensaje?', p: 'Desaparecerá para todo el grupo.', ok: 'Borrar', bad: true })) return;
      try { await D.chatDelete(+el.dataset.mid); el.remove(); toast('Mensaje borrado.'); } catch (e) { fail(e); }
    };
    async function poll() {
      if (!stillOn('chat=' + id)) return clearInterval(timer);
      try { const nw = await D.chat(id, lastId); if (nw.length && stillOn('chat=' + id)) { const stick = nearBottom(); $('.chat-empty', box)?.remove(); add(nw); if (stick) toBottom(); } } catch (e) { /* reintento en la siguiente vuelta */ }
    }
    const timer = setInterval(poll, 4000);
    const f = $('#cf'); if (!f) return;
    const ta = $('#cm'), sb = $('#cs');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; sb.disabled = !ta.value.trim(); };
    ta.oninput = grow;
    ta.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey && !('ontouchstart' in window)) { ev.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async ev => {
      ev.preventDefault(); const txt = ta.value.trim(); if (!txt) return;
      sb.disabled = true;
      try { await D.send(id, txt); ta.value = ''; grow(); await poll(); toBottom(); ta.focus(); } catch (e) { sb.disabled = false; fail(e); }
    };
  }

  function logisticsTab(t, open, regd, nRun) {
    const going = t.people.filter(p => p.status === 'going');
    const drivers = going.filter(p => p.seats > 0), seeking = going.filter(p => p.need_ride && !p.ride_with), beds = going.filter(p => p.room);
    const my = t.my, imGoing = my?.status === 'going';
    const dl = t.signup_deadline ? daysTo(t.signup_deadline) : null;
    const signup = `<section class="sec"><div class="sec-h"><h3>Inscripción</h3><span>${nRun ? `${regd} de ${nRun} con dorsal` : ''}</span></div>
      <div class="lcard">${I.bib}<div>${t.signup_deadline ? `<b class="${dl !== null && dl <= 14 && dl >= 0 ? 'hot' : ''}">${dl < 0 ? 'Inscripciones cerradas' : dl === 0 ? 'Las inscripciones cierran hoy' : `Cierran en ${plural(dl, 'día', 'días')}`}</b><small>${esc(cap(longDay(t.signup_deadline)))}</small>` : '<b>Sin fecha de cierre indicada</b>'}
        ${t.signup_url ? `<a class="btn ghost sm" href="${esc(t.signup_url)}" target="_blank" rel="noopener">Ir a la inscripción</a>` : ''}</div></div></section>`;
    const cars = `<section class="sec"><div class="sec-h"><h3>Coches</h3><span>${drivers.reduce((a, d) => a + d.seats - going.filter(r => r.ride_with === d.id).length, 0)} plazas libres</span></div>
      ${drivers.map(d => {
        const riders = going.filter(r => r.ride_with === d.id), free = d.seats - riders.length, mineCar = my?.ride_with === d.id;
        const myCar = d.id === S.me.id, share = d.fuel_cost > 0 ? d.fuel_cost / (riders.length + 1) : 0, paidN = riders.filter(r => r.fuel_paid).length;
        const seat = r => r ? (myCar && d.fuel_cost > 0 ? `<button class="seat on${r.fuel_paid ? ' paid' : ''}" data-paid="${esc(r.id)}" data-v="${r.fuel_paid ? '' : '1'}" aria-pressed="${r.fuel_paid}">${r.fuel_paid ? I.check : ''}${esc(r.name)}</button>` : `<span class="seat on${r.fuel_paid && d.fuel_cost > 0 ? ' paid' : ''}">${r.fuel_paid && d.fuel_cost > 0 ? I.check : ''}${esc(r.name)}</span>`) : '<span class="seat">Libre</span>';
        const fuel = d.fuel_cost > 0 ? `<div class="fuel">${I.fuel}<span><b>${eur(d.fuel_cost)}</b> de gasolina y peajes · <b>${eur(share)}</b> cada uno${riders.length ? ` · ${paidN} de ${riders.length} ${riders.length === 1 ? 'ha pagado' : 'han pagado'}` : ''}</span></div>` : '';
        const owe = mineCar && d.fuel_cost > 0 ? (my.fuel_paid ? `<div class="owe ok">${I.check}<span>Ya le has pagado <b>${eur(share)}</b> a ${esc(d.name)}.</span><button class="link" data-mypaid="">Deshacer</button></div>`
          : `<div class="owe"><span>Le debes <b>${eur(share)}</b> a ${esc(d.name)}<small>Págale por Bizum o en mano y márcalo aquí.</small></span><button class="btn sm" data-mypaid="1">Ya le he pagado</button></div>`) : '';
        return `<div class="car${mineCar ? ' on' : ''}"><div class="car-h">${I.car}<b>Coche de ${esc(d.name)}${myCar ? ' (tú)' : ''}</b><span class="${free ? '' : 'hot'}">${free ? plural(free, 'plaza libre', 'plazas libres') : 'Lleno'}</span></div>
          <div class="seats">${Array.from({ length: d.seats }, (_, i) => seat(riders[i])).join('')}</div>${fuel}${owe}
          ${myCar && open ? `<button class="btn ghost sm" id="fuelb">${I.fuel}${d.fuel_cost > 0 ? 'Cambiar la gasolina' : 'Dividir la gasolina'}</button>${d.fuel_cost > 0 && riders.length ? '<small class="hint" style="display:block;margin:8px 0 0 30px">Toca un nombre para marcar que te ha pagado.</small>' : ''}` : ''}
          ${open && imGoing && !my.seats && d.id !== S.me.id ? (mineCar ? '<button class="link bad" data-ride="">Dejar mi plaza</button>' : free ? `<button class="btn ghost sm" data-ride="${esc(d.id)}">Voy con ${esc(d.name)}</button>` : '') : ''}</div>`;
      }).join('') || '<p class="hint" style="padding:12px 0">Nadie ha dicho todavía que lleva coche.</p>'}
      ${seeking.length ? `<div class="notice">${I.info}<span><b>Buscan plaza:</b> ${seeking.map(p => esc(p.name)).join(', ')}.</span></div>` : ''}
      ${open && t.my ? `<button class="link" id="rq" style="margin-top:12px">${my.seats ? 'Cambiar las plazas de mi coche' : 'Llevo coche / busco plaza'}</button>` : ''}</section>`;
    const stay = `<section class="sec"><div class="sec-h"><h3>Dónde dormís</h3><span>${plural(beds.length, 'necesita cama', 'necesitan cama')}</span></div>
      <div class="lcard">${I.bed}<div><b>${t.stay_note ? esc(t.stay_note) : 'Aún sin alojamiento decidido'}</b><small>${beds.length ? beds.map(p => esc(p.name)).join(', ') : 'Nadie ha pedido cama todavía.'}</small>
        ${open ? `<a class="btn ghost sm" href="${esc(stayUrl(t, Math.max(beds.length, 1)))}" target="_blank" rel="noopener sponsored">Buscar alojamiento en ${esc(t.city)}</a>${CFG.BOOKING_AID ? '<small class="aff">Enlace a Booking. Si reserváis desde aquí, Nexo recibe una pequeña comisión y a vosotros os cuesta lo mismo.</small>' : ''}` : ''}</div></div></section>`;
    const shirt = `<section class="sec"><div class="sec-h"><h3>Camiseta del viaje</h3><span>con los nombres</span></div>
      <button class="shirt-c" id="shirt"><canvas width="360" height="400" aria-hidden="true"></canvas><span><b>La camiseta de ${esc(t.title)}</b><small>La carrera, la fecha y los nombres de los ${going.length} que vais. Descargadla o pedidla para todo el grupo.</small></span>${I.chev}</button></section>`;
    return (t.distances.length ? signup : '') + cars + stay + shirt;
  }

  // tu parte del viaje
  function sheetMine(t) {
    const m = { status: 'going', distance: '', registered: false, room: false, seats: 0, need_ride: false, ...(t.my || {}) };
    let mode = m.seats > 0 ? 'car' : (m.need_ride || m.ride_with) ? 'ride' : 'own';
    openSheet(`<p class="sh-k">Tu parte del viaje</p><h2 class="sh-h">${esc(t.title)}</h2>
      <form class="form" id="mf">
        <div class="seg"><button type="button" data-st="going" aria-pressed="${m.status === 'going'}">Voy</button><button type="button" data-st="maybe" aria-pressed="${m.status === 'maybe'}">Quizá</button></div>
        ${t.distances.length ? `<div class="field"><span class="lab">¿Corres?</span><div class="chips" id="dc"><button type="button" class="chip" data-d="" aria-pressed="${!m.distance}">Vengo a animar</button>${t.distances.map(d => `<button type="button" class="chip" data-d="${esc(d)}" aria-pressed="${m.distance === d}">${esc(d)}</button>`).join('')}</div></div>
        <label class="check" id="rgw" ${m.distance ? '' : 'hidden'}><input type="checkbox" name="registered" ${m.registered ? 'checked' : ''}> Ya tengo dorsal</label>` : ''}
        <label class="check"><input type="checkbox" name="room" ${m.room ? 'checked' : ''}> Necesito cama en el alojamiento del grupo</label>
        <div class="field" id="trw"><span class="lab">¿Cómo vas?</span><div class="radios">
          <label class="radio"><input type="radio" name="mode" value="car" ${mode === 'car' ? 'checked' : ''}><div><b>Llevo coche</b><small>Ofrezco plazas al grupo</small></div><span></span></label>
          <label class="radio"><input type="radio" name="mode" value="ride" ${mode === 'ride' ? 'checked' : ''}><div><b>Busco plaza en un coche</b><small>Luego eliges en «Coches y camas»</small></div><span></span></label>
          <label class="radio"><input type="radio" name="mode" value="own" ${mode === 'own' ? 'checked' : ''}><div><b>Voy por mi cuenta</b><small>Tren, avión, ya estoy allí…</small></div><span></span></label></div></div>
        <div class="field" id="sw" ${mode === 'car' ? '' : 'hidden'}><span class="lab">Plazas libres en tu coche</span><div class="stepper"><button type="button" data-s="-1" aria-label="Menos">−</button><output id="so">${Math.max(1, m.seats || 3)}</output><button type="button" data-s="1" aria-label="Más">+</button></div></div>
        <p class="err"></p><button class="btn block">Guardar</button></form>`, b => {
      const f = $('#mf', b); let seats = Math.max(1, m.seats || 3);
      const sync = () => { $('#trw', b).hidden = m.status !== 'going'; $('#sw', b).hidden = m.status !== 'going' || mode !== 'car'; const rg = $('#rgw', b); if (rg) rg.hidden = !m.distance; };
      $$('[data-st]', b).forEach(x => x.onclick = () => { m.status = x.dataset.st; $$('[data-st]', b).forEach(y => y.setAttribute('aria-pressed', y === x)); sync(); });
      $$('[data-d]', b).forEach(x => x.onclick = () => { m.distance = x.dataset.d; $$('[data-d]', b).forEach(y => y.setAttribute('aria-pressed', y === x)); sync(); });
      $$('[name=mode]', b).forEach(x => x.onchange = () => { mode = x.value; sync(); });
      $$('[data-s]', b).forEach(x => x.onclick = () => { seats = Math.max(1, Math.min(8, seats + +x.dataset.s)); $('#so', b).textContent = seats; });
      sync();
      f.onsubmit = ev => {
        ev.preventDefault();
        busy(f.querySelector('.btn'), async () => {
          await D.setMe(t.id, { status: m.status, distance: m.distance, registered: !!(m.distance && f.registered?.checked), room: f.room.checked, seats: m.status === 'going' && mode === 'car' ? seats : 0, need_ride: m.status === 'going' && mode === 'ride' });
          closeSheet(); toast('Guardado. El grupo ya lo ve.'); if (mode === 'ride' && m.status === 'going') S.tripTab[t.id] = 'logistica'; renderTrip(t.id, true);
        });
      };
    });
  }

  // invitar
  function sheetInvite(t, url, text) {
    openSheet(`<p class="sh-k">Invitar al grupo</p><h2 class="sh-h">Pásalo por el grupo de WhatsApp</h2><p class="sh-p">Con este enlace cualquiera puede unirse al viaje. Código: <b class="mono">${esc(t.code)}</b></p>
      ${(() => { try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return `<div class="qrbox">${q.createSvgTag(5, 0)}</div>`; } catch (e) { return ''; } })()}
      <button class="btn block" id="sh2">${I.share}Compartir el enlace</button><button class="btn ghost block" id="cp" style="margin-top:10px">Copiar el enlace</button>`, b => {
      $('#sh2', b).onclick = () => share(text, url);
      $('#cp', b).onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Enlace copiado.'); } catch (e) { toast('No se ha podido copiar.', true); } };
    });
  }
  async function share(text, url) {
    try {
      if (navigator.share) return await navigator.share({ title: 'Nexo', text, url });
      await navigator.clipboard.writeText(text + ' ' + url); toast('Enlace copiado.');
    } catch (e) { if (e?.name !== 'AbortError') toast('No se ha podido compartir.', true); }
  }

  // proponer o cambiar un plan
  function sheetPlan(t, p, day) {
    const race = p?.kind === 'carrera';
    const x = p ? { ...p } : { day: day || t.start_date, at_time: '', title: '', place: '', kind: 'cena', note: '', price: null };
    openSheet(`<p class="sh-k">${race ? 'La carrera' : p ? 'Cambiar el plan' : 'Proponer un plan'}</p><h2 class="sh-h">${race ? esc(p.title) : p ? esc(p.title) : '¿Qué hacemos?'}</h2>
      <form class="form" id="plf">
        ${race ? '' : `<div class="field"><span class="lab">Tipo</span><div class="chips kinds">${PLAN_KINDS.map(k => `<button type="button" class="chip" data-k="${k}" aria-pressed="${x.kind === k}">${KIND[k][1]}${KIND[k][0]}</button>`).join('')}</div></div>
        <div class="field"><label for="ptt">Qué</label><input class="input" id="ptt" name="title" maxlength="60" value="${esc(x.title)}" placeholder="Ej.: Cena de pasta, tapeo por el centro…"></div>
        <div class="field"><span class="lab">Día</span><div class="chips">${daysList(t).map(d => `<button type="button" class="chip" data-day="${d}" aria-pressed="${x.day === d}">${esc(shortDay(d))}</button>`).join('')}</div></div>`}
        <div class="two"><div class="field"><label for="pti">Hora <span class="lab-x">(opcional)</span></label><input class="input" id="pti" name="time" type="time" step="300" value="${esc(x.at_time || '')}"></div>
          ${race ? '<div></div>' : `<div class="field"><label for="ppr">Precio aprox. € <span class="lab-x">(opcional)</span></label><input class="input" id="ppr" name="price" type="number" inputmode="numeric" min="0" max="999" value="${x.price ?? ''}"></div>`}</div>
        <div class="field"><label for="ppl">${race ? 'Salida' : 'Dónde'} <span class="lab-x">(opcional)</span></label><input class="input" id="ppl" name="place" maxlength="120" value="${esc(x.place || '')}" placeholder="${race ? 'Ej.: Estadio de La Cartuja' : 'Nombre del sitio o dirección'}"></div>
        <div class="field"><label for="pno">Nota <span class="lab-x">(opcional)</span></label><textarea class="input" id="pno" name="note" maxlength="300" placeholder="${race ? 'Dónde quedáis antes, dónde animar…' : 'Reservar mesa, qué llevar…'}">${esc(x.note || '')}</textarea></div>
        <p class="err"></p><button class="btn block">${p ? 'Guardar' : 'Proponer al grupo'}</button>
        ${p && !race ? '<p class="fine"><button type="button" class="link bad" id="pdel">Quitar este plan</button></p>' : ''}</form>`, b => {
      const f = $('#plf', b), err = f.querySelector('.err');
      $$('[data-k]', b).forEach(y => y.onclick = () => { x.kind = y.dataset.k; $$('[data-k]', b).forEach(z => z.setAttribute('aria-pressed', z === y)); });
      $$('[data-day]', b).forEach(y => y.onclick = () => { x.day = y.dataset.day; $$('[data-day]', b).forEach(z => z.setAttribute('aria-pressed', z === y)); });
      f.onsubmit = ev => {
        ev.preventDefault(); err.textContent = '';
        const title = race ? p.title : f.title.value.trim();
        if (title.length < 2) return err.textContent = 'Escribe qué plan propones.';
        const pr = race || f.price.value === '' ? null : Math.max(0, Math.min(999, Math.round(+f.price.value)));
        busy(f.querySelector('.btn'), async () => {
          await D.savePlan({ id: p?.id, trip_id: t.id, day: race ? p.day : x.day, at_time: f.time.value.slice(0, 5), title, place: f.place.value, kind: race ? 'carrera' : x.kind, note: f.note.value, price: pr });
          closeSheet(); toast(p ? 'Plan guardado.' : 'Plan propuesto. ¡A ver quién se apunta!'); S.tripTab[t.id] = 'plan'; renderTrip(t.id, true);
        });
      };
      const del = $('#pdel', b); if (del) del.onclick = async () => {
        if (!await confirmSheet({ k: 'Quitar el plan', h: `¿Quitas «${p.title}»?`, p: p.count > 1 ? `${p.count} personas se habían apuntado.` : 'Desaparecerá del plan del viaje.', ok: 'Quitar', bad: true })) return;
        try { await D.deletePlan(p.id); toast('Plan quitado.'); renderTrip(t.id, true); } catch (e) { fail(e); }
      };
    });
  }

  // ---------- crear o editar un viaje ----------
  async function renderTripForm(id) {
    S.screen = 'app'; fullScreen();
    let t;
    if (id) { view.innerHTML = loading; try { t = await D.trip(id); } catch (e) { fail(e); } if (!t || t.role !== 'owner') return back(); }
    const x = t ? { ...t, distances: [...t.distances] } : { title: '', race: '', city: '', race_date: '', start_date: '', end_date: '', distances: ['21K'], about: '', signup_url: '', signup_deadline: '', stay_note: '' };
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="x" aria-label="Cerrar">${I.close}</button><h2>${id ? 'Editar el viaje' : 'Nuevo viaje'}</h2><span class="sp40"></span></div>
      <div class="top" style="padding-top:6px"><h1 class="title">${id ? 'Tu <i>viaje</i>' : 'Organiza el <i>viaje</i>'}</h1>${id ? '' : '<p class="lede">La carrera es el centro, pero el plan es de todos: después cada uno propone cenas, visitas y lo que surja.</p>'}</div>
      <form class="form" id="tf" novalidate style="margin-top:12px">
        <div class="field"><label for="tr">Carrera</label><input class="input" id="tr" name="race" maxlength="80" value="${esc(x.race)}" placeholder="Ej.: Maratón de Sevilla"></div>
        <div class="field"><label for="tci">Ciudad</label><input class="input" id="tci" name="city" list="cities" maxlength="60" value="${esc(x.city)}" placeholder="Sevilla"></div>
        <datalist id="cities">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div class="field"><label for="tti">Nombre del viaje</label><input class="input" id="tti" name="title" maxlength="60" value="${esc(x.title)}" placeholder="Ej.: Finde en Sevilla"><p class="hint">Lo que verá el grupo en la invitación.</p></div>
        <div class="field"><label for="trd">Día de la carrera</label><input class="input" id="trd" name="race_date" type="date" value="${esc(x.race_date)}"></div>
        <div class="two"><div class="field"><label for="tsd">Salís el</label><input class="input" id="tsd" name="start_date" type="date" value="${esc(x.start_date)}"></div>
          <div class="field"><label for="ted">Volvéis el</label><input class="input" id="ted" name="end_date" type="date" value="${esc(x.end_date)}"></div></div>
        <div class="field"><span class="lab">Distancias <span class="lab-x">· las que corre el grupo</span></span><div class="chips" id="dch">${DISTANCES.map(d => `<button type="button" class="chip" data-dd="${d}" aria-pressed="${x.distances.includes(d)}">${d}</button>`).join('')}</div></div>
        <div class="field"><label for="tab">El plan en dos líneas <span class="lab-x">(opcional)</span></label><textarea class="input" id="tab" name="about" maxlength="500" placeholder="Salimos el viernes, cena de pasta, tapeo el sábado y celebración después de la carrera.">${esc(x.about)}</textarea></div>
        <div class="field"><label for="tst">Alojamiento <span class="lab-x">(opcional)</span></label><input class="input" id="tst" name="stay_note" maxlength="300" value="${esc(x.stay_note)}" placeholder="Ej.: Piso para 10 en Triana, 2 noches, ~55 €"></div>
        <div class="field"><label for="tur">Enlace de inscripción <span class="lab-x">(opcional)</span></label><input class="input" id="tur" name="signup_url" type="url" maxlength="300" value="${esc(x.signup_url)}" placeholder="https://"></div>
        <div class="field"><label for="tdl">Cierre de inscripciones <span class="lab-x">(opcional)</span></label><input class="input" id="tdl" name="signup_deadline" type="date" value="${esc(x.signup_deadline || '')}"></div>
        <p class="err" id="terr"></p>
        <button class="btn block" type="submit">${id ? 'Guardar' : 'Crear el viaje'}</button>
      </form>`;
    $('#x').onclick = back;
    const f = $('#tf');
    // al elegir el día de carrera, propone viernes a domingo
    f.race_date.onchange = () => {
      const r = f.race_date.value; if (!r) return; const dw = D_(r).getDay();
      if (!f.start_date.value || f.start_date.value > r) f.start_date.value = addDays(r, dw === 0 ? -2 : -1);
      if (!f.end_date.value || f.end_date.value < r) f.end_date.value = r;
      if (!f.title.value && f.city.value) f.title.value = 'Finde en ' + f.city.value.trim();
    };
    f.city.onchange = () => { if (!f.title.value && f.city.value) f.title.value = 'Finde en ' + f.city.value.trim(); };
    $$('[data-dd]', f).forEach(b => b.onclick = () => { const d = b.dataset.dd, i = x.distances.indexOf(d); if (i >= 0) x.distances.splice(i, 1); else if (x.distances.length < 4) x.distances.push(d); else return toast('Como mucho 4 distancias.', true); b.setAttribute('aria-pressed', i < 0); });
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#terr'); e.textContent = '';
      const v = { title: f.title.value.trim(), race: f.race.value.trim(), city: f.city.value.trim(), race_date: f.race_date.value, start_date: f.start_date.value || f.race_date.value, end_date: f.end_date.value || f.race_date.value,
        distances: DISTANCES.filter(d => x.distances.includes(d)), about: f.about.value, stay_note: f.stay_note.value, signup_url: f.signup_url.value.trim(), signup_deadline: f.signup_deadline.value || null };
      if (v.race.length < 3) return e.textContent = 'Escribe el nombre de la carrera.';
      if (v.city.length < 2) return e.textContent = 'Escribe la ciudad.';
      if (v.title.length < 3) return e.textContent = 'Ponle nombre al viaje.';
      if (!v.race_date) return e.textContent = 'Elige el día de la carrera.';
      if (v.start_date > v.race_date || v.race_date > v.end_date) return e.textContent = 'La carrera tiene que caer entre el día que salís y el que volvéis.';
      if (v.signup_url && !/^https?:\/\//i.test(v.signup_url)) return e.textContent = 'El enlace tiene que empezar por https://';
      v.city = CITIES.find(c => c.toLowerCase() === v.city.toLowerCase()) || v.city;
      await busy(f.querySelector('[type=submit]'), async () => {
        const nid = await D.saveTrip({ id, ...v });
        if (id) { toast('Viaje guardado.'); history.back(); }
        else { toast('¡Viaje creado! Invita al grupo y proponed planes.'); history.replaceState(null, '', '#v=' + nid); S.fromApp = false; route(); }
      });
    };
  }

  // ---------- perfil ----------
  async function renderMe() {
    S.screen = 'app'; tabScreen();
    await refreshMe(); if (!stillOn('perfil')) return;
    const m = S.me;
    view.innerHTML = `<header class="me-h"><span class="ini">${initial(m.name)}</span><div><h1>${esc(m.name)}</h1><p>Sales desde ${esc(m.city)}</p></div></header>
      <section class="relcard">
        <div class="lab">Tus viajes con el grupo</div>
        <div class="relbig">${m.trips || 0}<small> ${m.trips === 1 ? 'viaje' : 'viajes'}</small></div>
        <p class="relnote">${m.trips ? 'Cada carrera, una excusa para un finde con tu gente.' : 'Organiza el primero o pide a alguien su enlace.'}</p>
        <div class="stats"><div><b>${m.done || 0}</b><span>${m.done === 1 ? 'terminado' : 'terminados'}</span></div><div><b>${m.cities || 0}</b><span>${m.cities === 1 ? 'ciudad' : 'ciudades'}</span></div><div><b>${Math.max(0, (m.trips || 0) - (m.done || 0))}</b><span>por venir</span></div></div>
      </section>
      <nav class="menu">
        <button id="m-nt">${I.plus}<span>Organizar un viaje</span>${I.chev}</button>
        <button id="m-ed">${I.edit}<span>Editar perfil</span>${I.chev}</button>
        <button id="m-ho">${I.help}<span>Cómo funciona</span>${I.chev}</button>
        <button id="m-so">${I.out}<span>Cerrar sesión</span></button>
        <button id="m-de" class="bad">${I.trash}<span>Borrar mi cuenta</span></button>
      </nav>
      <p class="foot">Nexo${D.demo ? ' · modo demo' : ''}</p>`;
    $('#m-nt').onclick = () => nav('viaje-nuevo');
    $('#m-ed').onclick = () => { S.fromApp = true; renderOnboarding(true); };
    $('#m-ho').onclick = sheetHowTo;
    $('#m-so').onclick = () => D.signOut();
    $('#m-de').onclick = async () => {
      if (!await confirmSheet({ k: 'Borrar cuenta', h: '¿Borras tu cuenta?', p: 'Se borran tu perfil y tu parte en todos los viajes. Los viajes que organizas se quedan sin responsable. No se puede deshacer.', ok: 'Borrar para siempre', bad: true })) return;
      try { await D.deleteMe(); await D.signOut(); } catch (e) { fail(e); }
    };
  }
  function sheetHowTo() {
    openSheet(`<p class="sh-k">Cómo funciona</p><h2 class="sh-h">Ir juntos a la carrera</h2>
      <ol class="steps">
        <li><div><b>Alguien organiza el viaje</b><span>Elige la carrera, los días y comparte el enlace por el grupo.</span></div></li>
        <li><div><b>Cada uno dice su parte</b><span>Si va o quizá, si corre y a qué distancia, si tiene dorsal, si necesita cama.</span></div></li>
        <li><div><b>Entre todos, el plan</b><span>Cualquiera propone una cena, una visita o la celebración, y los demás se apuntan.</span></div></li>
        <li><div><b>Coches y camas, sin líos</b><span>Quien lleva coche ofrece plazas y quien busca, coge una. Ves quién necesita cama.</span></div></li>
      </ol><button class="btn block" id="ok">Entendido</button>`, b => { $('#ok', b).onclick = closeSheet; });
  }

  boot();
})();

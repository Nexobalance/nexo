// =============================================================
//  NEXO · clubes de running
//  Que venga quien dice que viene, que entre gente nueva y que el
//  club gane algo con el bar de después.
// =============================================================
(function () {
  'use strict';
  const D = window.data;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), scrim = $('#scrim'), sheetBody = $('#sheetBody'), toastEl = $('#toast');
  const S = { me: null, screen: 'boot', tab: 'home', fromApp: false };
  const LATE_H = 12;

  const CITIES = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza', 'Málaga', 'Murcia', 'Palma', 'Las Palmas de Gran Canaria', 'Bilbao', 'Alicante', 'Córdoba', 'Valladolid', 'Vigo', 'Gijón', 'A Coruña', 'Vitoria-Gasteiz', 'Granada', 'Elche', 'Oviedo', 'Santa Cruz de Tenerife', 'Pamplona', 'Almería', 'San Sebastián', 'Santander', 'Burgos', 'Castellón de la Plana', 'Albacete', 'Logroño', 'Badajoz', 'Salamanca', 'Huelva', 'Marbella', 'León', 'Tarragona', 'Cádiz', 'Jaén', 'Ourense', 'Girona', 'Lugo', 'Cáceres', 'Toledo', 'Santiago de Compostela', 'Pontevedra', 'Segovia', 'Ávila', 'Guadalajara', 'Huesca', 'Teruel', 'Soria', 'Cuenca', 'Zamora', 'Palencia'];
  const PACES = ['4:00', '4:15', '4:30', '4:45', '5:00', '5:15', '5:30', '5:45', '6:00', '6:15', '6:30', '6:45', '7:00', '7:30'];
  const paceSec = p => { const [m, s] = String(p).split(':').map(Number); return m * 60 + (s || 0); };

  // ---------- iconos (trazo propio, 24×24) ----------
  const I = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M5 8h12v5a6 6 0 01-12 0V8zM17 10h1.5a2.5 2.5 0 010 5H17M8 3v2M12 3v2"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    qr: '<svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2"/></svg>',
    scan: '<svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    store: '<svg viewBox="0 0 24 24"><path d="M4 9l1.5-5h13L20 9M4 9h16M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9M5 12v8h14v-8M10 20v-5h4v5"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20h16M7 16v-4M12 16V7M17 16v-7"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 3l3 3-3 3M20 6H8a4 4 0 00-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 004-4v-1"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.5M12 17h.01"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .6 3.2 2.4 3.6 5.5"/></svg>',
    ig: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M17 7h.01"/></svg>'
  };

  // ---------- fechas ----------
  const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DOW3 = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const d0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = d => Math.round((d0(d) - d0(new Date())) / 864e5);
  const hhmm = d => new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const longDate = d => { d = new Date(d); return `${DOW[d.getDay()]} ${d.getDate()} de ${MON[d.getMonth()]}`; };
  const dayName = d => { const n = dayDiff(d); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : cap(DOW[new Date(d).getDay()]); };
  const whenLine = d => { const n = dayDiff(d); return n >= -1 && n <= 1 ? `${dayName(d)}, ${longDate(d)}` : cap(longDate(d)); };
  const endOf = s => new Date(s.starts_at).getTime() + s.duration_min * 6e4;
  const isOver = s => Date.now() > endOf(s) + 2 * 36e5;
  const inWindow = s => !isOver(s) && Date.now() >= new Date(s.starts_at).getTime() - 36e5;
  const durTxt = m => m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`;
  const km = v => v == null ? '' : `${String(+v).replace('.', ',')} km`;
  const paceRange = ps => { if (!ps?.length) return ''; const s = [...ps].sort((a, b) => paceSec(a) - paceSec(b)); return s.length > 1 ? `${s[0]}–${s[s.length - 1]}` : s[0]; };

  // ---------- mensajes legibles ----------
  function msg(e) {
    const m = String(e?.message || e || '');
    if (/Invalid login/i.test(m)) return 'Email o contraseña incorrectos.';
    if (/already registered|already been registered/i.test(m)) return 'Ya hay una cuenta con ese email.';
    if (/Email not confirmed/i.test(m)) return 'Confirma tu email: te hemos enviado un enlace.';
    if (/Password should be|at least 6/i.test(m)) return 'La contraseña necesita al menos 6 caracteres.';
    if (/rate limit|security purposes/i.test(m)) return 'Demasiados intentos. Espera un minuto.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión. Inténtalo de nuevo.';
    if (e?.code === 'PGRST202' || /Could not find the function|schema cache/i.test(m)) return 'Falta preparar la base de datos: ejecuta clubes.sql en Supabase.';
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
  const loading = '<div class="boot" style="height:40vh"><div class="spin"></div></div>';
  const mapUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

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
  // pestañas: #  (inicio), #clubes, #perfil · pantallas: #s=<id>, #club=<id>, #panel=<id>, #semana=<club>.<serie|nueva>, #puntual=<club>, #club-nuevo, #club-editar=<id>
  const TAB_HASH = { home: '', clubs: 'clubes', me: 'perfil' };
  function setTab(t) { S.tab = t; $$('button', tabs).forEach(b => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
  $$('button', tabs).forEach(b => b.addEventListener('click', () => nav(TAB_HASH[b.dataset.tab], true)));
  function nav(h, reset) { if (reset) S.fromApp = false; else S.fromApp = true; if (location.hash.slice(1) === h) route(); else location.hash = h; }
  function back() { if (S.fromApp && history.length > 1) history.back(); else location.hash = TAB_HASH[S.tab] || ''; }
  const hashNow = () => decodeURIComponent(location.hash.slice(1));
  function route() {
    const h = hashNow(); let m;
    closeSheet();
    if ((m = h.match(/^c=([^.]+)\.(\d{6})$/))) { history.replaceState(null, '', location.pathname + location.search + '#s=' + m[1]); return checkinFromLink(m[1], m[2]); }
    if ((m = h.match(/^s=(.+)$/))) return renderSession(m[1]);
    if ((m = h.match(/^club=(.+)$/))) return renderClub(m[1]);
    if ((m = h.match(/^panel=(.+)$/))) return renderStats(m[1]);
    if ((m = h.match(/^semana=([^.]+)\.(.+)$/))) return renderSeriesForm(m[1], m[2]);
    if ((m = h.match(/^puntual=(.+)$/))) return renderOneOffForm(m[1]);
    if ((m = h.match(/^club-editar=(.+)$/))) return renderClubForm(m[1]);
    if (h === 'club-nuevo') return renderClubForm(null);
    if (h === 'clubes') { setTab('clubs'); return renderClubs(); }
    if (h === 'perfil') { setTab('me'); return renderMe(); }
    setTab('home'); return renderHome();
  }
  window.addEventListener('hashchange', () => { if (S.me) route(); });
  const fullScreen = () => { tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0; };
  const tabScreen = () => { tabs.hidden = false; view.className = 'view'; view.scrollTop = 0; };
  const stillOn = h => hashNow() === h;

  // ---------- arranque ----------
  async function boot() {
    D.onAuth((ev) => {
      if (ev === 'PASSWORD_RECOVERY') return sheetNewPassword();
      if (ev === 'SIGNED_IN' && S.screen === 'auth') return loadMe();
      if (ev === 'SIGNED_OUT') { S.me = null; tabs.hidden = true; closeSheet(); renderAuth(); }
    });
    try { const u = await D.session(); if (!u) return renderAuth(); await loadMe(); } catch (e) { renderError(e); }
  }
  async function loadMe() {
    S.screen = 'loading';
    try { S.me = await D.me(); } catch (e) { return renderError(e); }
    if (!S.me) return renderOnboarding();
    S.screen = 'app'; route();
    if (!localStorage.getItem('nexo-clubes-howto')) { localStorage.setItem('nexo-clubes-howto', '1'); setTimeout(sheetHowTo, 500); }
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
    view.innerHTML = `<div class="auth">${brand}
      <h1>Tu club de running, <i>con gente que viene</i>.</h1>
      <p class="lede">Sesiones con hora, sitio y grupos por ritmo. Antes de ir ves quién va y lo fiable que es.</p>
      <ol class="facts">
        <li>Eliges tu ritmo y te apuntas en dos toques.</li>
        <li>Registras tu llegada con el código del club.</li>
        <li>Después de correr, descuento en el bar del club.</li>
      </ol>
      <form id="af" novalidate>
        <div class="seg"><button type="button" data-m="up" aria-pressed="${mode === 'up'}">Crear cuenta</button><button type="button" data-m="in" aria-pressed="${mode === 'in'}">Entrar</button></div>
        <input class="input" type="email" name="email" placeholder="Email" autocomplete="email">
        <input class="input" type="password" name="pw" placeholder="Contraseña${mode === 'up' ? ' (6 caracteres o más)' : ''}" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}">
        <p class="err" id="aerr"></p>
        <button class="btn block" type="submit">${mode === 'up' ? 'Crear cuenta' : 'Entrar'}</button>
        ${mode === 'in' ? '<p class="fine"><button type="button" class="link" id="forgot">He olvidado mi contraseña</button></p>' : '<p class="fine">Tu nombre y tu fiabilidad se ven en las sesiones a las que te apuntas.</p>'}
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
    view.innerHTML = `<div class="auth">${brand}<h1>Mira tu <i>correo</i>.</h1><p class="lede">Te hemos enviado un enlace a <b>${esc(email)}</b>. Ábrelo desde este móvil para entrar.</p>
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
  function paceChips(name, cur) { return `<div class="chips pace" data-name="${name}">${PACES.map(p => `<button type="button" class="chip" data-v="${p}" aria-pressed="${p === cur}">${p}</button>`).join('')}</div>`; }
  function renderOnboarding(edit) {
    S.screen = edit ? 'app' : 'onb'; fullScreen();
    const p = edit ? S.me : { name: '', city: '', pace: '6:00' };
    let pace = p.pace || '6:00';
    view.innerHTML = `${edit ? `<div class="topbar"><button class="iconbtn" id="x" aria-label="Volver">${I.back}</button><h2>Editar perfil</h2><span class="sp40"></span></div>` : ''}
      <div class="top">${edit ? '' : brand}<p class="eyebrow" style="margin-top:${edit ? 0 : 30}px">${edit ? 'Tu perfil' : 'Un paso y listo'}</p><h1 class="title">${edit ? 'Tus <i>datos</i>' : 'Cuéntanos <i>lo justo</i>'}</h1>
      ${edit ? '' : '<p class="lede">Con esto te enseñamos los clubes de tu ciudad y te proponemos el grupo de tu ritmo.</p>'}</div>
      <form class="form" id="pf" novalidate style="margin-top:14px">
        <div class="field"><label for="pn">Nombre</label><input class="input" id="pn" name="name" maxlength="40" autocomplete="given-name" value="${esc(p.name)}" placeholder="Cómo quieres que te llamen"></div>
        <div class="field"><label for="pc">Ciudad</label><input class="input" id="pc" name="city" list="cities" maxlength="60" value="${esc(p.city)}" placeholder="Madrid"></div>
        <datalist id="cities">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div class="field"><span class="lab">Tu ritmo cómodo <span class="lab-x">· minutos por kilómetro en un rodaje tranquilo</span></span>${paceChips('pace', pace)}
          <p class="hint">¿No lo sabes? Si corres 5 km en 30 minutos, tu ritmo es 6:00.</p></div>
        <p class="err" id="perr"></p>
        <button class="btn block" type="submit">${edit ? 'Guardar cambios' : 'Empezar'}</button>
        ${edit ? '' : '<p class="fine"><button type="button" class="link" id="so">Salir</button></p>'}
      </form>`;
    $$('.chips.pace [data-v]', view).forEach(b => b.onclick = () => { pace = b.dataset.v; $$('.chips.pace [data-v]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); });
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
        await D.saveProfile({ name, city: cityFix, pace });
        if (edit) { await refreshMe(); toast('Perfil guardado.'); nav('perfil', true); }
        else { S.me = await D.me(); S.screen = 'app'; nav(S.me.clubs?.length ? '' : 'clubes', true); if (!localStorage.getItem('nexo-clubes-howto')) { localStorage.setItem('nexo-clubes-howto', '1'); setTimeout(sheetHowTo, 500); } }
      });
    };
  }

  // ---------- filas de sesión ----------
  function statusTag(s) {
    if (s.status === 'cancelled') return '<span class="tag">Cancelada</span>';
    if (s.my?.checked) return '<span class="tag ok">Llegaste</span>';
    if (s.my?.status === 'waiting') return '<span class="tag">En espera</span>';
    if (s.my) return `<span class="tag ok">Vas · ${esc(s.my.pace)}</span>`;
    return '';
  }
  function rowHTML(s, opts = {}) {
    const left = s.capacity - s.going;
    const cap = s.status === 'cancelled' ? '' : s.my ? '' : left <= 0 ? '<span>Completa</span>' : left <= 3 ? `<span class="hot">${left === 1 ? 'Queda 1' : `Quedan ${left}`}</span>` : `<span>${s.going} van</span>`;
    return `<button class="row${s.status === 'cancelled' ? ' cancel' : ''}${isOver(s) ? ' past' : ''}" data-s="${esc(s.id)}">
      <div class="r-t">${hhmm(s.starts_at)}<small>${opts.day ? esc(dayName(s.starts_at)) : km(s.distance_km) || durTxt(s.duration_min)}</small></div>
      <div><div class="r-k">${esc(opts.club === false ? (s.series ? 'Cada semana' : 'Sesión puntual') : s.club_name)}${statusTag(s)}</div>
        <div class="r-place">${esc(s.title)}</div>
        <div class="r-m">${esc(s.place)} · ${esc(paceRange(s.paces))} /km</div>
        ${s.sponsor ? `<div class="r-after">${I.cup}Después, ${esc(s.sponsor.name)} <b>−${s.sponsor.discount} %</b></div>` : ''}</div>
      <div class="r-cap">${cap}</div>
    </button>`;
  }
  function byDay(list, opts) {
    const g = new Map();
    list.forEach(s => { const k = d0(s.starts_at).getTime(); g.has(k) || g.set(k, []); g.get(k).push(s); });
    return [...g.entries()].map(([k, ss]) => {
      const d = new Date(k), n = dayDiff(d);
      const h = n >= -1 && n <= 1 ? `${dayName(d)}<small>${DOW[d.getDay()]} ${d.getDate()}</small>` : `${cap(DOW[d.getDay()])}<small>${d.getDate()} de ${MON[d.getMonth()]}</small>`;
      return `<section class="day"><div class="day-h"><h3>${h}</h3><span>${ss.length} ${ss.length === 1 ? 'sesión' : 'sesiones'}</span></div>${ss.map(s => rowHTML(s, opts)).join('')}</section>`;
    }).join('');
  }
  const bindRows = root => $$('[data-s]', root).forEach(b => b.onclick = () => nav('s=' + b.dataset.s));
  const head = (eyebrow, title, extra = '') => `<header class="top"><p class="eyebrow">${eyebrow}</p><h1 class="title">${title}</h1>${extra}</header>`;

  // ---------- inicio ----------
  async function renderHome() {
    S.screen = 'app'; tabScreen();
    const greet = `Hola, <i>${esc(S.me.name.split(' ')[0])}</i>`;
    view.innerHTML = head(esc(S.me.city), greet) + loading;
    let list = [];
    try { list = await D.home(); } catch (e) { fail(e); }
    if (!stillOn('')) return;
    const mine = list.filter(s => s.my && !isOver(s) && s.status === 'open');
    const now = list.find(s => s.status === 'open' && inWindow(s) && Date.now() >= new Date(s.starts_at).getTime() - 36e5 &&
      ((s.my && !s.my.checked && s.my.status === 'going') || (['owner', 'pacer'].includes(s.role) && !s.my?.checked)));
    const upcoming = list.filter(s => !isOver(s));
    const clubs = S.me.clubs || [];
    const lede = mine.length ? `<p class="lede">${mine.length === 1 ? 'Tienes 1 sesión apuntada' : `Tienes ${mine.length} sesiones apuntadas`} en los próximos días.</p>` : clubs.length ? '<p class="lede">Apúntate a una sesión eligiendo tu ritmo.</p>' : '';
    view.innerHTML = head(esc(S.me.city), greet, lede) +
      (now ? `<button class="ret" id="now"><div><b>${['owner', 'pacer'].includes(now.role) ? 'Muestra el código de llegada' : 'Registra tu llegada'}</b><span>${esc(now.title)} · ${hhmm(now.starts_at)} · ${esc(now.place)}</span></div>${I.chev}</button>` : '') +
      (upcoming.length ? byDay(upcoming) : `<div class="empty"><h4>${clubs.length ? 'Sin sesiones a la vista' : 'Aún no estás en ningún club'}</h4><p>${clubs.length ? 'Tu club todavía no ha publicado sesiones para estos días.' : 'Busca un club de tu ciudad y ven a probar una sesión. No hace falta ser socio.'}</p><button class="btn" id="find">Buscar clubes</button></div>`) +
      (upcoming.length ? `<p class="fine" style="margin:26px 0 0"><button class="link" id="find">Ver más clubes en ${esc(S.me.city)}</button></p>` : '');
    if (now) $('#now').onclick = () => nav('s=' + now.id);
    const f = $('#find'); if (f) f.onclick = () => nav('clubes', true);
    bindRows(view);
  }

  // ---------- clubes ----------
  const schedLine = sc => sc.map(r => `${DOW3[r.dow]} ${r.at_time}`).join(' · ');
  async function renderClubs() {
    S.screen = 'app'; tabScreen();
    view.innerHTML = head(esc(S.me.city), 'Clubes') + loading;
    let list = [];
    try { list = await D.clubs(S.me.city); } catch (e) { fail(e); }
    if (!stillOn('clubes')) return;
    view.innerHTML = head(esc(S.me.city), 'Clubes', `<p class="lede">${list.length ? `${list.length === 1 ? 'Hay 1 club' : `Hay ${list.length} clubes`} de running en ${esc(S.me.city)}. Puedes ir a probar sin ser socio.` : `Aún no hay clubes en ${esc(S.me.city)}.`}</p>`) +
      `<div class="clubs">${list.map(c => {
        const paces = [...new Set(c.schedule.flatMap(r => r.paces))];
        return `<button class="club" data-c="${esc(c.id)}">
          <div class="club-top"><span class="club-n">${esc(c.name)}</span>${c.role ? `<span class="tag ok">${c.role === 'owner' ? 'Gestionas' : c.role === 'pacer' ? 'Marcas ritmo' : 'Tu club'}</span>` : ''}</div>
          <div class="club-m">${esc(c.zone || c.city)} · ${c.members} ${c.members === 1 ? 'socio' : 'socios'}</div>
          ${c.about ? `<p class="club-a">${esc(c.about)}</p>` : ''}
          <div class="club-f">${c.schedule.length ? `<span>${I.repeat}${esc(schedLine(c.schedule))}</span>` : '<span>Aún sin sesiones semanales</span>'}${paces.length ? `<span>${esc(paceRange(paces))} /km</span>` : ''}</div>
        </button>`;
      }).join('')}</div>
      <div class="cta-club"><h3>¿Llevas un club?</h3><p>Publica tus sesiones semanales, organiza los grupos por ritmo y consigue un patrocinador para el bar de después.</p><button class="btn ghost" id="nc">${I.plus}Crear un club</button></div>`;
    $$('[data-c]', view).forEach(b => b.onclick = () => nav('club=' + b.dataset.c));
    $('#nc').onclick = () => nav('club-nuevo');
  }

  async function renderClub(id) {
    S.screen = 'app'; fullScreen();
    const bar = t => `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>${t}</h2><button class="iconbtn" id="sh" aria-label="Compartir">${I.share}</button></div>`;
    view.innerHTML = bar('Club') + loading; $('#bk').onclick = back;
    let c; try { c = await D.club(id); } catch (e) { fail(e); }
    if (!stillOn('club=' + id)) return;
    if (!c) { view.innerHTML = bar('Club') + '<div class="empty"><h4>Este club no está disponible</h4><p>Puede que lo hayan cerrado.</p></div>'; $('#bk').onclick = back; return; }
    const staff = ['owner', 'pacer'].includes(c.role), owner = c.role === 'owner';
    const paces = [...new Set(c.schedule.flatMap(r => r.paces))];
    const sp = c.sponsors.filter(v => v.active)[0];
    view.innerHTML = bar(esc(c.name)) + `
      <header class="club-h">
        <p class="eyebrow">${esc(c.zone ? c.zone + ' · ' : '')}${esc(c.city)}</p>
        <h1 class="title">${esc(c.name)}</h1>
        ${c.about ? `<p class="lede">${esc(c.about)}</p>` : ''}
        <div class="facts3"><div><b>${c.members}</b><span>${c.members === 1 ? 'socio' : 'socios'}</span></div><div><b>${c.schedule.length}</b><span>${c.schedule.length === 1 ? 'sesión semanal' : 'sesiones semanales'}</span></div><div><b>${paces.length ? esc(paceRange(paces)) : '—'}</b><span>ritmos /km</span></div></div>
        ${c.meet ? `<a class="meet" href="${mapUrl(c.meet + ', ' + c.city)}" target="_blank" rel="noopener">${I.pin}<span><b>Punto de salida</b>${esc(c.meet)}</span></a>` : ''}
        ${c.instagram ? `<a class="meet" href="https://instagram.com/${encodeURIComponent(c.instagram)}" target="_blank" rel="noopener">${I.ig}<span><b>Instagram</b>@${esc(c.instagram)}</span></a>` : ''}
      </header>
      ${!c.role ? `<div class="join"><div class="notice">${I.info}<span>${c.trials >= 2 ? `<b>Has venido ${c.trials} veces.</b> ¿Te unes? Verás sus sesiones en tu inicio.` : '<b>Puedes probar sin ser socio:</b> apúntate a cualquier sesión de abajo.'}</span></div><button class="btn block" id="jn">Unirme al club</button></div>` : ''}
      ${staff ? `<nav class="menu manage">
          <button id="m-pn">${I.chart}<span>Panel del club</span><em>asistencia y nuevos</em>${I.chev}</button>
          ${owner ? `<button id="m-se">${I.repeat}<span>Nueva sesión semanal</span>${I.chev}</button>
          <button id="m-po">${I.cal}<span>Sesión puntual</span><em>carrera, quedada…</em>${I.chev}</button>
          <button id="m-sp">${I.store}<span>Patrocinadores</span><em>${c.sponsors.length}</em>${I.chev}</button>
          <button id="m-ed">${I.edit}<span>Editar el club</span>${I.chev}</button>` : ''}
        </nav>` : ''}
      ${sp ? `<section class="sec"><div class="sec-h"><h3>Después de correr</h3><span>Para quien registra su llegada</span></div>
        <div class="coupon"><div><h4>${esc(sp.name)}</h4><p>${esc(sp.address)}</p><p class="c-offer">${esc(sp.offer)}</p></div><div class="c-pc"><b>−${sp.discount}%</b><small>dto.</small></div></div></section>` : ''}
      <section class="sec"><div class="sec-h"><h3>Cada semana</h3><span>${c.schedule.length ? 'Se repiten solas' : ''}</span></div>
        ${c.schedule.length ? `<div class="weekly">${c.schedule.map(r => `<${owner ? 'button' : 'div'} class="wk" data-r="${esc(r.id)}"><span class="wk-d">${DOW3[r.dow]}</span><span class="wk-t">${r.at_time}</span><span class="wk-x"><b>${esc(r.title)}</b><small>${km(r.distance_km)}${r.distance_km ? ' · ' : ''}${esc(r.paces.join(' · '))} /km</small></span>${owner ? I.edit : ''}</${owner ? 'button' : 'div'}>`).join('')}</div>`
          : `<p class="hint" style="padding:14px 0">${owner ? 'Crea tu primera sesión semanal: se publicará sola cada semana.' : 'Este club aún no ha publicado sesiones semanales.'}</p>`}
      </section>
      <section class="sessions">${c.sessions.length ? byDay(c.sessions, { club: false }) : `<div class="empty"><h4>Sin sesiones en los próximos días</h4><p>${owner ? 'Crea una sesión semanal o una puntual.' : 'Vuelve más adelante.'}</p></div>`}</section>
      ${c.role && !owner ? `<p class="fine" style="margin:26px 0 30px"><button class="link bad" id="lv">Salir del club</button></p>` : '<div style="height:30px"></div>'}`;
    $('#bk').onclick = back;
    $('#sh').onclick = () => share(`${c.name}: club de running en ${c.city}. Ven a probar una sesión.`, 'club=' + c.id);
    const jn = $('#jn'); if (jn) jn.onclick = () => busy(jn, async () => { await D.joinClub(c.id); await refreshMe(); toast(`Ya eres de ${c.name}.`); renderClub(id); });
    const lv = $('#lv'); if (lv) lv.onclick = async () => {
      if (!await confirmSheet({ k: 'Salir del club', h: `¿Sales de ${c.name}?`, p: 'Dejarás de ver sus sesiones en tu inicio. Puedes volver cuando quieras.', ok: 'Salir del club', bad: true })) return;
      try { await D.leaveClub(c.id); await refreshMe(); toast('Has salido del club.'); renderClub(id); } catch (e) { fail(e); }
    };
    const on = (k, f) => { const b = $('#' + k); if (b) b.onclick = f; };
    on('m-pn', () => nav('panel=' + c.id));
    on('m-se', () => nav(`semana=${c.id}.nueva`));
    on('m-po', () => nav('puntual=' + c.id));
    on('m-sp', () => sheetSponsors(c));
    on('m-ed', () => nav('club-editar=' + c.id));
    if (owner) $$('[data-r]', view).forEach(b => b.onclick = () => nav(`semana=${c.id}.${b.dataset.r}`));
    bindRows(view);
  }

  // ---------- la sesión (billete) ----------
  async function renderSession(id) {
    S.screen = 'app'; fullScreen();
    const bar = t => `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>${t}</h2><button class="iconbtn" id="sh" aria-label="Invitar">${I.share}</button></div>`;
    view.innerHTML = bar('Sesión') + loading; $('#bk').onclick = back;
    let s, perk = null;
    try { s = await D.session1(id); if (s?.my?.checked && s.sponsor) perk = await D.perk(id).catch(() => null); } catch (e) { fail(e); }
    if (!stillOn('s=' + id)) return;
    if (!s) { view.innerHTML = bar('Sesión') + `<div class="empty"><h4>Esta sesión no está disponible</h4><p>Puede que el club la haya quitado.</p><button class="btn" id="hm">Ir al inicio</button></div>`; $('#bk').onclick = back; $('#sh').hidden = true; $('#hm').onclick = () => nav('', true); return; }
    const over = isOver(s), started = Date.now() >= new Date(s.starts_at).getTime(), win = inWindow(s);
    const staff = ['owner', 'pacer'].includes(s.role), owner = s.role === 'owner';
    const open = s.status === 'open' && !started;
    const myPace = s.my?.pace;
    const suggested = myPace || [...s.paces].sort((a, b) => Math.abs(paceSec(a) - paceSec(S.me.pace)) - Math.abs(paceSec(b) - paceSec(S.me.pace)))[0];
    const st = s.status === 'cancelled' ? '<span class="hot">Cancelada</span>' : over ? '<span>Terminada</span>' : s.my?.checked ? '<span>Has llegado</span>' : s.my?.status === 'waiting' ? '<span class="hot">Lista de espera</span>' : s.my ? '<span>Vas</span>' : '';
    const groups = s.groups.map(g => {
      const full = g.going.length >= s.slots, mineG = myPace === g.pace;
      const people = g.going.map(a => `<div class="who"><span class="ini s">${initial(a.name)}</span><div><b>${esc(a.name || 'Alguien')}</b>${a.id === S.me.id ? ' <span class="mute">(tú)</span>' : ''}<small>${a.role === 'pacer' || a.role === 'owner' ? 'Marca el ritmo' : a.role ? 'Socio' : 'Viene a probar'}${a.checked ? ' · ha llegado' : ''}</small></div>
        ${a.checked ? I.check.replace('<svg', '<svg class="ck"') : ''}${a.reliability === null ? '<span class="pc new">NUEVO</span>' : `<span class="pc${a.reliability < 70 ? ' low' : ''}">${a.reliability} %</span>`}</div>`).join('');
      return `<section class="pg${mineG ? ' mine' : ''}" id="g-${esc(g.pace.replace(':', ''))}">
        <div class="pg-h"><div><span class="pg-p">${esc(g.pace)}</span><span class="pg-u">min/km</span></div>
          <div class="pg-c">${mineG ? `<span class="tag ok">${s.my.status === 'waiting' ? 'Estás en espera' : 'Tu grupo'}</span>` : ''}<span class="${full ? 'hot' : ''}">${g.going.length} de ${s.slots}${g.waiting ? ` · ${g.waiting} en espera` : ''}</span></div></div>
        ${people || '<p class="hint" style="padding:10px 0 4px">Aún no hay nadie en este ritmo.</p>'}
        ${open && myPace && !mineG ? `<button class="link pg-sw" data-pace="${esc(g.pace)}">Cambiarme a ${esc(g.pace)}${full ? ' (lista de espera)' : ''}</button>` : ''}
      </section>`;
    }).join('');
    let after = '';
    if (s.sponsor) {
      const v = s.sponsor;
      after = `<section class="sec"><div class="sec-h"><h3>Después de correr</h3><span>Para el grupo</span></div>` + (perk
        ? `<div class="coupon got${perk.redeemed_at ? ' used' : ''}"><div><small class="lab">Tu código</small><h4>${esc(perk.name)}</h4><p>${esc(perk.address || '')}</p><span class="code">${esc(perk.code)}</span><p class="c-offer">${perk.redeemed_at ? 'Ya lo has usado. ¡Que aproveche!' : `Enséñalo al pedir. ${esc(perk.offer || '')}`}</p></div><div class="c-pc"><b>−${perk.discount}%</b><small>dto.</small></div></div>`
        : `<div class="coupon"><div><h4>${esc(v.name)}</h4><p>${esc(v.address || '')}</p><p class="c-offer">${esc(v.offer || '')}. ${s.my ? 'Al registrar tu llegada tendrás tu código.' : 'Quien registra su llegada recibe un código.'}</p></div><div class="c-pc"><b>−${v.discount}%</b><small>dto.</small></div></div>`) + '</section>';
    }
    let dock = '';
    if (s.status === 'cancelled') dock = `<div class="notice hot">${I.info}<span>El club ha cancelado esta sesión.</span></div>`;
    else if (over) dock = `<div class="notice">${I.info}<span>Esta sesión ya terminó.${s.my?.checked ? ' Registraste tu llegada.' : ''}</span></div>`;
    else {
      if (staff) dock += win ? `<button class="btn acc block" id="cd">${I.qr}Mostrar código de llegada</button>` : `<div class="notice">${I.clock}<span>Una hora antes verás aquí el <b>código de llegada</b> para el grupo.</span></div>`;
      if (s.my) {
        if (s.my.checked) dock += staff ? '' : `<div class="notice">${I.check}<span><b>Llegada registrada.</b> Cuenta para tu fiabilidad.</span></div>`;
        else if (s.my.status === 'waiting') dock += `<div class="notice hot">${I.clock}<span><b>Estás en lista de espera</b> del grupo de ${esc(s.my.pace)}. Si se libera una plaza, entras solo: primero quien es más fiable.</span></div>`;
        else if (!staff) dock += win ? `<button class="btn acc block" id="ci">${I.scan}Registrar llegada</button>` : `<div class="notice">${I.clock}<span>Vas en el grupo de <b>${esc(s.my.pace)}</b>. Una hora antes podrás registrar tu llegada.</span></div>`;
        if (!started && !s.my.checked) dock += `<div class="rowbtns"><button class="link" id="inv">Invitar</button><button class="link bad" id="lv">No puedo ir</button></div>`;
      } else if (open) {
        dock += `${!s.role ? `<p class="trial">${I.info}Sesión de prueba: no hace falta ser socio.</p>` : ''}
          <div class="pick"><span class="lab">Tu ritmo</span><div class="chips">${s.groups.map(g => `<button type="button" class="chip" data-p="${esc(g.pace)}" aria-pressed="${g.pace === suggested}">${esc(g.pace)}${g.going.length >= s.slots ? ' · espera' : ''}</button>`).join('')}</div></div>
          <button class="btn block" id="jn">Me apunto a ${esc(suggested)}</button><p class="fine">Si te borras con menos de ${LATE_H} horas, cuenta como falta.</p>`;
      }
      if (owner && !started) dock += `<div class="rowbtns"><button class="link bad" id="cn">Cancelar la sesión</button></div>`;
    }

    view.innerHTML = bar(esc(s.club_name)) + `
      <article class="ticket">
        <div class="t-sec">
          <div class="t-k"><button class="t-club" id="tc">${esc(s.club_name)}</button>${st}</div>
          <div class="t-time">${hhmm(s.starts_at)}</div>
          <div class="t-day">${esc(whenLine(s.starts_at))}</div>
          <h2 class="t-title">${esc(s.title)}</h2>
          <div class="t-place">${I.pin}<div><b>${esc(s.place)}</b><a href="${mapUrl(s.place)}" target="_blank" rel="noopener">Abrir en el mapa</a></div></div>
          ${s.note ? `<p class="t-note">${esc(s.note)}</p>` : ''}
        </div>
        <div class="perf"></div>
        <div class="t-sec">
          <div class="grid3"><div><div class="lab">Distancia</div><div class="val">${s.distance_km ? esc(String(+s.distance_km).replace('.', ',')) + '<small> km</small>' : '—'}</div></div>
            <div><div class="lab">Duración</div><div class="val">${durTxt(s.duration_min)}</div></div>
            <div><div class="lab">Van</div><div class="val">${s.going}<small> / ${s.capacity}</small></div></div></div>
        </div>
      </article>
      <section class="sec"><div class="sec-h"><h3>Grupos por ritmo</h3><span>min/km</span></div>${groups}</section>
      ${after}
      <div class="dock">${dock}</div>`;
    $('#bk').onclick = back;
    $('#tc').onclick = () => nav('club=' + s.club_id);
    const inviteTxt = `${s.title} con ${s.club_name}: ${dayName(s.starts_at).toLowerCase()} a las ${hhmm(s.starts_at)} en ${s.place}. ¿Te vienes?`;
    $('#sh').onclick = () => share(inviteTxt, 's=' + s.id);
    const inv = $('#inv'); if (inv) inv.onclick = () => share(inviteTxt, 's=' + s.id);
    let pick = suggested;
    $$('[data-p]', view).forEach(b => b.onclick = () => { pick = b.dataset.p; $$('[data-p]', view).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#jn').textContent = `Me apunto a ${pick}`; });
    const jn = $('#jn'); if (jn) jn.onclick = () => busy(jn, async () => { const r = await D.signup(s.id, pick); toast(r === 'waiting' ? 'Ese ritmo está lleno: estás en lista de espera.' : `Apuntado al grupo de ${pick}. ¡Nos vemos!`); renderSession(id); });
    $$('.pg-sw', view).forEach(b => b.onclick = () => busy(b, async () => { const r = await D.signup(s.id, b.dataset.pace); toast(r === 'waiting' ? 'Lleno: te dejamos en lista de espera.' : `Cambiado al grupo de ${b.dataset.pace}.`); renderSession(id); }));
    const lv = $('#lv'); if (lv) lv.onclick = async () => {
      const late = s.my.status === 'going' && new Date(s.starts_at) - Date.now() < LATE_H * 36e5;
      if (!await confirmSheet({ k: 'Borrarte', h: '¿No puedes ir?', p: late ? `Quedan <b>menos de ${LATE_H} horas</b>: si te borras ahora, cuenta como falta en tu fiabilidad. Aun así, avisar es mejor que no aparecer.` : 'Te borramos y tu plaza pasa a la primera persona de la lista de espera. No afecta a tu fiabilidad.', ok: 'Borrarme', bad: late })) return;
      try { const l = await D.unsignup(s.id); toast(l ? 'Te has borrado. Cuenta como falta.' : 'Te has borrado de la sesión.'); renderSession(id); } catch (e) { fail(e); }
    };
    const cn = $('#cn'); if (cn) cn.onclick = async () => {
      if (!await confirmSheet({ k: 'Cancelar la sesión', h: '¿Cancelas esta sesión?', p: `${s.going ? `Las ${s.going} personas apuntadas la verán como cancelada.` : 'Aún no hay nadie apuntado.'} Las demás semanas siguen igual.`, ok: 'Cancelar la sesión', bad: true })) return;
      try { await D.cancelSession(s.id); toast('Sesión cancelada.'); renderSession(id); } catch (e) { fail(e); }
    };
    const ci = $('#ci'); if (ci) ci.onclick = () => sheetCheckin(s);
    const cd = $('#cd'); if (cd) cd.onclick = () => sheetCode(s);
    if (myPace) { const g = $('#g-' + myPace.replace(':', '')); if (g && location.search.includes('focus')) g.scrollIntoView(); }
  }
  async function share(text, h) {
    const url = location.origin + location.pathname + '#' + h;
    try {
      if (navigator.share) return await navigator.share({ title: 'Nexo', text, url });
      await navigator.clipboard.writeText(text + ' ' + url); toast('Enlace copiado.');
    } catch (e) { if (e?.name !== 'AbortError') toast('No se ha podido compartir.', true); }
  }

  // ---------- llegada ----------
  let stream = null;
  function stopScan() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  function sheetCheckin(s) {
    const canScan = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
    openSheet(`<p class="sh-k">Registrar llegada</p><h2 class="sh-h">Pide el código a quien marca el ritmo</h2>
      <p class="sh-p">Son seis cifras que aparecen en su móvil. También puedes escanear su QR con la cámara.</p>
      <div id="scanbox"></div>
      <form class="form" id="cf"><input class="input code6" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="······" aria-label="Código de llegada">
      <p class="err"></p><button class="btn acc block">Confirmar llegada</button>
      ${canScan ? `<button type="button" class="btn ghost block" id="sc">${I.scan}Escanear el QR</button>` : ''}
      ${D.demo ? '<p class="hint" style="text-align:center">En la demo, el código es <b>123456</b>.</p>' : ''}</form>`, b => {
      const f = $('#cf', b), err = f.querySelector('.err');
      const send = code => busy(f.querySelector('.btn.acc'), async () => {
        try { await D.checkin(s.id, code); } catch (e) { err.textContent = msg(e); return; }
        stopScan(); closeSheet(); toast('Llegada registrada. ¡Buen rodaje!'); renderSession(s.id);
      });
      f.code.addEventListener('input', () => { f.code.value = f.code.value.replace(/\D/g, '').slice(0, 6); err.textContent = ''; if (f.code.value.length === 6) send(f.code.value); });
      f.onsubmit = ev => { ev.preventDefault(); if (f.code.value.length !== 6) return err.textContent = 'El código tiene seis cifras.'; send(f.code.value); };
      const sc = $('#sc', b);
      if (sc) sc.onclick = async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          const box = $('#scanbox', b); box.innerHTML = '<div class="scan"><video playsinline muted></video></div>'; sc.hidden = true;
          const v = box.querySelector('video'); v.srcObject = stream; await v.play();
          const det = new window.BarcodeDetector({ formats: ['qr_code'] });
          const tick = async () => {
            if (!stream) return;
            try { const r = await det.detect(v); const m = r[0]?.rawValue.match(/#c=([^.]+)\.(\d{6})/); if (m) { stopScan(); if (m[1] !== String(s.id)) { err.textContent = 'Ese QR es de otra sesión.'; return; } f.code.value = m[2]; return send(m[2]); } } catch (e) { /* sigue */ }
            requestAnimationFrame(tick);
          };
          tick();
        } catch (e) { toast('No podemos usar la cámara. Escribe el código.', true); }
      };
      setTimeout(() => f.code.focus(), 350);
    });
    onClose = stopScan;
  }
  async function checkinFromLink(id, code) {
    try { await D.checkin(id, code); toast('Llegada registrada. ¡Buen rodaje!'); } catch (e) { fail(e); }
    renderSession(id);
  }
  async function sheetCode(s) {
    let code; try { code = await D.code(s.id); } catch (e) { return fail(e); }
    const url = location.origin + location.pathname + '#c=' + s.id + '.' + code;
    let svg = '';
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); svg = q.createSvgTag(6, 0); } catch (e) { /* sin QR quedan las cifras */ }
    openSheet(`<p class="sh-k">Código de llegada</p><h2 class="sh-h">Enséñalo al grupo</h2>
      <p class="sh-p">Cada persona lo escanea o escribe las cifras al llegar. Tu llegada ya cuenta.</p>
      ${svg ? `<div class="qrbox">${svg}</div>` : ''}<div class="bigcode">${esc(code)}</div>
      <p class="fine">Vale desde una hora antes hasta dos horas después de la sesión.</p>
      <button class="btn ghost block" style="margin-top:16px" id="ok">Hecho</button>`, b => { $('#ok', b).onclick = () => { closeSheet(); renderSession(s.id); }; });
  }

  // ---------- formularios del club ----------
  async function renderClubForm(id) {
    S.screen = 'app'; fullScreen();
    let c = { name: '', zone: '', about: '', meet: '', instagram: '' };
    if (id) { view.innerHTML = loading; try { c = await D.club(id); } catch (e) { fail(e); } if (!c) return back(); }
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="x" aria-label="Cerrar">${I.close}</button><h2>${id ? 'Editar el club' : 'Nuevo club'}</h2><span class="sp40"></span></div>
      <div class="top" style="padding-top:6px"><h1 class="title">${id ? 'Tu <i>club</i>' : 'Crea tu <i>club</i>'}</h1>${id ? '' : `<p class="lede">Lo verá la gente de ${esc(S.me.city)} que busca con quién correr. Luego añades las sesiones semanales.</p>`}</div>
      <form class="form" id="cf" novalidate style="margin-top:12px">
        <div class="field"><label for="cn">Nombre del club</label><input class="input" id="cn" name="name" maxlength="60" value="${esc(c.name)}" placeholder="Ej.: Chamberí Runners"></div>
        <div class="field"><label for="cz">Barrio o zona</label><input class="input" id="cz" name="zone" maxlength="60" value="${esc(c.zone)}" placeholder="Ej.: Chamberí"></div>
        <div class="field"><label for="cm">Punto de salida habitual</label><input class="input" id="cm" name="meet" maxlength="120" value="${esc(c.meet)}" placeholder="Ej.: Glorieta de Quevedo, junto al quiosco"></div>
        <div class="field"><label for="ca">Cómo es el club</label><textarea class="input" id="ca" name="about" maxlength="500" placeholder="Qué hacéis, para quién es, qué ritmos…">${esc(c.about)}</textarea></div>
        <div class="field"><label for="ci">Instagram <span class="lab-x">(opcional)</span></label><input class="input" id="ci" name="instagram" maxlength="40" value="${esc(c.instagram)}" placeholder="@tuclub"></div>
        <p class="err" id="cerr"></p>
        <button class="btn block" type="submit">${id ? 'Guardar' : 'Crear el club'}</button>
      </form>`;
    $('#x').onclick = back;
    const f = $('#cf');
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#cerr'); e.textContent = '';
      if (f.name.value.trim().length < 2) return e.textContent = 'Escribe el nombre del club.';
      await busy(f.querySelector('[type=submit]'), async () => {
        const x = { name: f.name.value, zone: f.zone.value, about: f.about.value, meet: f.meet.value, instagram: f.instagram.value };
        if (id) { await D.updateClub({ id, ...x }); toast('Club guardado.'); history.back(); }
        else { const nid = await D.createClub({ ...x, city: S.me.city }); await refreshMe(); toast('Club creado. Añade tu primera sesión semanal.'); history.replaceState(null, '', '#club=' + nid); route(); }
      });
    };
  }

  function sessionFields(x, sponsors) {
    return `
      <div class="field"><label for="ft">Nombre de la sesión</label><input class="input" id="ft" name="title" maxlength="60" value="${esc(x.title)}" placeholder="Ej.: Rodaje del martes"></div>
      <div class="field"><label for="fp">Punto de salida</label><input class="input" id="fp" name="place" maxlength="120" value="${esc(x.place)}" placeholder="Ej.: Glorieta de Quevedo"></div>
      <div class="two"><div class="field"><label for="fk">Distancia (km)</label><input class="input" id="fk" name="km" type="number" inputmode="decimal" min="1" max="60" step="0.5" value="${x.distance_km ?? ''}"></div>
        <div class="field"><label for="fd">Duración (min)</label><input class="input" id="fd" name="dur" type="number" inputmode="numeric" min="15" max="300" step="5" value="${x.duration_min}"></div></div>
      <div class="field"><span class="lab">Grupos por ritmo <span class="lab-x">· elige de 1 a 6</span></span>
        <div class="chips paces">${PACES.map(p => `<button type="button" class="chip" data-pace="${p}" aria-pressed="${x.paces.includes(p)}">${p}</button>`).join('')}</div></div>
      <div class="field"><span class="lab">Plazas por grupo</span><div class="stepper"><button type="button" data-d="-1" aria-label="Menos">−</button><output id="sl">${x.slots}</output><button type="button" data-d="1" aria-label="Más">+</button></div></div>
      <div class="field"><span class="lab">Después de correr</span><div class="radios">
        <label class="radio"><input type="radio" name="sponsor" value="" ${!x.sponsor_id ? 'checked' : ''}><div><b>Sin patrocinador</b><small>Cada uno a su casa</small></div><span></span></label>
        ${sponsors.filter(v => v.active).map(v => `<label class="radio"><input type="radio" name="sponsor" value="${esc(v.id)}" ${x.sponsor_id === v.id ? 'checked' : ''}><div><b>${esc(v.name)}</b><small>${esc(v.offer)} · ${esc(v.address)}</small></div><span class="pct">−${v.discount} %</span></label>`).join('')}
      </div>${sponsors.length ? '' : '<p class="hint">Añade un patrocinador desde la página del club.</p>'}</div>`;
  }
  function bindSessionFields(f, x) {
    $$('[data-pace]', f).forEach(b => b.onclick = () => {
      const p = b.dataset.pace, i = x.paces.indexOf(p);
      if (i >= 0) x.paces.splice(i, 1); else if (x.paces.length < 6) x.paces.push(p); else return toast('Como mucho 6 grupos.', true);
      b.setAttribute('aria-pressed', i < 0);
    });
    $$('[data-d]', f).forEach(b => b.onclick = () => { x.slots = Math.max(2, Math.min(80, x.slots + +b.dataset.d)); $('#sl').textContent = x.slots; });
  }
  function readSession(f, x) {
    const paces = [...x.paces].sort((a, b) => paceSec(a) - paceSec(b));
    const err = !f.title.value.trim() || f.title.value.trim().length < 2 ? 'Ponle nombre a la sesión.' : f.place.value.trim().length < 2 ? 'Escribe el punto de salida.' : !paces.length ? 'Elige al menos un ritmo.' : null;
    const dur = Math.max(15, Math.min(300, +f.dur.value || 60)), kmv = f.km.value ? Math.max(1, Math.min(60, +String(f.km.value).replace(',', '.'))) : null;
    return { err, title: f.title.value.trim(), place: f.place.value.trim(), paces, slots: x.slots, duration_min: dur, distance_km: kmv, sponsor_id: (f.querySelector('[name=sponsor]:checked') || {}).value || null };
  }
  async function renderSeriesForm(clubId, sid) {
    S.screen = 'app'; fullScreen(); view.innerHTML = loading;
    let c; try { c = await D.club(clubId); } catch (e) { fail(e); }
    if (!c || c.role !== 'owner') return back();
    const r = sid !== 'nueva' && c.schedule.find(y => y.id === sid);
    const x = r ? { ...r, paces: [...r.paces] } : { title: '', dow: 2, at_time: '19:30', duration_min: 60, distance_km: 8, place: c.meet || '', paces: ['5:00', '5:45', '6:30'], slots: 15, sponsor_id: c.sponsors.find(v => v.active)?.id || null };
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="x" aria-label="Cerrar">${I.close}</button><h2>${r ? 'Sesión semanal' : 'Nueva sesión semanal'}</h2><span class="sp40"></span></div>
      <div class="top" style="padding-top:6px"><h1 class="title">${r ? 'Cambia la <i>sesión</i>' : 'Cada semana, <i>sola</i>'}</h1><p class="lede">${r ? 'Los cambios valen para las próximas semanas. Las sesiones con gente apuntada mantienen su día y hora.' : 'La creas una vez y se publica sola cada semana, con dos semanas de antelación.'}</p></div>
      <form class="form" id="sf" novalidate style="margin-top:12px">
        <div class="field"><span class="lab">Día</span><div class="chips" id="dw">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-dw="${d}" aria-pressed="${d === x.dow}">${DOW3[d]}</button>`).join('')}</div></div>
        <div class="field"><label for="fh">Hora</label><input class="input" id="fh" name="time" type="time" step="300" value="${esc(x.at_time)}"></div>
        ${sessionFields(x, c.sponsors)}
        <p class="err" id="serr"></p>
        <button class="btn block" type="submit">${r ? 'Guardar cambios' : 'Publicar cada semana'}</button>
        ${r ? '<p class="fine"><button type="button" class="link bad" id="del">Dejar de hacer esta sesión</button></p>' : ''}
      </form>`;
    $('#x').onclick = back;
    const f = $('#sf');
    $$('[data-dw]', f).forEach(b => b.onclick = () => { x.dow = +b.dataset.dw; $$('[data-dw]', f).forEach(y => y.setAttribute('aria-pressed', y === b)); });
    bindSessionFields(f, x);
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#serr'); const v = readSession(f, x); e.textContent = '';
      if (v.err) return e.textContent = v.err; if (!f.time.value) return e.textContent = 'Elige la hora.';
      await busy(f.querySelector('[type=submit]'), async () => {
        await D.saveSeries({ id: r ? r.id : null, club_id: clubId, dow: x.dow, at_time: f.time.value.slice(0, 5), ...v });
        toast(r ? 'Sesión semanal guardada.' : 'Publicada. Aparecerá cada semana.'); back();
      });
    };
    const del = $('#del'); if (del) del.onclick = async () => {
      if (!await confirmSheet({ k: 'Sesión semanal', h: '¿Dejas de hacerla?', p: 'No se publicarán más semanas. Las sesiones con gente apuntada se mantienen: si no van a hacerse, cancélalas.', ok: 'Dejar de hacerla', bad: true })) return;
      try { await D.saveSeries({ id: r.id, club_id: clubId, dow: r.dow, at_time: r.at_time, title: r.title, place: r.place, paces: r.paces, slots: r.slots, duration_min: r.duration_min, distance_km: r.distance_km, sponsor_id: r.sponsor_id, active: false }); toast('Ya no se publicará.'); back(); } catch (e) { fail(e); }
    };
  }
  async function renderOneOffForm(clubId) {
    S.screen = 'app'; fullScreen(); view.innerHTML = loading;
    let c; try { c = await D.club(clubId); } catch (e) { fail(e); }
    if (!c || c.role !== 'owner') return back();
    const t = new Date(); t.setDate(t.getDate() + ((6 - t.getDay() + 7) % 7 || 7)); t.setHours(9, 0, 0, 0);
    const loc = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    const x = { title: '', duration_min: 90, distance_km: 12, place: c.meet || '', paces: ['5:15', '5:45', '6:15'], slots: 20, sponsor_id: c.sponsors.find(v => v.active)?.id || null };
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="x" aria-label="Cerrar">${I.close}</button><h2>Sesión puntual</h2><span class="sp40"></span></div>
      <div class="top" style="padding-top:6px"><h1 class="title">Una <i>sola vez</i></h1><p class="lede">Para una carrera, una quedada especial o un cambio de planes.</p></div>
      <form class="form" id="of" novalidate style="margin-top:12px">
        <div class="field"><label for="fw">Día y hora</label><input class="input" id="fw" name="when" type="datetime-local" value="${loc(t)}"></div>
        ${sessionFields(x, c.sponsors)}
        <div class="field"><label for="fn">Nota para el grupo <span class="lab-x">(opcional)</span></label><textarea class="input" id="fn" name="note" maxlength="300" placeholder="Qué llevar, si hay avituallamiento…"></textarea></div>
        <p class="err" id="oerr"></p>
        <button class="btn block" type="submit">Publicar la sesión</button>
      </form>`;
    $('#x').onclick = back;
    const f = $('#of'); bindSessionFields(f, x);
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#oerr'); const v = readSession(f, x); e.textContent = '';
      if (v.err) return e.textContent = v.err;
      const when = new Date(f.when.value); if (!f.when.value || isNaN(when)) return e.textContent = 'Elige el día y la hora.';
      if (when < Date.now() + 15 * 6e4) return e.textContent = 'Elige al menos dentro de 15 minutos.';
      await busy(f.querySelector('[type=submit]'), async () => {
        const nid = await D.createSession({ club_id: clubId, starts_at: when.toISOString(), note: f.note.value.trim(), ...v });
        toast('Sesión publicada.'); history.replaceState(null, '', '#s=' + nid); route();
      });
    };
  }

  function sheetSponsors(c, edit) {
    const list = c.sponsors;
    if (!edit && list.length) {
      return openSheet(`<p class="sh-k">Patrocinadores</p><h2 class="sh-h">El sitio de después</h2>
        <p class="sh-p">Quien registra su llegada recibe un código de descuento. El local ve en su panel cuánta gente le traéis.</p>
        <div class="list">${list.map(v => `<button data-v="${esc(v.id)}"><span><b>${esc(v.name)}</b><small>${esc(v.offer)} · ${v.owner_email ? 'lo valida ' + esc(v.owner_email) : 'sin cuenta del local'}${v.active ? '' : ' · inactivo'}</small></span><span class="r">−${v.discount}%</span></button>`).join('')}</div>
        <button class="btn block" id="add">${I.plus}Añadir patrocinador</button>`, b => {
        $('#add', b).onclick = () => sheetSponsors(c, {});
        $$('[data-v]', b).forEach(x => x.onclick = () => sheetSponsors(c, list.find(v => v.id === x.dataset.v)));
      });
    }
    const v = edit && edit.id ? edit : { name: '', address: '', offer: '', discount: 15, owner_email: '', active: true };
    openSheet(`<p class="sh-k">Patrocinador</p><h2 class="sh-h">${v.id ? esc(v.name) : 'Nuevo patrocinador'}</h2>
      <form class="form" id="vf">
        <div class="field"><label>Nombre del local</label><input class="input" name="name" maxlength="60" value="${esc(v.name)}" placeholder="Ej.: La Tostadora"></div>
        <div class="field"><label>Dirección</label><input class="input" name="address" maxlength="120" value="${esc(v.address)}"></div>
        <div class="two"><div class="field"><label>Oferta</label><input class="input" name="offer" maxlength="80" value="${esc(v.offer)}" placeholder="Café y tostada"></div><div class="field"><label>Descuento %</label><input class="input" name="discount" type="number" min="5" max="50" value="${v.discount}"></div></div>
        <div class="field"><label>Email de quien valida los códigos</label><input class="input" name="owner" type="email" value="${esc(v.owner_email && !/demo/.test(v.owner_email) ? v.owner_email : '')}" placeholder="Debe tener cuenta en Nexo"><p class="hint">Con esa cuenta, el local verá su panel: validar códigos e informe del mes.</p></div>
        ${v.id ? `<label class="check"><input type="checkbox" name="active" ${v.active ? 'checked' : ''}> Activo</label>` : ''}
        <p class="err"></p><button class="btn block">Guardar</button></form>`, b => {
      const f = $('#vf', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); const e = f.querySelector('.err'); e.textContent = '';
        if (f.name.value.trim().length < 2) return e.textContent = 'Escribe el nombre del local.';
        const d = Math.round(+f.discount.value); if (!(d >= 5 && d <= 50)) return e.textContent = 'El descuento va del 5 al 50 %.';
        await busy(f.querySelector('.btn'), async () => {
          await D.saveSponsor({ id: v.id, club_id: c.id, name: f.name.value, address: f.address.value, offer: f.offer.value, discount: d, owner_email: f.owner.value.trim() || (v.owner_email && /demo/.test(v.owner_email) ? '' : ''), active: f.active ? f.active.checked : true });
          toast('Patrocinador guardado.'); closeSheet(); renderClub(c.id);
        });
      };
    });
  }

  // ---------- panel del club ----------
  async function renderStats(id) {
    S.screen = 'app'; fullScreen();
    const bar = `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>Panel del club</h2><span class="sp40"></span></div>`;
    view.innerHTML = bar + loading; $('#bk').onclick = back;
    let st, c;
    try { [st, c] = await Promise.all([D.stats(id), D.club(id)]); } catch (e) { fail(e); }
    if (!stillOn('panel=' + id)) return;
    if (!st || !c) { view.innerHTML = bar + '<div class="empty"><h4>No disponible</h4><p>Solo quien gestiona el club o marca ritmo ve el panel.</p></div>'; $('#bk').onclick = back; return; }
    const owner = c.role === 'owner';
    const max = Math.max(1, ...st.weeks.map(w => w.arrivals));
    const last = st.weeks[st.weeks.length - 1], prev = st.weeks[st.weeks.length - 2];
    const ret = st.new_8w ? Math.round(st.new_back * 100 / st.new_8w) : null;
    const noShow = st.arrivals_8w + st.no_show_8w ? Math.round(st.no_show_8w * 100 / (st.arrivals_8w + st.no_show_8w)) : null;
    const wk = w => { const d = new Date(w); return `${d.getDate()}/${d.getMonth() + 1}`; };
    view.innerHTML = bar + `
      <header class="top" style="padding-top:8px"><p class="eyebrow">Últimas 8 semanas</p><h1 class="title">${esc(c.name)}</h1></header>
      <div class="kpis">
        <div class="kpi"><span class="lab">Llegadas esta semana</span><b>${last.arrivals}</b><small>${prev ? `${last.arrivals >= prev.arrivals ? '+' : '−'}${Math.abs(last.arrivals - prev.arrivals)} frente a la anterior` : ''}</small></div>
        <div class="kpi"><span class="lab">Nuevos que repiten</span><b>${ret === null ? '—' : ret + '<i> %</i>'}</b><small>${st.new_8w ? `${st.new_back} de ${st.new_8w} vuelven` : 'Aún sin gente nueva'}</small></div>
        <div class="kpi"><span class="lab">Faltas</span><b>${noShow === null ? '—' : noShow + '<i> %</i>'}</b><small>sin avisar o tarde</small></div>
        <div class="kpi"><span class="lab">Códigos este mes</span><b>${st.codes_month}</b><small>canjeados en el patrocinador</small></div>
      </div>
      <section class="sec"><div class="sec-h"><h3>Llegadas por semana</h3><span>registradas con código</span></div>
        <figure class="chart" role="img" aria-label="Llegadas por semana: ${st.weeks.map(w => `semana del ${wk(w.week)}, ${w.arrivals}`).join('; ')}">
          <div class="bars">${st.weeks.map((w, i) => `<button class="bar-c" data-i="${i}" aria-label="Semana del ${wk(w.week)}: ${w.arrivals} llegadas, ${w.new} nuevos"><span class="bar-v">${i === st.weeks.length - 1 || w.arrivals === max ? w.arrivals : ''}</span><span class="bar-b" style="height:${Math.max(2, w.arrivals / max * 100)}%"></span></button>`).join('')}</div>
          <div class="bars-x">${st.weeks.map(w => `<span>${wk(w.week)}</span>`).join('')}</div>
          <div class="bars-n"><span class="lab">Nuevos</span>${st.weeks.map(w => `<span>${w.new}</span>`).join('')}</div>
          <figcaption class="bar-tip" id="tip" aria-live="polite">Toca una barra para ver el detalle.</figcaption>
        </figure>
      </section>
      <section class="sec"><div class="sec-h"><h3>Socios</h3><span>${st.members} · llegadas totales</span></div>
        ${st.people.map(p => `<${owner && p.role !== 'owner' ? 'button' : 'div'} class="who wide" data-u="${esc(p.id)}" data-role="${esc(p.role)}" data-n="${esc(p.name)}"><span class="ini s">${initial(p.name)}</span><div><b>${esc(p.name)}</b><small>${p.role === 'owner' ? 'Gestiona' : p.role === 'pacer' ? 'Marca ritmo' : 'Socio'} · ${p.runs} ${p.runs === 1 ? 'llegada' : 'llegadas'}</small></div>${p.reliability === null ? '<span class="pc new">NUEVO</span>' : `<span class="pc${p.reliability < 70 ? ' low' : ''}">${p.reliability} %</span>`}</${owner && p.role !== 'owner' ? 'button' : 'div'}>`).join('')}
        ${owner ? '<p class="hint" style="margin-top:10px">Toca a un socio para que marque ritmo. Quien marca ritmo puede mostrar el código de llegada.</p>' : ''}
      </section><div style="height:30px"></div>`;
    $('#bk').onclick = back;
    $$('.bar-c', view).forEach(b => b.onclick = () => { const w = st.weeks[+b.dataset.i]; $$('.bar-c', view).forEach(x => x.classList.toggle('on', x === b)); $('#tip').textContent = `Semana del ${wk(w.week)}: ${w.arrivals} llegadas de ${w.runners} corredores, ${w.new} ${w.new === 1 ? 'nuevo' : 'nuevos'}.`; });
    if (owner) $$('button[data-u]', view).forEach(b => b.onclick = async () => {
      const pacer = b.dataset.role === 'pacer';
      if (!await confirmSheet({ k: 'Marcar ritmo', h: pacer ? `¿${b.dataset.n} deja de marcar ritmo?` : `¿${b.dataset.n} marca ritmo?`, p: pacer ? 'Seguirá siendo socio, pero ya no podrá mostrar el código de llegada ni ver el panel.' : 'Podrá mostrar el código de llegada en las sesiones y ver este panel.', ok: pacer ? 'Quitar' : 'Que marque ritmo' })) return;
      try { await D.setRole(id, b.dataset.u, pacer ? 'member' : 'pacer'); toast('Hecho.'); renderStats(id); } catch (e) { fail(e); }
    });
  }

  // ---------- perfil ----------
  async function renderMe() {
    S.screen = 'app'; tabScreen();
    await refreshMe(); if (!stillOn('perfil')) return;
    const m = S.me, r = m.reliability;
    view.innerHTML = `<header class="me-h"><span class="ini">${initial(m.name)}</span><div><h1>${esc(m.name)}</h1><p>${esc(m.city)} · ritmo cómodo ${esc(m.pace)} /km</p></div></header>
      <section class="relcard">
        <div class="lab">Tu fiabilidad</div>
        ${r === null ? '<div class="relbig none">Aún sin historial</div>' : `<div class="relbig">${r}<small> %</small></div>`}
        <div class="bar"><i style="width:${r ?? 0}%"></i></div>
        <p class="relnote">${r === null ? 'Ve a tu primera sesión y registra tu llegada: así empieza a contar.' : r >= 85 ? 'Muy bien. Cuando una sesión se llena, la lista de espera da prioridad a quien es fiable.' : `Avisa con ${LATE_H} horas si no puedes ir: la lista de espera da prioridad a quien es más fiable.`}</p>
        <div class="stats"><div><b>${m.runs || 0}</b><span>${m.runs === 1 ? 'sesión' : 'sesiones'}</span></div><div><b>${String(Math.round((+m.km || 0) * 10) / 10).replace('.', ',')}</b><span>km en grupo</span></div><div><b>${m.streak || 0}</b><span>${m.streak === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div></div>
      </section>
      ${m.clubs?.length ? `<section class="sec"><div class="sec-h"><h3>Tus clubes</h3></div><div class="list">${m.clubs.map(c => `<button data-c="${esc(c.id)}"><span><b>${esc(c.name)}</b><small>${c.role === 'owner' ? 'Lo gestionas' : c.role === 'pacer' ? 'Marcas ritmo' : 'Socio'}</small></span>${I.chev}</button>`).join('')}</div></section>` : ''}
      <nav class="menu">
        ${m.sponsors > 0 ? `<button id="m-lo">${I.store}<span>Panel de mi local</span><em>validar códigos</em>${I.chev}</button>` : ''}
        <button id="m-ed">${I.edit}<span>Editar perfil</span>${I.chev}</button>
        <button id="m-nc">${I.plus}<span>Crear un club</span>${I.chev}</button>
        <button id="m-ho">${I.help}<span>Cómo funciona</span>${I.chev}</button>
        <button id="m-so">${I.out}<span>Cerrar sesión</span></button>
        <button id="m-de" class="bad">${I.trash}<span>Borrar mi cuenta</span></button>
      </nav>
      <p class="foot">Nexo${D.demo ? ' · modo demo' : ''}</p>`;
    $$('[data-c]', view).forEach(b => b.onclick = () => nav('club=' + b.dataset.c));
    const lo = $('#m-lo'); if (lo) lo.onclick = sheetLocal;
    $('#m-ed').onclick = () => { S.fromApp = true; renderOnboarding(true); };
    $('#m-nc').onclick = () => nav('club-nuevo');
    $('#m-ho').onclick = sheetHowTo;
    $('#m-so').onclick = () => D.signOut();
    $('#m-de').onclick = async () => {
      if (!await confirmSheet({ k: 'Borrar cuenta', h: '¿Borras tu cuenta?', p: 'Se borran tu perfil, tus inscripciones y tu historial. Los clubes que gestionas se quedan sin responsable. No se puede deshacer.', ok: 'Borrar para siempre', bad: true })) return;
      try { await D.deleteMe(); await D.signOut(); } catch (e) { fail(e); }
    };
  }
  function sheetHowTo() {
    openSheet(`<p class="sh-k">Cómo funciona</p><h2 class="sh-h">Correr en grupo, con gente que viene</h2>
      <ol class="steps">
        <li><div><b>Elige club y ritmo</b><span>Cada sesión tiene grupos por ritmo con sus plazas. Ves quién va y lo fiable que es.</span></div></li>
        <li><div><b>Registra tu llegada</b><span>Quien marca el ritmo enseña un código. Lo escaneas o escribes las seis cifras.</span></div></li>
        <li><div><b>Tu fiabilidad</b><span>Cuenta las sesiones a las que fuiste. Borrarte con menos de ${LATE_H} horas o no aparecer la baja. Si un grupo se llena, la lista de espera da prioridad a quien es más fiable.</span></div></li>
        <li><div><b>El sitio de después</b><span>Al registrar tu llegada recibes un código de descuento para el bar del club.</span></div></li>
        <li><div><b>¿Llevas un club?</b><span>Publica sesiones semanales, nombra a quien marca ritmo y mira en el panel cuánta gente nueva repite.</span></div></li>
      </ol><button class="btn block" id="ok">Entendido</button>`, b => { $('#ok', b).onclick = closeSheet; });
  }

  // ---------- panel del local (patrocinador) ----------
  async function sheetLocal() {
    let vs; try { vs = await D.mySponsors(); } catch (e) { return fail(e); }
    const v = vs[0]; if (!v) return toast('No tienes ningún local asociado.', true);
    const diff = v.month_codes - v.last_month_codes;
    openSheet(`<p class="sh-k">Panel del local · ${esc(v.club)}</p><h2 class="sh-h">${esc(v.name)}</h2><p class="sh-p">${esc(v.offer)} · −${v.discount} % para quien llega con código.</p>
      <form class="form" id="rf" style="margin-bottom:18px"><div class="field"><label for="rc">Validar un código</label><input class="input mono" id="rc" name="code" placeholder="N-00000" autocomplete="off" autocapitalize="characters"></div>
        <div id="rres"></div><button class="btn block">Validar</button>${D.demo ? '<p class="hint" style="text-align:center">En la demo prueba con <b>N-48210</b>.</p>' : ''}</form>
      <div class="kv"><div><span class="lab">Códigos este mes</span><b>${v.month_codes}</b><small class="mute">${diff >= 0 ? '+' : '−'}${Math.abs(diff)} frente al mes pasado</small></div><div><span class="lab">Corredores distintos</span><b>${v.month_runners}</b></div>
        <div><span class="lab">Llegadas del club</span><b>${v.month_arrivals}</b><small class="mute">en sesiones contigo</small></div><div><span class="lab">Descuento</span><b>−${v.discount} %</b></div></div>
      <div class="sec-h" style="margin-top:4px"><h3 style="font-size:22px">Grupos que vienen</h3><span>7 días</span></div>
      <div class="list" style="border-top:0">${v.coming.length ? v.coming.map(c => `<div><span><b>${esc(c.title)}</b><small>${esc(dayName(c.starts_at))}, ${hhmm(c.starts_at)} · al terminar vienen</small></span><span class="r">${c.going}<small>apuntados</small></span></div>`).join('') : '<div><small>Ningún grupo esta semana.</small></div>'}</div>`, b => {
      const f = $('#rf', b), out = $('#rres', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); out.innerHTML = '';
        const code = f.code.value.trim(); if (!code) return;
        await busy(f.querySelector('.btn'), async () => {
          try { const r = await D.redeem(code); out.innerHTML = `<div class="result"><span class="lab" style="color:inherit">Código válido</span><b>−${r.discount} % para ${esc(r.name)}</b><span>${esc(r.session)} · ${esc(r.offer || '')}</span></div>`; f.code.value = ''; }
          catch (e) { out.innerHTML = `<div class="result bad"><span class="lab" style="color:inherit">No válido</span><b>${esc(msg(e))}</b></div>`; }
        });
      };
    });
  }

  boot();
})();

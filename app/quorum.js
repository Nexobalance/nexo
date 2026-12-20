// =============================================================
//  QUÓRUM · la app
//  Planes de deporte con día, hora y sitio. Ves quién va y lo
//  fiable que es, registras tu llegada con el código de quien
//  organiza y tienes descuento en el sitio de después.
// =============================================================
(function () {
  'use strict';
  const D = window.data;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), scrim = $('#scrim'), sheetBody = $('#sheetBody'), toastEl = $('#toast');
  const S = { me: null, screen: 'boot', tab: 'plans', filter: 'all', sport: null, mine: 'next', plans: [], sur: null, fromApp: false };

  const SPORTS = ['Running', 'Pádel', 'Tenis', 'Fútbol', 'Fútbol 7', 'Baloncesto', 'Ciclismo', 'Natación', 'Escalada', 'Yoga', 'Pilates', 'Crossfit', 'Senderismo', 'Trail', 'Vóley', 'Surf', 'Paddle surf', 'Gimnasio', 'Boxeo', 'Patinaje'];
  const CITIES = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Zaragoza', 'Málaga', 'Murcia', 'Palma', 'Las Palmas de Gran Canaria', 'Bilbao', 'Alicante', 'Córdoba', 'Valladolid', 'Vigo', 'Gijón', 'A Coruña', 'Vitoria-Gasteiz', 'Granada', 'Elche', 'Oviedo', 'Santa Cruz de Tenerife', 'Pamplona', 'Almería', 'San Sebastián', 'Santander', 'Burgos', 'Castellón de la Plana', 'Albacete', 'Logroño', 'Badajoz', 'Salamanca', 'Huelva', 'Marbella', 'León', 'Tarragona', 'Cádiz', 'Jaén', 'Ourense', 'Girona', 'Lugo', 'Cáceres', 'Toledo', 'Santiago de Compostela', 'Pontevedra', 'Segovia', 'Ávila', 'Guadalajara', 'Huesca', 'Teruel', 'Soria', 'Cuenca', 'Zamora', 'Palencia'];
  const LEVELS = [[null, 'Todos'], [0, 'Iniciación'], [1, 'Medio'], [2, 'Avanzado']];
  const levelName = l => (LEVELS.find(x => x[0] === l) || LEVELS[0])[1];
  const MIN_SUR = 85;

  // ---------- iconos (trazos propios, 24×24) ----------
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
    filter: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    store: '<svg viewBox="0 0 24 24"><path d="M4 9l1.5-5h13L20 9M4 9h16M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9M5 12v8h14v-8M10 20v-5h4v5"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/></svg>',
    help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.5M12 17h.01"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>'
  };

  // ---------- fechas ----------
  const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MON = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const d0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = d => Math.round((d0(d) - d0(new Date())) / 864e5);
  const hhmm = d => new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const longDate = d => { d = new Date(d); return `${DOW[d.getDay()]} ${d.getDate()} de ${MON[d.getMonth()]}`; };
  function dayName(d) { const n = dayDiff(d); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : cap(DOW[new Date(d).getDay()]); }
  function whenLine(d) { const n = dayDiff(d); return (n >= -1 && n <= 1 ? dayName(d) + ', ' : '') + (n >= -1 && n <= 1 ? longDate(d) : cap(longDate(d))); }
  const endOf = p => new Date(p.starts_at).getTime() + p.duration_min * 60e3;
  const inWindow = p => Date.now() <= endOf(p) + 2 * 36e5 && (D.demo || Date.now() >= new Date(p.starts_at).getTime() - 36e5);
  const isOver = p => Date.now() > endOf(p) + 2 * 36e5;
  const durTxt = m => m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`;

  // ---------- mensajes de error legibles ----------
  function msg(e) {
    const m = String(e?.message || e || '');
    if (/Invalid login/i.test(m)) return 'Email o contraseña incorrectos.';
    if (/already registered|already been registered/i.test(m)) return 'Ya hay una cuenta con ese email.';
    if (/Email not confirmed/i.test(m)) return 'Confirma tu email: te hemos enviado un enlace.';
    if (/Password should be|at least 6/i.test(m)) return 'La contraseña necesita al menos 6 caracteres.';
    if (/rate limit|security purposes/i.test(m)) return 'Demasiados intentos. Espera un minuto.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión. Inténtalo de nuevo.';
    if (e?.code === 'PGRST202' || /Could not find the function|schema cache/i.test(m)) return 'Falta preparar la base de datos: ejecuta quorum.sql en Supabase.';
    return m || 'Algo ha fallado. Inténtalo de nuevo.';
  }
  let tt;
  function toast(t, bad) { toastEl.textContent = t; toastEl.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => { toastEl.className = 'toast'; }, 3200); }
  const fail = e => toast(msg(e), true);
  async function busy(btn, fn) {
    if (btn.disabled) return; const t = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:16px;height:16px;border-color:currentColor;border-top-color:transparent"></span>';
    try { return await fn(); } catch (e) { fail(e); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = t; } }
  }
  const initial = n => esc((n || '?').trim().charAt(0).toUpperCase());

  // ---------- hoja inferior ----------
  let onClose = null;
  function openSheet(html, after) {
    sheetBody.innerHTML = html; sheet.scrollTop = 0; scrim.classList.add('on'); sheet.classList.add('on');
    after && after(sheetBody);
  }
  function closeSheet() { scrim.classList.remove('on'); sheet.classList.remove('on'); const f = onClose; onClose = null; f && f(); }
  scrim.addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
  function confirmSheet({ k, h, p, ok, bad }) {
    return new Promise(res => {
      openSheet(`<p class="sh-k ${bad ? 'hot' : ''}">${esc(k)}</p><h2 class="sh-h">${esc(h)}</h2><p class="sh-p">${p}</p>
        <div class="actions"><button class="btn ghost" data-x>Volver</button><button class="btn ${bad ? 'hot' : ''}" data-ok>${esc(ok)}</button></div>`, b => {
        b.querySelector('[data-x]').onclick = () => { res(false); closeSheet(); };
        b.querySelector('[data-ok]').onclick = () => { onClose = null; res(true); closeSheet(); };
      });
      onClose = () => res(false);
    });
  }

  // ---------- navegación ----------
  function setTab(t) { S.tab = t; $$('button', tabs).forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === t) || b.dataset.tab === t && b.setAttribute('aria-current', 'page')); }
  $$('button', tabs).forEach(b => b.addEventListener('click', () => {
    if (location.hash && location.hash !== '#') { S.pendingTab = b.dataset.tab; location.hash = ''; return; }
    go(b.dataset.tab);
  }));
  function go(t) {
    setTab(t); tabs.hidden = t === 'new'; view.scrollTop = 0;
    ({ plans: renderPlans, mine: renderMine, new: renderNew, me: renderMe })[t]();
  }
  function openPlan(id) { S.fromApp = true; location.hash = 'plan=' + id; }
  function back() { if (S.fromApp && history.length > 1) history.back(); else location.hash = ''; }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)); let m;
    if ((m = h.match(/^c=([^.]+)\.(\d{6})$/))) { history.replaceState(null, '', location.pathname + location.search + '#plan=' + m[1]); return checkinFromLink(m[1], m[2]); }
    if ((m = h.match(/^plan=(.+)$/))) return renderPlan(m[1]);
    const t = S.pendingTab || (S.tab === 'new' ? 'plans' : S.tab); S.pendingTab = null; go(t);
  }
  window.addEventListener('hashchange', () => { if (S.me) { closeSheet(); route(); } });

  // ---------- arranque ----------
  async function boot() {
    D.onAuth((ev, u) => {
      if (ev === 'PASSWORD_RECOVERY') return sheetNewPassword();
      if (ev === 'SIGNED_IN' && S.screen === 'auth') return loadMe();
      if (ev === 'SIGNED_OUT') { S.me = null; tabs.hidden = true; closeSheet(); renderAuth(); }
    });
    try {
      const u = await D.session();
      if (!u) return renderAuth();
      await loadMe();
    } catch (e) { renderError(e); }
  }
  async function loadMe() {
    S.screen = 'loading';
    try { S.me = await D.me(); } catch (e) { return renderError(e); }
    if (!S.me) return renderOnboarding();
    S.screen = 'app'; tabs.hidden = false; route();
    if (!localStorage.getItem('quorum-howto')) { localStorage.setItem('quorum-howto', '1'); setTimeout(sheetHowTo, 500); }
  }
  async function refreshMe() { try { S.me = await D.me() || S.me; } catch (e) { /* sigue con lo que hay */ } }
  function renderError(e) {
    S.screen = 'error'; tabs.hidden = true; view.className = 'view full';
    view.innerHTML = `<div class="auth"><p class="wm"><img src="../icons/quorum.svg" alt="">Quórum</p><h1>No hemos podido <i>cargar</i>.</h1><p class="lede">${esc(msg(e))}</p><form><button type="button" class="btn block" id="retry">Reintentar</button></form></div>`;
    $('#retry').onclick = () => location.reload();
  }

  // ---------- acceso ----------
  function renderAuth(mode = 'up') {
    S.screen = 'auth'; tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0;
    view.innerHTML = `<div class="auth">
      <p class="wm"><img src="../icons/quorum.svg" alt="">Quórum</p>
      <h1>Planes de deporte con gente <i>que viene</i>.</h1>
      <p class="lede">Cada plan tiene día, hora y sitio. Antes de apuntarte ves quién va y lo fiable que es.</p>
      <ol class="facts">
        <li>Registras tu llegada con el código de quien organiza.</li>
        <li>Faltar sin avisar con 24 horas baja tu fiabilidad.</li>
        <li>Después, descuento para el grupo en un sitio del barrio.</li>
      </ol>
      <form id="af" novalidate>
        <div class="seg"><button type="button" data-m="up" aria-pressed="${mode === 'up'}">Crear cuenta</button><button type="button" data-m="in" aria-pressed="${mode === 'in'}">Entrar</button></div>
        <input class="input" type="email" name="email" placeholder="Email" autocomplete="email" required>
        <input class="input" type="password" name="pw" placeholder="Contraseña${mode === 'up' ? ' (6 caracteres o más)' : ''}" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required minlength="6">
        <p class="err" id="aerr"></p>
        <button class="btn block" type="submit">${mode === 'up' ? 'Crear cuenta' : 'Entrar'}</button>
        ${mode === 'in' ? '<p class="fine"><button type="button" class="link" id="forgot">He olvidado mi contraseña</button></p>' : '<p class="fine">Al crear la cuenta aceptas que tu nombre y tu fiabilidad se vean en los planes a los que te apuntas.</p>'}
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
      const btn = f.querySelector('[type=submit]');
      await busy(btn, async () => {
        S.screen = 'busy';
        try {
          if (mode === 'up') {
            const r = await D.signUp(email, pw);
            if (r.needsConfirm) { S.screen = 'auth'; return renderCheckEmail(email); }
          } else await D.signIn(email, pw);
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
    view.innerHTML = `<div class="auth"><p class="wm"><img src="../icons/quorum.svg" alt="">Quórum</p>
      <h1>Mira tu <i>correo</i>.</h1><p class="lede">Te hemos enviado un enlace a <b>${esc(email)}</b>. Ábrelo desde este móvil para entrar.</p>
      <form><button type="button" class="btn ghost block" id="bk">Volver</button></form></div>`;
    $('#bk').onclick = () => renderAuth('in');
  }
  function sheetNewPassword() {
    openSheet(`<p class="sh-k">Contraseña</p><h2 class="sh-h">Elige una nueva</h2>
      <form class="form" id="npf"><input class="input" type="password" name="pw" placeholder="Nueva contraseña" autocomplete="new-password" minlength="6"><p class="err"></p><button class="btn block">Guardar</button></form>`, b => {
      const f = $('#npf', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); if (f.pw.value.length < 6) return f.querySelector('.err').textContent = 'Al menos 6 caracteres.';
        await busy(f.querySelector('button'), async () => { await D.setPassword(f.pw.value); closeSheet(); toast('Contraseña cambiada.'); if (!S.me) loadMe(); });
      };
    });
  }

  // ---------- perfil (alta y edición) ----------
  function renderOnboarding(edit) {
    S.screen = edit ? 'app' : 'onb'; tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0;
    const p = edit ? S.me : { name: '', city: '', zone: '', sports: [] };
    const picked = new Set(p.sports || []);
    view.innerHTML = `${edit ? `<div class="topbar"><button class="iconbtn" id="x" aria-label="Volver">${I.back}</button><h2>Editar perfil</h2><span style="width:40px"></span></div>` : ''}
      <div class="top"><p class="eyebrow">${edit ? 'Tu perfil' : 'Paso 1 de 1'}</p><h1 class="title">${edit ? 'Tus <i>datos</i>' : 'Cuéntanos <i>lo justo</i>'}</h1>
      ${edit ? '' : '<p class="lede">Con esto te enseñamos planes de tu ciudad y de tus deportes. Tu nombre lo ve quien va a tus planes.</p>'}</div>
      <form class="form" id="pf" novalidate style="margin-top:14px">
        <div class="field"><label for="pn">Nombre</label><input class="input" id="pn" name="name" maxlength="40" autocomplete="given-name" value="${esc(p.name)}" placeholder="Cómo quieres que te llamen"></div>
        <div class="two">
          <div class="field"><label for="pc">Ciudad</label><input class="input" id="pc" name="city" list="cities" maxlength="60" value="${esc(p.city)}" placeholder="Madrid"></div>
          <div class="field"><label for="pz">Barrio</label><input class="input" id="pz" name="zone" maxlength="60" value="${esc(p.zone)}" placeholder="Opcional"></div>
        </div>
        <datalist id="cities">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div class="field"><span class="lab">Deportes <span class="mute" style="text-transform:none;letter-spacing:0;font-weight:500">· elige uno o varios</span></span>
          <div class="chips">${SPORTS.map(s => `<button type="button" class="chip" aria-pressed="${picked.has(s)}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
        <p class="err" id="perr"></p>
        <button class="btn block" type="submit">${edit ? 'Guardar cambios' : 'Empezar'}</button>
        ${edit ? '' : '<p class="fine"><button type="button" class="link" id="so">Salir</button></p>'}
      </form>`;
    $$('[data-s]', view).forEach(b => b.onclick = () => { const s = b.dataset.s; picked.has(s) ? picked.delete(s) : picked.add(s); b.setAttribute('aria-pressed', picked.has(s)); });
    if (edit) $('#x').onclick = () => go('me');
    const so = $('#so'); if (so) so.onclick = () => D.signOut();
    const f = $('#pf');
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#perr'); e.textContent = '';
      const name = f.name.value.trim(), city = f.city.value.trim(), zone = f.zone.value.trim();
      if (name.length < 2) return e.textContent = 'Escribe tu nombre.';
      if (city.length < 2) return e.textContent = 'Escribe tu ciudad.';
      if (!picked.size) return e.textContent = 'Elige al menos un deporte.';
      const cityFix = CITIES.find(c => c.toLowerCase() === city.toLowerCase()) || city;
      await busy(f.querySelector('[type=submit]'), async () => {
        await D.saveProfile({ name, city: cityFix, zone, sports: SPORTS.filter(s => picked.has(s)) });
        if (edit) { await refreshMe(); toast('Perfil guardado.'); go('me'); } else await loadMe();
      });
    };
  }

  // ---------- lista de planes ----------
  const capDots = p => p.slots <= 16 ? `<span class="dots" style="--n:${Math.min(p.slots, 8)}">${Array.from({ length: p.slots }, (_, i) => `<i class="${i < p.people ? 'f' : ''}"></i>`).join('')}</span>` : '';
  function capLine(p) {
    const left = p.slots - p.people;
    if (p.status === 'cancelled') return '<span>Cancelado</span>';
    if (left <= 0) return '<span>Completo</span>';
    return `<span class="${left <= 2 ? 'hot' : ''}">${left <= 2 ? (left === 1 ? 'Queda 1' : `Quedan ${left}`) : `${p.people} de ${p.slots}`}</span>`;
  }
  function rowHTML(p, withDay) {
    const tag = p.status === 'cancelled' ? '<span class="tag">Cancelado</span>' : p.hosting ? '<span class="tag ok">Organizas</span>' : p.checked ? '<span class="tag ok">Llegaste</span>' : p.mine ? '<span class="tag ok">Vas</span>' : '';
    return `<button class="row${p.status === 'cancelled' ? ' cancel' : ''}${isOver(p) ? ' past' : ''}" data-plan="${esc(p.id)}">
      <div class="r-t">${hhmm(p.starts_at)}<small>${withDay ? esc(dayName(p.starts_at)) : durTxt(p.duration_min)}</small></div>
      <div><div class="r-k">${esc(p.sport)}${tag}</div>
        <div class="r-place">${esc(p.place)}</div>
        <div class="r-m">Organiza ${esc(p.hosting ? 'tú' : p.host_name || 'alguien')} · ${esc(levelName(p.level))}</div>
        ${p.venue ? `<div class="r-after">${I.cup}Después, ${esc(p.venue.name)} <b>−${p.venue.discount} %</b></div>` : ''}</div>
      <div class="r-cap">${capLine(p)}${p.slots - p.people > 0 && p.status !== 'cancelled' ? capDots(p) : ''}</div>
    </button>`;
  }
  function byDay(list, withDay) {
    const g = new Map();
    list.forEach(p => { const k = d0(p.starts_at).getTime(); g.has(k) || g.set(k, []); g.get(k).push(p); });
    return [...g.entries()].map(([k, ps]) => {
      const d = new Date(k), n = dayDiff(d);
      const h = n === 0 || n === 1 ? `${dayName(d)}<small>${DOW[d.getDay()]} ${d.getDate()}</small>` : `${cap(DOW[d.getDay()])}<small>${d.getDate()} de ${MON[d.getMonth()]}</small>`;
      return `<section class="day"><div class="day-h"><h3>${h}</h3><span>${ps.length} ${ps.length === 1 ? 'plan' : 'planes'}</span></div>${ps.map(p => rowHTML(p, withDay)).join('')}</section>`;
    }).join('');
  }
  const bindRows = root => $$('[data-plan]', root).forEach(b => b.onclick = () => openPlan(b.dataset.plan));

  function head(eyebrow, title, extra = '') { return `<header class="top"><p class="eyebrow">${eyebrow}</p><h1 class="title">${title}</h1>${extra}</header>`; }
  const loading = '<div class="boot" style="height:40vh"><div class="spin"></div></div>';
  const place = () => esc(S.me.city) + (S.me.zone ? `<span class="dot"></span>${esc(S.me.zone)}` : '');

  async function renderPlans() {
    S.screen = 'app'; view.className = 'view';
    view.innerHTML = head(place(), 'Planes') + loading;
    try { [S.plans, S.sur] = await Promise.all([D.plans(), D.surprise().catch(() => null)]); } catch (e) { fail(e); S.plans = []; }
    if (S.tab === 'plans' && !location.hash.slice(1)) drawPlans();
  }
  function drawPlans() {
    const now = new Date(), dow = now.getDay();
    let list = S.plans.filter(p => p.status === 'open' && !p.surprise && Date.now() < endOf(p));
    const fil = {
      all: () => true,
      today: p => dayDiff(p.starts_at) === 0,
      tomorrow: p => dayDiff(p.starts_at) === 1,
      weekend: p => { const d = new Date(p.starts_at).getDay(), n = dayDiff(p.starts_at); return (d === 6 || d === 0) && n <= (dow === 0 ? 0 : 7 - dow); }
    };
    list = list.filter(fil[S.filter]).filter(p => !S.sport || p.sport === S.sport);
    const sur = S.sur;
    const envelope = sur && S.filter === 'all' && !S.sport ? `<button class="envelope${sur.revealed ? ' open' : ''}" id="env"><span class="seal">?</span><div class="env-in">
        <span class="env-k">Plan sorpresa · ${esc(dayName(sur.starts_at))} ${hhmm(sur.starts_at)}</span>
        <span class="env-h">${sur.revealed ? esc(sur.title) : sur.mine ? 'Estás dentro. Aún no sabes de qué va.' : 'Algo distinto, con gente fiable'}</span>
        <span class="env-m">${sur.revealed ? 'Desvelado · ' : `Se desvela el ${DOW[new Date(sur.reveal_at).getDay()]} a las ${hhmm(sur.reveal_at)} · `}${sur.people} de ${sur.slots} plazas</span></div></button>` : '';
    const F = [['all', 'Todos'], ['today', 'Hoy'], ['tomorrow', 'Mañana'], ['weekend', 'Finde']];
    view.innerHTML = head(place(), 'Planes') +
      `<nav class="filters" aria-label="Filtrar">${F.map(([k, t]) => `<button class="ftab" data-f="${k}" aria-pressed="${S.filter === k}">${t}</button>`).join('')}
        <button class="fsport${S.sport ? ' on' : ''}" id="fs">${esc(S.sport || 'Deporte')}${I.down}</button></nav>` +
      envelope +
      (list.length ? byDay(list) : `<div class="empty"><h4>${S.filter === 'all' && !S.sport ? 'Aún no hay planes' : 'Nada con ese filtro'}</h4><p>${S.filter === 'all' && !S.sport ? 'Sé quien abre el primero. Con día, hora y sitio, la gente se apunta.' : 'Prueba con otro día u otro deporte, o crea tú el plan.'}</p><button class="btn" id="mk">Crear un plan</button></div>`);
    $$('[data-f]', view).forEach(b => b.onclick = () => { S.filter = b.dataset.f; drawPlans(); });
    $('#fs').onclick = sheetSportFilter;
    const env = $('#env'); if (env) env.onclick = sheetSurprise;
    const mk = $('#mk'); if (mk) mk.onclick = () => go('new');
    bindRows(view);
  }
  function sheetSportFilter() {
    const have = [...new Set(S.plans.filter(p => !p.surprise).map(p => p.sport))].sort((a, b) => a.localeCompare(b, 'es'));
    openSheet(`<p class="sh-k">Filtrar</p><h2 class="sh-h">Deporte</h2><div class="picker">
      <button data-v="" aria-pressed="${!S.sport}">Todos los deportes</button>${have.map(s => `<button data-v="${esc(s)}" aria-pressed="${S.sport === s}">${esc(s)}</button>`).join('')}</div>`, b => {
      $$('[data-v]', b).forEach(x => x.onclick = () => { S.sport = x.dataset.v || null; closeSheet(); drawPlans(); });
    });
  }

  // ---------- plan sorpresa ----------
  async function sheetSurprise() {
    let s; try { s = await D.surprise(); } catch (e) { return fail(e); }
    if (!s) return toast('Este plan sorpresa ya no está disponible.', true);
    S.sur = s;
    if (s.revealed) {
      return openSheet(`<p class="sh-k hot">Plan sorpresa · desvelado</p><h2 class="sh-h">${esc(s.title)}</h2>
        <div class="kv"><div><span class="lab">Cuándo</span><b>${esc(dayName(s.starts_at))}, ${hhmm(s.starts_at)}</b></div><div><span class="lab">Qué</span><b>${esc(s.sport)}</b></div>
        <div style="grid-column:1/-1;border-right:0"><span class="lab">Dónde</span><b>${esc(s.place)}</b></div></div>
        ${s.note ? `<p class="sh-p">${esc(s.note)}</p>` : ''}${s.venue ? `<p class="sh-p">Después: <b>${esc(s.venue)}</b>.</p>` : ''}
        <button class="btn block" id="go">${s.mine ? 'Ver mi plan' : 'Ver el plan'}</button>`, b => { $('#go', b).onclick = () => { closeSheet(); openPlan(s.id); }; });
    }
    const r = s.my_reliability, low = r !== null && r < s.min_reliability, full = s.people >= s.slots;
    const dots = n => '●'.repeat(n) + '<span style="opacity:.25">' + '●'.repeat(5 - n) + '</span>';
    openSheet(`<p class="sh-k hot">Plan sorpresa</p><h2 class="sh-h">${esc(cap(longDate(s.starts_at)))}, ${hhmm(s.starts_at)}</h2>
      <p class="sh-p">No sabes qué es hasta el ${DOW[new Date(s.reveal_at).getDay()]} a las ${hhmm(s.reveal_at)}. Solo para gente con fiabilidad del ${s.min_reliability} % o más, así que va quien dice que va.</p>
      <div class="hint-card"><small>La pista</small>${esc(s.hint)}</div>
      <div class="kv">
        <div><span class="lab">Zona</span><b>${esc(s.zone)}</b></div><div><span class="lab">Intensidad</span><b style="letter-spacing:.1em;font-size:16px;margin-top:8px">${dots(s.intensity)}</b></div>
        <div><span class="lab">Duración</span><b>${String(s.hours).replace('.', ',')} h</b></div><div><span class="lab">Precio</span><b>${s.price_max ? `hasta ${s.price_max} €` : 'Gratis'}</b></div>
      </div>
      ${s.mine ? `<div class="notice">${I.check}<span><b>Estás dentro.</b> Te lo contamos todo al desvelarlo. ${s.people} de ${s.slots} plazas.</span></div>`
        : low ? `<div class="notice hot">${I.info}<span>Tu fiabilidad es del <b>${r} %</b>. Este plan pide ${s.min_reliability} % o más: ve a los planes a los que te apuntas y registra tu llegada.</span></div>`
        : full ? `<div class="notice hot">${I.info}<span>Ya está completo.</span></div>` : `<p class="hint" style="margin:0 0 14px">${s.people} de ${s.slots} plazas ocupadas${r === null ? ' · como aún no tienes historial, puedes entrar' : ''}.</p>`}
      ${s.mine ? '' : `<button class="btn hot block" id="jn" ${low || full ? 'disabled' : ''}>Me apunto sin saber qué es</button>`}
      ${s.mine ? '<p class="fine"><button class="link bad" id="lv">No puedo ir</button></p>' : ''}
      ${D.demo ? '<p class="fine"><button class="link" id="rv">Desvelar ahora (demo)</button></p>' : ''}`, b => {
      const jn = $('#jn', b); if (jn) jn.onclick = () => busy(jn, async () => { await D.join(s.id); toast('Apuntado. Te avisamos al desvelarlo.'); closeSheet(); refreshList(); });
      const lv = $('#lv', b); if (lv) lv.onclick = async () => { closeSheet(); await leavePlan({ id: s.id, starts_at: s.starts_at }); refreshList(); };
      const rv = $('#rv', b); if (rv) rv.onclick = async () => { await D.demoReveal(); sheetSurprise(); refreshList(); };
    });
  }
  function refreshList() { if (!location.hash.slice(1) && S.screen === 'app') { if (S.tab === 'plans') renderPlans(); else if (S.tab === 'mine') renderMine(); } }

  // ---------- mis planes ----------
  async function renderMine() {
    S.screen = 'app'; view.className = 'view';
    view.innerHTML = head('Tu agenda', 'Mis planes') + loading;
    let list = [];
    try { list = (await D.plans()).filter(p => p.mine || p.hosting); } catch (e) { fail(e); }
    if (S.tab !== 'mine' || location.hash.slice(1)) return;
    const next = list.filter(p => p.status === 'open' && !isOver(p));
    const past = list.filter(p => p.status !== 'open' || isOver(p)).reverse();
    const now = next.find(p => inWindow(p) && !p.checked && Date.now() >= new Date(p.starts_at).getTime() - 36e5);
    const T = [['next', 'Próximos', next.length], ['past', 'Recientes', past.length]];
    const cur = S.mine === 'past' ? past : next;
    view.innerHTML = head('Tu agenda', 'Mis planes') +
      (now ? `<button class="ret" id="now"><div><b>${now.hosting ? 'Muestra el código de llegada' : 'Registra tu llegada'}</b><span>${esc(now.sport)} · ${hhmm(now.starts_at)} · ${esc(now.place)}</span></div>${I.chev}</button>` : '') +
      `<nav class="seg-top">${T.map(([k, t, n]) => `<button class="ftab" data-m="${k}" aria-pressed="${S.mine === k}">${t} <span class="mute">${n}</span></button>`).join('')}</nav>` +
      (cur.length ? (S.mine === 'past' ? `<section class="day">${cur.map(p => rowHTML(p, true)).join('')}</section>` : byDay(cur))
        : `<div class="empty"><h4>${S.mine === 'past' ? 'Nada reciente' : 'Sin planes a la vista'}</h4><p>${S.mine === 'past' ? 'Aquí verás los planes de los últimos dos días.' : 'Apúntate a uno o crea el tuyo. Aparecerán aquí.'}</p>${S.mine === 'past' ? '' : '<button class="btn" id="see">Ver planes</button>'}</div>`);
    $$('[data-m]', view).forEach(b => b.onclick = () => { S.mine = b.dataset.m; renderMine(); });
    const see = $('#see'); if (see) see.onclick = () => go('plans');
    if (now) $('#now').onclick = () => openPlan(now.id);
    bindRows(view);
  }

  // ---------- detalle del plan (billete) ----------
  async function renderPlan(id) {
    S.screen = 'app'; tabs.hidden = true; view.className = 'view full'; view.scrollTop = 0;
    const bar = (t = 'Plan') => `<div class="topbar"><button class="iconbtn" id="bk" aria-label="Volver">${I.back}</button><h2>${t}</h2><button class="iconbtn" id="sh" aria-label="Invitar">${I.share}</button></div>`;
    view.innerHTML = bar() + loading; $('#bk').onclick = back;
    let p, perk = null;
    try { p = await D.plan(id); if (p && p.checked && p.venue) perk = await D.perk(id).catch(() => null); } catch (e) { fail(e); }
    if (location.hash.slice(1) !== 'plan=' + id) return;
    if (!p) {
      view.innerHTML = bar() + `<div class="empty"><h4>Este plan no está disponible</h4><p>Puede que se haya cancelado o que aún no se haya desvelado.</p><button class="btn" id="hm">Ver planes</button></div>`;
      $('#bk').onclick = back; $('#sh').hidden = true; $('#hm').onclick = () => { location.hash = ''; }; return;
    }
    const left = p.slots - p.people, over = isOver(p), win = inWindow(p) && !over;
    const rels = p.attendees.map(a => a.reliability).filter(x => x !== null);
    const avg = rels.length ? Math.round(rels.reduce((a, b) => a + b, 0) / rels.length) : null;
    const hostA = p.attendees.find(a => a.host);
    const status = p.status === 'cancelled' ? '<span class="hot">Cancelado</span>' : over ? '<span>Terminado</span>' : p.hosting ? '<span>Organizas</span>' : p.mine ? '<span>Vas</span>' : left <= 0 ? '<span>Completo</span>' : left <= 2 ? `<span class="hot">${left === 1 ? 'Queda 1 plaza' : `Quedan ${left} plazas`}</span>` : '';
    const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.place + ', ' + p.city);
    const who = p.attendees.map(a => `<div class="who"><span class="ini s">${initial(a.name)}</span><div><b>${esc(a.name || 'Alguien')}</b>${a.id === S.me.id ? ' <span class="mute">(tú)</span>' : ''}<small>${a.host ? 'Organiza' : 'Se ha apuntado'}${a.checked ? ' · ha llegado' : ''}</small></div>
      ${a.checked ? I.check.replace('<svg', '<svg class="ck"') : ''}${a.reliability === null ? '<span class="pc new">NUEVO</span>' : `<span class="pc${a.reliability < 70 ? ' low' : ''}">${a.reliability} %</span>`}</div>`).join('');
    let after = '';
    if (p.venue) {
      const v = p.venue;
      after = `<section class="sec"><div class="sec-h"><h3>Después del plan</h3><span>Para el grupo</span></div>` + (perk
        ? `<div class="coupon got${perk.redeemed_at ? ' used' : ''}"><div><small class="lab">Tu código</small><h4>${esc(perk.name)}</h4><p>${esc(perk.address || '')}</p><span class="code">${esc(perk.code)}</span><p class="c-offer">${perk.redeemed_at ? 'Ya lo has usado. ¡Que aproveche!' : `Enséñalo al pedir. ${esc(perk.offer || '')}`}</p></div><div class="c-pc"><b>−${perk.discount}%</b><small>dto.</small></div></div>`
        : `<div class="coupon"><div><h4>${esc(v.name)}</h4><p>${esc(v.address || '')}</p><p class="c-offer">${esc(v.offer || '')}. ${p.mine ? 'Al registrar tu llegada tendrás tu código.' : 'Quien registra su llegada recibe un código.'}</p></div><div class="c-pc"><b>−${v.discount}%</b><small>dto.</small></div></div>`) + '</section>';
    }
    let dock = '';
    if (p.status === 'cancelled') dock = `<div class="notice hot">${I.info}<span>Quien organiza ha cancelado este plan.</span></div>`;
    else if (over) dock = `<div class="notice">${I.info}<span>Este plan ya terminó.${p.checked ? ' Registraste tu llegada.' : ''}</span></div>`;
    else if (p.hosting) dock = (win ? `<button class="btn acc block" id="hc">${I.qr}Mostrar código de llegada</button>` : `<div class="notice">${I.clock}<span>Una hora antes del plan verás aquí el <b>código de llegada</b> para el grupo.</span></div><button class="btn block" id="inv">${I.share}Invitar a gente</button>`) +
      `<div class="rowbtns">${win ? '<button class="link" id="inv2">Invitar</button>' : ''}<button class="link bad" id="cn">Cancelar el plan</button></div>`;
    else if (p.mine) dock = (p.checked ? `<div class="notice">${I.check}<span><b>Llegada registrada.</b> Cuenta para tu fiabilidad.</span></div>`
        : win ? `<button class="btn acc block" id="ci">${I.scan}Registrar llegada</button>` : `<div class="notice">${I.clock}<span>Una hora antes podrás <b>registrar tu llegada</b> con el código de quien organiza.</span></div>`) +
      (Date.now() < new Date(p.starts_at).getTime() ? `<div class="rowbtns"><button class="link" id="inv2">Invitar</button><button class="link bad" id="lv">No puedo ir</button></div>` : '');
    else if (left <= 0) dock = `<button class="btn block" disabled>Completo</button>`;
    else dock = `<div class="actions"><button class="btn ghost" id="inv">Invitar</button><button class="btn" id="jn">Me apunto</button></div><p class="fine">Si te borras con menos de 24 horas, cuenta como falta.</p>`;

    view.innerHTML = bar(esc(p.sport)) + `
      <article class="ticket">
        <div class="t-sec">
          <div class="t-k"><span>${esc(p.sport)}</span>${status}</div>
          <div class="t-time">${hhmm(p.starts_at)}</div>
          <div class="t-day">${esc(whenLine(p.starts_at))}</div>
          <div class="t-place">${I.pin}<div><b>${esc(p.place)}</b><a href="${maps}" target="_blank" rel="noopener">${esc(p.city)} · Abrir en el mapa</a></div></div>
          ${p.note ? `<p class="t-note">${esc(p.note)}</p>` : ''}
        </div>
        <div class="perf"></div>
        <div class="t-sec">
          <div class="grid3"><div><div class="lab">Plazas</div><div class="val">${p.people}<small> / ${p.slots}</small></div></div>
            <div><div class="lab">Duración</div><div class="val">${durTxt(p.duration_min)}</div></div>
            <div><div class="lab">Nivel</div><div class="val" style="font-size:20px;margin-top:8px">${esc(levelName(p.level))}</div></div></div>
          <div class="host"><span class="ini">${initial(p.host_name)}</span><div><b>Organiza ${esc(p.hosting ? 'tú' : p.host_name || 'alguien')}</b><span>${hostA && hostA.reliability !== null ? `Fiabilidad del ${hostA.reliability} %` : 'Aún sin historial'}</span></div></div>
        </div>
      </article>
      <section class="sec"><div class="sec-h"><h3>Quién va</h3><span>${avg === null ? 'Sin historial aún' : `Fiabilidad media ${avg} %`}</span></div>${who}</section>
      ${after}
      <div class="dock">${dock}</div>`;
    $('#bk').onclick = back;
    const share = () => sharePlan(p);
    $('#sh').onclick = share;
    ['inv', 'inv2'].forEach(k => { const b = $('#' + k); if (b) b.onclick = share; });
    const jn = $('#jn'); if (jn) jn.onclick = () => busy(jn, async () => { await D.join(p.id); toast('Te has apuntado. Nos vemos allí.'); renderPlan(id); });
    const lv = $('#lv'); if (lv) lv.onclick = async () => { if (await leavePlan(p)) renderPlan(id); };
    const cn = $('#cn'); if (cn) cn.onclick = async () => {
      const late = new Date(p.starts_at) - Date.now() < 864e5 && p.people > 1;
      if (!await confirmSheet({ k: 'Cancelar el plan', h: '¿Cancelas el plan?', p: `Avisaremos a ${p.people - 1 === 1 ? 'la persona apuntada' : `las ${p.people - 1} personas apuntadas`}.${late ? ' <b>Quedan menos de 24 horas</b>, así que contará como falta en tu fiabilidad.' : ''}`, ok: 'Cancelar el plan', bad: true })) return;
      try { await D.cancel(p.id); toast('Plan cancelado.'); renderPlan(id); } catch (e) { fail(e); }
    };
    const ci = $('#ci'); if (ci) ci.onclick = () => sheetCheckin(p);
    const hc = $('#hc'); if (hc) hc.onclick = () => sheetHostCode(p);
  }
  async function leavePlan(p) {
    const late = new Date(p.starts_at) - Date.now() < 864e5;
    if (!await confirmSheet({ k: 'Borrarte', h: '¿No puedes ir?', p: late ? 'Quedan <b>menos de 24 horas</b>: si te borras ahora, cuenta como falta en tu fiabilidad. Aun así, avisar es mejor que no aparecer.' : 'Te borramos y tu plaza queda libre para otra persona. Como falta más de un día, no afecta a tu fiabilidad.', ok: 'Borrarme', bad: late })) return false;
    try { const l = await D.leave(p.id); toast(l ? 'Te has borrado. Cuenta como falta.' : 'Te has borrado del plan.'); return true; } catch (e) { fail(e); return false; }
  }
  async function sharePlan(p) {
    const url = location.origin + location.pathname + '#plan=' + p.id;
    const text = `${p.sport} · ${dayName(p.starts_at)} ${hhmm(p.starts_at)} · ${p.place}. ¿Te vienes?`;
    try {
      if (navigator.share) return await navigator.share({ title: 'Quórum', text, url });
      await navigator.clipboard.writeText(text + ' ' + url); toast('Enlace copiado.');
    } catch (e) { if (e?.name !== 'AbortError') toast('No se ha podido compartir.', true); }
  }

  // ---------- llegada ----------
  let stream = null;
  function stopScan() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  function sheetCheckin(p) {
    const canScan = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
    openSheet(`<p class="sh-k">Registrar llegada</p><h2 class="sh-h">Pide el código a ${esc(p.host_name || 'quien organiza')}</h2>
      <p class="sh-p">Son seis cifras que aparecen en su móvil. También puedes escanear su QR con la cámara.</p>
      <div id="scanbox"></div>
      <form class="form" id="cf"><input class="input code6" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="······" aria-label="Código de llegada">
      <p class="err"></p><button class="btn acc block">Confirmar llegada</button>
      ${canScan ? `<button type="button" class="btn ghost block" id="sc">${I.scan}Escanear el QR</button>` : ''}
      ${D.demo ? '<p class="hint" style="text-align:center">En la demo, el código es <b>123456</b>.</p>' : ''}</form>`, b => {
      const f = $('#cf', b), err = f.querySelector('.err');
      const send = code => busy(f.querySelector('.btn.acc'), async () => {
        try { await D.checkin(p.id, code); } catch (e) { err.textContent = msg(e); return; }
        stopScan(); closeSheet(); toast('Llegada registrada. ¡Buen plan!'); renderPlan(p.id);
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
            try { const r = await det.detect(v); const m = r[0]?.rawValue.match(/#c=([^.]+)\.(\d{6})/); if (m) { stopScan(); if (m[1] !== String(p.id)) { err.textContent = 'Ese QR es de otro plan.'; return; } f.code.value = m[2]; return send(m[2]); } } catch (e) { /* sigue */ }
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
    try { await D.checkin(id, code); toast('Llegada registrada. ¡Buen plan!'); } catch (e) { fail(e); }
    renderPlan(id);
  }
  async function sheetHostCode(p) {
    let code; try { code = await D.hostCode(p.id); } catch (e) { return fail(e); }
    const url = location.origin + location.pathname + '#c=' + p.id + '.' + code;
    let svg = '';
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); svg = q.createSvgTag(6, 0); } catch (e) { /* sin QR, quedan las cifras */ }
    openSheet(`<p class="sh-k">Código de llegada</p><h2 class="sh-h">Enséñalo al grupo</h2>
      <p class="sh-p">Cada persona lo escanea o escribe las cifras al llegar. Tu llegada ya cuenta.</p>
      ${svg ? `<div class="qrbox">${svg}</div>` : ''}<div class="bigcode">${esc(code)}</div>
      <p class="fine">Vale desde una hora antes hasta dos horas después del plan.</p>
      <button class="btn ghost block" style="margin-top:16px" id="ok">Hecho</button>`, b => { $('#ok', b).onclick = () => { closeSheet(); renderPlan(p.id); }; });
  }

  // ---------- crear un plan ----------
  async function renderNew() {
    S.screen = 'app'; tabs.hidden = true; view.className = 'view full';
    const mySports = S.me.sports?.length ? S.me.sports : SPORTS.slice(0, 6);
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const st = { sport: mySports[0], day: iso(days[0]), dur: 60, slots: 8, level: null, venue: null, other: false };
    const nowH = new Date().getHours();
    if (nowH >= 20) st.day = iso(days[1]);
    view.innerHTML = `<div class="topbar"><button class="iconbtn" id="x" aria-label="Cerrar">${I.close}</button><h2>Nuevo plan</h2><span style="width:40px"></span></div>
      <div class="top" style="padding-top:6px"><h1 class="title">Organiza un <i>plan</i></h1><p class="lede">Con día, hora y sitio claros. Lo verá la gente de ${esc(S.me.city)}.</p></div>
      <form class="form" id="nf" novalidate style="margin-top:12px">
        <div class="field"><span class="lab">Deporte</span><div class="chips" id="sp">${mySports.map(s => `<button type="button" class="chip" data-v="${esc(s)}" aria-pressed="${s === st.sport}">${esc(s)}</button>`).join('')}<button type="button" class="chip add" data-v="" aria-pressed="false">Otro</button></div>
          <input class="input" name="other" maxlength="40" placeholder="¿Qué deporte?" list="sportsl" hidden><datalist id="sportsl">${SPORTS.map(s => `<option value="${esc(s)}">`).join('')}</datalist></div>
        <div class="field"><span class="lab">Día</span><div class="chips" id="dy">${days.map((d, i) => `<button type="button" class="chip" data-v="${iso(d)}" aria-pressed="${iso(d) === st.day}">${i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : cap(DOW[d.getDay()].slice(0, 3)) + ' ' + d.getDate()}</button>`).join('')}<button type="button" class="chip add" data-v="" aria-pressed="false">Otra fecha</button></div>
          <input class="input" type="date" name="date" min="${iso(days[0])}" hidden></div>
        <div class="two"><div class="field"><label for="tm">Hora</label><input class="input" type="time" id="tm" name="time" value="${nowH >= 18 && nowH < 20 ? '20:30' : '19:30'}" step="300"></div>
          <div class="field"><span class="lab">Plazas</span><div class="stepper"><button type="button" data-d="-1" aria-label="Menos">−</button><output id="sl">8</output><button type="button" data-d="1" aria-label="Más">+</button></div></div></div>
        <div class="field"><span class="lab">Duración</span><div class="chips" id="du">${[45, 60, 90, 120, 180].map(m => `<button type="button" class="chip" data-v="${m}" aria-pressed="${m === st.dur}">${durTxt(m)}</button>`).join('')}</div></div>
        <div class="field"><label for="pl">Sitio exacto</label><input class="input" id="pl" name="place" maxlength="120" placeholder="Ej.: Parque del Oeste, entrada de Moncloa"><p class="hint">Que se pueda encontrar sin preguntar.</p></div>
        <div class="field"><span class="lab">Nivel</span><div class="chips" id="lvl">${LEVELS.map(([v, t]) => `<button type="button" class="chip" data-v="${v === null ? '' : v}" aria-pressed="${v === st.level}">${t}</button>`).join('')}</div></div>
        <div class="field"><span class="lab">Y después</span><div class="radios" id="vn"><p class="hint" style="padding:12px 0">Buscando sitios…</p></div></div>
        <div class="field"><label for="nt">Nota para el grupo</label><textarea class="input" id="nt" name="note" maxlength="300" placeholder="Ritmo, material, punto exacto de encuentro…"></textarea></div>
        <p class="err" id="nerr"></p>
        <button class="btn block" type="submit">Publicar el plan</button>
      </form>`;
    const f = $('#nf');
    $('#x').onclick = () => go('plans');
    const pick = (box, fn) => $$('[data-v]', $(box)).forEach(b => b.onclick = () => { $$('[data-v]', $(box)).forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.v, b); });
    pick('#sp', v => { st.sport = v; f.other.hidden = !!v; if (!v) f.other.focus(); });
    pick('#dy', v => { st.day = v; f.date.hidden = !!v; if (!v) f.date.focus(); });
    pick('#du', v => { st.dur = +v; });
    pick('#lvl', v => { st.level = v === '' ? null : +v; });
    $$('[data-d]', f).forEach(b => b.onclick = () => { st.slots = Math.max(2, Math.min(40, st.slots + +b.dataset.d)); $('#sl').textContent = st.slots; });
    try {
      const vs = await D.venues(S.me.city);
      const box = $('#vn'); if (!box) return;
      box.innerHTML = `<label class="radio"><input type="radio" name="venue" value="" checked><div><b>Sin sitio de después</b><small>Cada uno a su casa</small></div><span></span></label>` +
        vs.map(v => `<label class="radio"><input type="radio" name="venue" value="${esc(v.id)}"><div><b>${esc(v.name)}</b><small>${esc(v.offer || '')} · ${esc(v.address || '')}</small></div><span class="pct">−${v.discount} %</span></label>`).join('') +
        (vs.length ? '' : `<p class="hint" style="padding:12px 0">Aún no hay locales asociados en ${esc(S.me.city)}.</p>`);
    } catch (e) { const box = $('#vn'); if (box) box.innerHTML = `<p class="hint" style="padding:12px 0">${esc(msg(e))}</p>`; }
    f.onsubmit = async ev => {
      ev.preventDefault(); const e = $('#nerr'); e.textContent = '';
      const sport = (st.sport || f.other.value).trim(), day = st.day || f.date.value, place = f.place.value.trim();
      if (sport.length < 2) return e.textContent = 'Elige el deporte.';
      if (!day) return e.textContent = 'Elige el día.';
      if (!f.time.value) return e.textContent = 'Elige la hora.';
      if (place.length < 2) return e.textContent = 'Escribe el sitio exacto.';
      const [y, mo, d] = day.split('-').map(Number), [h, mi] = f.time.value.split(':').map(Number);
      const when = new Date(y, mo - 1, d, h, mi);
      if (when < Date.now() + 15 * 60e3) return e.textContent = 'Esa hora ya ha pasado o está muy cerca. Elige al menos dentro de 15 minutos.';
      await busy(f.querySelector('[type=submit]'), async () => {
        const id = await D.createPlan({ sport, starts_at: when.toISOString(), duration_min: st.dur, place, city: S.me.city, slots: st.slots, level: st.level, note: f.note.value.trim(), venue_id: (f.querySelector('[name=venue]:checked') || {}).value || null });
        toast('Plan publicado. Compártelo para que se llene.'); setTab('mine'); S.mine = 'next'; S.fromApp = false; location.hash = 'plan=' + id;
      });
    };
  }

  // ---------- perfil ----------
  async function renderMe() {
    S.screen = 'app'; view.className = 'view';
    await refreshMe(); if (S.tab !== 'me' || location.hash.slice(1)) return;
    const m = S.me, r = m.reliability;
    view.innerHTML = `<header class="me-h"><span class="ini">${initial(m.name)}</span><div><h1>${esc(m.name)}</h1><p>${esc(m.city)}${m.zone ? ' · ' + esc(m.zone) : ''}</p></div></header>
      <div class="sports">${(m.sports || []).map(s => `<span>${esc(s)}</span>`).join('')}</div>
      <section class="relcard">
        <div class="lab">Tu fiabilidad</div>
        ${r === null ? '<div class="relbig none">Aún sin historial</div>' : `<div class="relbig">${r}<small> %</small></div>`}
        <div class="bar"><i style="width:${r ?? 0}%"></i><b title="85 %"></b></div>
        <p class="relnote">${r === null ? 'Ve a tu primer plan y registra tu llegada: así empieza a contar.' : r >= MIN_SUR ? 'Puedes entrar en los planes sorpresa. Mantenla: avisa con 24 horas si no puedes ir.' : `Con ${MIN_SUR} % o más entras en los planes sorpresa. Sube yendo a los planes a los que te apuntas.`}</p>
        <div class="stats"><div><b>${m.streak || 0}</b><span>${m.streak === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div><b>${m.attended || 0}</b><span>${m.attended === 1 ? 'plan hecho' : 'planes hechos'}</span></div><div><b>${m.people || 0}</b><span>gente conocida</span></div></div>
      </section>
      <nav class="menu">
        <button id="m-ed">${I.edit}<span>Editar perfil</span>${I.chev}</button>
        ${m.venues > 0 ? `<button id="m-ve">${I.store}<span>Panel de mi local</span>${I.chev}</button>` : ''}
        ${m.is_admin ? `<button id="m-ad">${I.key}<span>Administración</span>${I.chev}</button>` : ''}
        <button id="m-ho">${I.help}<span>Cómo funciona</span>${I.chev}</button>
        <button id="m-so">${I.out}<span>Cerrar sesión</span></button>
        <button id="m-de" class="bad">${I.trash}<span>Borrar mi cuenta</span></button>
      </nav>
      <p class="foot">Quórum${D.demo ? ' · modo demo' : ''}</p>`;
    $('#m-ed').onclick = () => renderOnboarding(true);
    const ve = $('#m-ve'); if (ve) ve.onclick = sheetVenue;
    const ad = $('#m-ad'); if (ad) ad.onclick = () => sheetAdmin('venues');
    $('#m-ho').onclick = sheetHowTo;
    $('#m-so').onclick = () => D.signOut();
    $('#m-de').onclick = async () => {
      if (!await confirmSheet({ k: 'Borrar cuenta', h: '¿Borras tu cuenta?', p: 'Se borran tu perfil, tus planes y tu historial. No se puede deshacer.', ok: 'Borrar para siempre', bad: true })) return;
      try { await D.deleteMe(); await D.signOut(); } catch (e) { fail(e); }
    };
  }
  function sheetHowTo() {
    openSheet(`<p class="sh-k">Cómo funciona</p><h2 class="sh-h">Planes con gente que viene</h2>
      <ol class="steps">
        <li><div><b>Elige un plan</b><span>Todos tienen día, hora y sitio. Antes de apuntarte ves quién va y su fiabilidad.</span></div></li>
        <li><div><b>Registra tu llegada</b><span>Quien organiza enseña un código. Lo escaneas o escribes las seis cifras.</span></div></li>
        <li><div><b>Tu fiabilidad</b><span>Son los planes a los que fuiste entre los que te comprometiste. Borrarte con menos de 24 horas o no aparecer la baja.</span></div></li>
        <li><div><b>El sitio de después</b><span>Al registrar tu llegada recibes un código de descuento para el local del plan.</span></div></li>
        <li><div><b>El plan sorpresa</b><span>Uno a la semana. No sabes qué es hasta la víspera. Solo con fiabilidad del ${MIN_SUR} % o más.</span></div></li>
      </ol><button class="btn block" id="ok">Entendido</button>`, b => { $('#ok', b).onclick = closeSheet; });
  }

  // ---------- panel del local ----------
  async function sheetVenue() {
    let vs; try { vs = await D.myVenues(); } catch (e) { return fail(e); }
    const v = vs[0]; if (!v) return toast('No tienes ningún local asociado.', true);
    openSheet(`<p class="sh-k">Panel del local</p><h2 class="sh-h">${esc(v.name)}</h2><p class="sh-p">${esc(v.offer || '')} · −${v.discount} % para quien llega con código.</p>
      <form class="form" id="rf" style="margin-bottom:18px"><div class="field"><label for="rc">Validar un código</label><input class="input" id="rc" name="code" placeholder="Q-00000" autocomplete="off" autocapitalize="characters" style="font-family:var(--mono);letter-spacing:.1em;font-size:20px"></div>
        <div id="rres"></div><button class="btn block">Validar</button>${D.demo ? '<p class="hint" style="text-align:center">En la demo prueba con <b>Q-48210</b>.</p>' : ''}</form>
      <div class="kv"><div><span class="lab">Códigos este mes</span><b>${v.month_codes}</b></div><div><span class="lab">Grupos este mes</span><b>${v.month_groups}</b></div></div>
      <div class="sec-h" style="margin-top:4px"><h3 style="font-size:22px">Grupos que vienen</h3><span>7 días</span></div>
      <div class="list" style="border-top:0">${v.coming.length ? v.coming.map(c => `<div><b>${esc(c.sport)}</b><small>${esc(dayName(c.starts_at))}, ${hhmm(c.starts_at)} · el plan termina y vienen</small><span class="r">${c.people}<small>personas</small></span></div>`).join('') : '<div><small>Ningún grupo esta semana.</small></div>'}</div>`, b => {
      const f = $('#rf', b), out = $('#rres', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); out.innerHTML = '';
        const code = f.code.value.trim(); if (!code) return;
        await busy(f.querySelector('.btn'), async () => {
          try { const r = await D.redeem(code); out.innerHTML = `<div class="result"><span class="lab" style="color:inherit">Código válido</span><b>−${r.discount} % para ${esc(r.name)}</b><span>${esc(r.sport)} · ${esc(r.offer || '')}</span></div>`; f.code.value = ''; }
          catch (e) { out.innerHTML = `<div class="result bad"><span class="lab" style="color:inherit">No válido</span><b>${esc(msg(e))}</b></div>`; }
        });
      };
    });
  }

  // ---------- administración ----------
  async function sheetAdmin(tab) {
    const T = `<nav class="tabs2"><button class="ftab" data-t="venues" aria-pressed="${tab === 'venues'}">Locales</button><button class="ftab" data-t="surprise" aria-pressed="${tab === 'surprise'}">Plan sorpresa</button></nav>`;
    const bindT = b => $$('[data-t]', b).forEach(x => x.onclick = () => sheetAdmin(x.dataset.t));
    if (tab === 'venues') {
      let vs; try { vs = await D.adminVenues(); } catch (e) { return fail(e); }
      return openSheet(`<p class="sh-k">Administración</p><h2 class="sh-h">Quórum</h2>${T}
        <div class="list">${vs.map(v => `<div><b>${esc(v.name)}</b><small>${esc(v.city)} · ${esc(v.offer || '')}${v.owner_email ? ' · ' + esc(v.owner_email) : ' · sin dueño'}${v.active ? '' : ' · inactivo'}</small><span class="r">−${v.discount}%</span></div>`).join('') || '<div><small>Aún no hay locales.</small></div>'}</div>
        <form class="form" id="vf"><div class="sec-h"><h3 style="font-size:22px">Nuevo local</h3></div>
          <div class="field"><label>Nombre</label><input class="input" name="name" maxlength="60"></div>
          <div class="two"><div class="field"><label>Ciudad</label><input class="input" name="city" list="cities2" value="${esc(S.me.city)}"></div><div class="field"><label>Descuento %</label><input class="input" name="discount" type="number" min="5" max="50" value="15"></div></div>
          <datalist id="cities2">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
          <div class="field"><label>Dirección</label><input class="input" name="address" maxlength="120"></div>
          <div class="field"><label>Oferta</label><input class="input" name="offer" maxlength="80" placeholder="Caña y tapa"></div>
          <div class="field"><label>Email de quien lo lleva</label><input class="input" name="owner" type="email" placeholder="Debe tener cuenta en Quórum"></div>
          <p class="err"></p><button class="btn block">Guardar local</button></form>`, b => {
        bindT(b); const f = $('#vf', b);
        f.onsubmit = async ev => {
          ev.preventDefault(); const e = f.querySelector('.err'); e.textContent = '';
          if (f.name.value.trim().length < 2 || f.city.value.trim().length < 2) return e.textContent = 'Nombre y ciudad son obligatorios.';
          await busy(f.querySelector('.btn'), async () => {
            await D.adminSaveVenue({ name: f.name.value.trim(), city: f.city.value.trim(), address: f.address.value.trim(), offer: f.offer.value.trim(), discount: +f.discount.value || 15, owner_email: f.owner.value.trim() });
            toast('Local guardado.'); sheetAdmin('venues');
          });
        };
      });
    }
    let vs = []; try { vs = await D.venues(S.me.city); } catch (e) { /* sin locales */ }
    const sat = new Date(); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7 || 7)); sat.setHours(10, 0, 0, 0);
    const fri = new Date(sat); fri.setDate(fri.getDate() - 1); fri.setHours(20, 0, 0, 0);
    const loc = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    openSheet(`<p class="sh-k">Administración</p><h2 class="sh-h">Quórum</h2>${T}
      <form class="form" id="sf">
        <p class="hint">Lo que ve la gente antes de desvelarlo:</p>
        <div class="two"><div class="field"><label>Ciudad</label><input class="input" name="city" value="${esc(S.me.city)}"></div><div class="field"><label>Zona</label><input class="input" name="zone" placeholder="Centro"></div></div>
        <div class="two"><div class="field"><label>Empieza</label><input class="input" type="datetime-local" name="start" value="${loc(sat)}"></div><div class="field"><label>Se desvela</label><input class="input" type="datetime-local" name="reveal" value="${loc(fri)}"></div></div>
        <div class="two"><div class="field"><label>Plazas</label><input class="input" type="number" name="slots" min="2" max="40" value="12"></div><div class="field"><label>Horas</label><input class="input" type="number" name="hours" min="0.5" max="10" step="0.5" value="2"></div></div>
        <div class="two"><div class="field"><label>Intensidad 1–5</label><input class="input" type="number" name="intensity" min="1" max="5" value="2"></div><div class="field"><label>Precio máx. €</label><input class="input" type="number" name="price" min="0" value="12"></div></div>
        <div class="field"><label>La pista</label><input class="input" name="hint" maxlength="140" placeholder="Vas a acabar con los pies mojados."></div>
        <p class="hint">Lo que se desvela:</p>
        <div class="field"><label>Título</label><input class="input" name="title" maxlength="80"></div>
        <div class="two"><div class="field"><label>Deporte</label><input class="input" name="sport" list="sportsl2"></div><div class="field"><label>Sitio</label><input class="input" name="place"></div></div>
        <datalist id="sportsl2">${SPORTS.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
        <div class="field"><label>Nota</label><textarea class="input" name="note" maxlength="300"></textarea></div>
        <div class="field"><label>Sitio de después</label><select class="input" name="venue"><option value="">Ninguno</option>${vs.map(v => `<option value="${esc(v.id)}">${esc(v.name)} (−${v.discount} %)</option>`).join('')}</select></div>
        <p class="err"></p><button class="btn hot block">Crear plan sorpresa</button></form>`, b => {
      bindT(b); const f = $('#sf', b);
      f.onsubmit = async ev => {
        ev.preventDefault(); const e = f.querySelector('.err'); e.textContent = '';
        const need = ['city', 'zone', 'hint', 'title', 'sport', 'place'].find(k => f[k].value.trim().length < 2);
        if (need) return e.textContent = 'Rellena todos los campos de texto.';
        await busy(f.querySelector('.btn'), async () => {
          await D.adminCreateSurprise({ city: f.city.value.trim(), zone: f.zone.value.trim(), starts_at: new Date(f.start.value).toISOString(), reveal_at: new Date(f.reveal.value).toISOString(), slots: +f.slots.value, hours: +f.hours.value, intensity: Math.max(1, Math.min(5, +f.intensity.value)), price_max: +f.price.value, hint: f.hint.value.trim(), title: f.title.value.trim(), sport: f.sport.value.trim(), place: f.place.value.trim(), note: f.note.value.trim(), venue_id: f.venue.value || null });
          toast('Plan sorpresa creado.'); closeSheet();
        });
      };
    });
  }

  boot();
})();

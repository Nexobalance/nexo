// =============================================================
//  NEXO COACH · app
//  Un box publica una clase que se ha quedado sin coach; avisamos a coaches
//  verificados de su ciudad. El primero que acepta se la queda, ficha con el
//  QR del box al llegar y el box le valora.
// =============================================================
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { user: null, me: null, screen: '' };

// trato: cómo te hablamos (femenino, masculino o neutro)
const TRATOS = [['f', 'En femenino'], ['m', 'En masculino'], ['n', 'En neutro']];
const trato = p => p?.trato || (p?.gender === 'Mujer' ? 'f' : p?.gender === 'Hombre' ? 'm' : 'n');
const G = (f, m, n, p = S.me) => { const t = trato(p); return t === 'm' ? m : t === 'n' ? n : f; };

// ---------- utilidades de pantalla ----------
const SCREENS = ['sLoad', 'sAuth', 'sReset', 'sEdit', 'sCoach', 'sSet'];
function show(id) {
  if (id === 'sAuth' && S.screen && S.screen !== 'sAuth') { $('authForm').reset(); setMode('in'); }
  SCREENS.forEach(s => $(s).hidden = s !== id);
  S.screen = id; $(id).querySelector('.scroll')?.scrollTo(0, 0);
  if (id === 'sSet' || id === 'sCoach') refreshPush();
}
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2800); }
function openSheet(id) { closeSheets(); $(id).classList.add('show'); $('shade').classList.add('show'); }
function closeSheets() { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('show')); $('shade').classList.remove('show'); }
$('shade').onclick = closeSheets;
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheets(); });
function confirmBox(title, text, yes, safe) {
  return new Promise(r => {
    $('cfT').textContent = title; $('cfP').textContent = text; $('cfYes').textContent = yes; $('cfYes').classList.toggle('danger', !safe);
    openSheet('shConfirm');
    $('cfYes').onclick = () => { closeSheets(); r(true); };
    $('cfNo').onclick = () => { closeSheets(); r(false); };
  });
}
function chips(el, items, on, multi) {
  $(el).innerHTML = items.map((t, i) => `<button type="button" class="chip${on.includes(i) ? ' on' : ''}" data-i="${i}" aria-pressed="${on.includes(i)}">${esc(t)}</button>`).join('');
  $(el).onclick = e => {
    const b = e.target.closest('.chip'); if (!b) return;
    if (!multi) $(el).querySelectorAll('.chip').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-pressed', false); });
    b.classList.toggle('on', multi ? undefined : true); b.setAttribute('aria-pressed', b.classList.contains('on'));
  };
}
const picked = el => [...$(el).querySelectorAll('.chip.on')].map(c => +c.dataset.i);
const errText = e => {
  const m = (e && (e.message || e.error_description)) || 'Algo ha fallado. Inténtalo de nuevo.';
  if (/Invalid login/i.test(m)) return 'Email o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Aún no has confirmado tu email. Revisa tu bandeja de entrada (y el spam).';
  if (/already registered/i.test(m)) return 'Ya existe una cuenta con ese email. Prueba a entrar.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/Password should/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Revisa tu internet.';
  if (/schema cache|PGRST20[25]/i.test(m)) return 'Esta función aún no está activada en el servidor. Hay que ejecutar coach.sql en Supabase.';
  return m;
};
const initial = p => esc((p?.name || '?').trim()[0]?.toUpperCase() || '?');
const VB = '<svg class="vb" viewBox="0 0 24 24" aria-label="Verificado" role="img"><path d="M12 2l2.4 1.8 3-.2 1 2.8 2.6 1.6-.8 2.9.8 2.9-2.6 1.6-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8-2.6-1.6.8-2.9-.8-2.9 2.6-1.6 1-2.8 3 .2z"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8" class="ck"/></svg>';
const sameCity = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

// ---------- arranque y sesión ----------
async function boot() {
  if (api.mode === 'demo') $('demoBanner').hidden = false;
  if (location.hash.includes('type=recovery')) { show('sReset'); return; }
  try { S.user = await api.getUser(); } catch (e) { S.user = null; }
  await afterLogin();
}
api.onAuth((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { show('sReset'); return; }
  if (ev === 'SIGNED_OUT') { S.user = null; S.me = null; show('sAuth'); }
});
async function afterLogin() {
  if (location.hash === '#registro') { try { history.replaceState(null, '', location.pathname); } catch (e) {} if (!S.user) setMode('up'); }
  if (!S.user) { show('sAuth'); return; }
  show('sLoad'); $('loadMsg').hidden = $('loadBtns').hidden = true;
  try { S.me = await api.getMyProfile(); }
  catch (e) { $('loadMsg').textContent = 'No hemos podido cargar tu perfil: ' + errText(e); $('loadMsg').hidden = $('loadBtns').hidden = false; return; }
  if (!S.me) { openEdit(); return; }
  checkAdmin();
  if (!openFromHash()) openCoach();
  setTimeout(maybePushAsk, 2500);
}

// ---------- entrar / crear cuenta ----------
function ageFrom(iso) {
  const b = new Date(iso + 'T12:00:00'), n = new Date(); if (isNaN(b)) return NaN;
  return n.getFullYear() - b.getFullYear() - (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate()) ? 1 : 0);
}
let mode = 'in';
function setMode(m) {
  mode = m; $('tabIn').classList.toggle('on', m === 'in'); $('tabUp').classList.toggle('on', m === 'up');
  $('tabIn').setAttribute('aria-selected', m === 'in'); $('tabUp').setAttribute('aria-selected', m === 'up');
  $('aTermsRow').hidden = $('aUpRow').hidden = $('aPass2Row').hidden = m === 'in'; $('aForgot').hidden = m === 'up'; $('aBtn').textContent = m === 'in' ? 'Entrar' : 'Crear cuenta';
  $('aPass').autocomplete = m === 'in' ? 'current-password' : 'new-password'; $('aPass').placeholder = m === 'in' ? 'Tu contraseña' : 'Mínimo 6 caracteres'; $('aErr').textContent = '';
}
$('tabIn').onclick = () => setMode('in'); $('tabUp').onclick = () => setMode('up');
$('authForm').onsubmit = async e => {
  e.preventDefault(); $('aErr').textContent = '';
  const email = $('aEmail').value.trim(), pass = $('aPass').value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return $('aErr').textContent = 'Escribe un email válido.';
  if (pass.length < 6) return $('aErr').textContent = 'La contraseña debe tener al menos 6 caracteres.';
  let meta = {};
  if (mode === 'up') {
    const name = $('aName').value.trim(), last = $('aLast').value.trim(), birth = $('aBirth').value;
    if (!name) return $('aErr').textContent = 'Escribe tu nombre.';
    if (!last) return $('aErr').textContent = 'Escribe tus apellidos.';
    if (!birth) return $('aErr').textContent = 'Pon tu fecha de nacimiento.';
    const age = ageFrom(birth);
    if (!(age >= 0 && age < 120)) return $('aErr').textContent = 'Revisa tu fecha de nacimiento.';
    if (age < 18) return $('aErr').textContent = 'Nexo Coach es solo para mayores de 18 años.';
    if (pass !== $('aPass2').value) return $('aErr').textContent = 'Las contraseñas no coinciden.';
    if (!$('aTerms').checked) return $('aErr').textContent = 'Tienes que aceptar las condiciones y la política de privacidad.';
    meta = { first_name: name, last_name: last, birthdate: birth };
  }
  $('aBtn').disabled = true;
  try {
    if (mode === 'up') {
      const r = await api.signUp(email, pass, meta);
      if (r.needsConfirm) { toast('Te hemos enviado un email para confirmar tu cuenta.'); setMode('in'); $('aErr').textContent = 'Revisa tu email y pulsa el enlace de confirmación. Después, entra aquí.'; return; }
    } else await api.signIn(email, pass);
    S.user = await api.getUser(); $('aPass').value = $('aPass2').value = ''; await afterLogin();
  } catch (err) { $('aErr').textContent = errText(err); }
  finally { $('aBtn').disabled = false; }
};
$('aForgot').onclick = async () => {
  const email = $('aEmail').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) { $('aErr').textContent = 'Escribe primero tu email arriba y vuelve a pulsar aquí.'; return; }
  try { await api.resetPassword(email); $('aErr').textContent = ''; toast('Si existe una cuenta, te llegará un email para cambiar la contraseña.'); }
  catch (err) { $('aErr').textContent = errText(err); }
};
$('resetForm').onsubmit = async e => {
  e.preventDefault();
  try { await api.setPassword($('rPass').value); history.replaceState(null, '', location.pathname); toast('Contraseña cambiada'); S.user = await api.getUser(); await afterLogin(); }
  catch (err) { $('rErr').textContent = errText(err); }
};

// ---------- perfil: nombre, edad, ciudad y zona ----------
function openEdit() {
  const p = S.me || {}, um = S.user?.user_metadata || {}, age = p.age || (um.birthdate ? ageFrom(um.birthdate) : '');
  $('edTitle').textContent = S.me ? 'Editar perfil' : 'Tu perfil';
  $('edLead').textContent = S.me ? 'Tu ciudad decide de qué clases te avisamos.' : 'Solo lo justo para avisarte de clases de tu ciudad.';
  $('edBack').style.visibility = S.me ? 'visible' : 'hidden';
  $('edName').value = p.name || um.first_name || ''; $('edAge').value = age || '';
  $('edAgeRow').hidden = !!(age >= 18);
  $('edCity').value = p.city || ''; $('edZone').value = p.zone || ''; acReset(!!p.city);
  chips('edTrato', TRATOS.map(t => t[1]), p.trato ? [TRATOS.findIndex(t => t[0] === p.trato)] : []);
  $('edBtn').textContent = S.me ? 'Guardar' : 'Empezar';
  $('edErr').textContent = ''; show('sEdit');
}
$('edBack').onclick = () => show('sSet');
$('edForm').onsubmit = async e => {
  e.preventDefault(); $('edErr').textContent = '';
  const name = $('edName').value.trim(), age = +$('edAge').value, city = $('edCity').value.trim(), zone = $('edZone').value.trim(), t = picked('edTrato')[0];
  if (!name) return $('edErr').textContent = 'Escribe tu nombre.';
  if (!(age >= 18 && age <= 99)) { $('edAgeRow').hidden = false; return $('edErr').textContent = 'Escribe tu edad (de 18 a 99).'; }
  if (!city || !AC.city.ok) return $('edErr').textContent = 'Elige tu ciudad de la lista.';
  if (zone && !AC.zone.ok) return $('edErr').textContent = 'Elige el barrio de la lista o déjalo vacío.';
  if (t === undefined) return $('edErr').textContent = 'Elige cómo quieres que te hablemos.';
  $('edBtn').disabled = true;
  try {
    const first = !S.me;
    S.me = await api.saveProfile({ name, age, city, zone, trato: TRATOS[t][0] });
    toast(first ? `¡${G('Bienvenida', 'Bienvenido', 'Te damos la bienvenida')} a Nexo Coach!` : 'Perfil guardado');
    if (first) { checkAdmin(); if (!openFromHash()) openCoach(); setTimeout(maybePushAsk, 2500); }
    else { renderSet(); show('sSet'); }
  } catch (err) { $('edErr').textContent = errText(err); }
  finally { $('edBtn').disabled = false; }
};

// ciudad y barrio: solo se pueden elegir de la lista (OpenStreetMap vía Photon; Open-Meteo de reserva)
const geoCache = new Map();
async function cityCenter(city) {
  const k = (city || '').trim().toLowerCase(); if (!k) return null;
  if (!geoCache.has(k)) geoCache.set(k, fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(city.trim())}`).then(r => r.json()).then(j => j.results?.[0] || null).catch(() => null));
  const g = await geoCache.get(k); return g ? [g.latitude, g.longitude] : null;
}
const AC = { city: { ok: false, c: null, n: 0, t: 0, list: [] }, zone: { ok: false, n: 0, t: 0, list: [] } };
function acReset(saved) {
  AC.city.ok = AC.zone.ok = saved; AC.city.c = null;
  if (saved && $('edCity').value) cityCenter($('edCity').value).then(c => { if (c && !AC.city.c) AC.city.c = c; });
  $('edZone').placeholder = saved ? 'Escribe: Cham…' : 'Antes, la ciudad';
  acHide('city'); acHide('zone');
}
const acEl = k => k === 'city' ? ['edCity', 'edCitySug'] : ['edZone', 'edZoneSug'];
function acHide(k) { const [i, l] = acEl(k); $(l).hidden = true; $(i).setAttribute('aria-expanded', 'false'); }
const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return 6371 * Math.hypot(x, y); };
async function acFind(k, q) {
  const A = AC[k], n = ++A.n; let list = [];
  const seen = new Set(), add = x => { const key = (x.name + '|' + x.sub).toLowerCase(); if (x.name && !seen.has(key)) { seen.add(key); list.push(x); } };
  if (k === 'city') {
    try {
      const j = await (await fetch(`https://photon.komoot.io/api/?limit=15&layer=city&bbox=-18.4,27.5,4.6,44&q=${encodeURIComponent(q)}`)).json();
      (j.features || []).forEach(f => { const p = f.properties || {}; if (p.countrycode && p.countrycode !== 'ES') return; if (p.osm_key === 'place' && !['city', 'town', 'village', 'municipality'].includes(p.osm_value)) return;
        add({ name: p.name, sub: [p.county !== p.name ? p.county : '', p.state].filter(Boolean).join(', '), c: [f.geometry.coordinates[1], f.geometry.coordinates[0]] }); });
    } catch (e) {}
    if (!list.length) try {
      const j = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=es&countryCode=ES&name=${encodeURIComponent(q)}`)).json();
      (j.results || []).forEach(r => add({ name: r.name, sub: [r.admin2 !== r.name ? r.admin2 : '', r.admin1].filter(Boolean).join(', '), c: [r.latitude, r.longitude] }));
    } catch (e) {}
  } else {
    const c = AC.city.c || await cityCenter($('edCity').value), city = $('edCity').value.trim();
    try {
      const j = await (await fetch(`https://photon.komoot.io/api/?limit=15&layer=district&layer=locality${c ? `&lat=${c[0]}&lon=${c[1]}` : ''}&q=${encodeURIComponent(q)}`)).json();
      (j.features || []).forEach(f => { const p = f.properties || {}, pc = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
        if (p.countrycode && p.countrycode !== 'ES') return;
        if (p.city ? !sameCity(p.city, city) && !sameCity(p.name, city) : c ? km(c, pc) > 12 : !sameCity(p.county || '', city)) return;
        add({ name: p.name, sub: p.city || city }); });
    } catch (e) {}
  }
  if (n !== A.n) return;
  A.list = list.slice(0, 8);
  const [inp, l] = acEl(k);
  $(l).innerHTML = A.list.length ? A.list.map((x, i) => `<button type="button" role="option" data-i="${i}"><b>${esc(x.name)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>`).join('')
    : `<p>${k === 'city' ? 'No encontramos esa ciudad. Revisa cómo se escribe.' : 'No encontramos ese barrio en tu ciudad. Prueba con otro nombre o déjalo vacío.'}</p>`;
  $(l).hidden = false; $(inp).setAttribute('aria-expanded', 'true');
}
function acPick(k, i) {
  const x = AC[k].list[i]; if (!x) return; const [inp] = acEl(k);
  $(inp).value = x.name; AC[k].ok = true; acHide(k);
  if (k === 'city') { AC.city.c = x.c || null; $('edZone').value = ''; AC.zone.ok = false; $('edZone').placeholder = 'Escribe: Cham…'; $('edErr').textContent = ''; }
}
['city', 'zone'].forEach(k => {
  const [inp, l] = acEl(k), A = AC[k];
  $(inp).addEventListener('input', () => {
    A.ok = false; clearTimeout(A.t);
    if (k === 'city') { $('edZone').value = ''; AC.zone.ok = false; AC.city.c = null; }
    if (k === 'zone' && !AC.city.ok) { $(l).innerHTML = '<p>Antes, la ciudad de la lista.</p>'; $(l).hidden = false; return; }
    const q = $(inp).value.trim(); if (q.length < 2) { acHide(k); return; }
    A.t = setTimeout(() => acFind(k, q), 300);
  });
  $(inp).addEventListener('keydown', e => {
    if (e.key === 'Escape') acHide(k);
    if (e.key === 'Enter' && !$(l).hidden && A.list.length) { e.preventDefault(); acPick(k, 0); }
  });
  $(l).addEventListener('mousedown', e => e.preventDefault());
  $(l).addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); acPick(k, +b.dataset.i); } });
});
document.addEventListener('click', e => { if (!e.target.closest('#edCity, #edZone, .sugs')) { acHide('city'); acHide('zone'); } });

// ---------- ajustes ----------
function renderSet() {
  const p = S.me || {};
  $('meAv').innerHTML = initial(p); $('meName').textContent = p.name || '';
  $('meCity').textContent = [p.zone, p.city].filter(Boolean).join(' · ');
  renderInstall(); applyTheme();
}
$('coSet').onclick = () => { clearInterval(S.coT); renderSet(); show('sSet'); };
$('setBack').onclick = () => openCoach();
$('meEdit').onclick = openEdit;
$('meOut').onclick = async () => { await pushOff(true); await api.signOut(); S.user = null; S.me = null; S.co.me = null; show('sAuth'); };
$('meDel').onclick = async () => {
  if (!await confirmBox('¿Borrar tu cuenta?', 'Se borrarán tu perfil, tu box o tu ficha de coach y tus clases. No se puede deshacer.', 'Borrar para siempre')) return;
  await pushOff(true);
  try { await api.deleteAccount(); }
  catch (e) { if (!api.stillHere || await api.stillHere()) { toast(errText(e)); return; } try { await api.signOut(); } catch (e2) {} }
  S.user = null; S.me = null; S.co.me = null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  show('sAuth'); toast('Tu cuenta se ha borrado correctamente');
};

// modo oscuro
function applyTheme() {
  const t = localStorage.getItem('nexo-theme') || 'light';
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#120f2e' : '#f4f3fb');
  document.querySelectorAll('#meTheme button').forEach(b => { b.classList.toggle('on', b.dataset.v === t); b.setAttribute('aria-pressed', b.dataset.v === t); });
}
$('meTheme').onclick = e => { const b = e.target.closest('button'); if (!b) return; localStorage.setItem('nexo-theme', b.dataset.v); applyTheme(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
applyTheme();

// ---------- app instalable y avisos al móvil ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol !== 'file:';
let installEvt = null;
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('../sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'open') { try { history.replaceState(null, '', new URL(e.data.url).hash); } catch (_) {} if (S.me) openFromHash(); } });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
addEventListener('appinstalled', () => { installEvt = null; renderInstall(); toast('¡Nexo Coach instalada! Ya la tienes en tu pantalla de inicio'); });
function renderInstall() { $('meInstall').hidden = standalone(); }
$('meInstall').onclick = async () => {
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r?.outcome === 'accepted') installEvt = null; return; }
  const steps = isIOS
    ? ['Abre Nexo Coach en <b>Safari</b> (en otros navegadores de iPhone no se puede).', 'Toca el botón <b>Compartir</b> de la barra de abajo.', 'Elige <b>«Añadir a pantalla de inicio»</b> y pulsa <b>Añadir</b>.']
    : /android/i.test(navigator.userAgent)
      ? ['Abre el menú <b>⋮</b> del navegador (arriba a la derecha).', 'Toca <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.', 'Confirma con <b>Instalar</b>.']
      : ['En Chrome o Edge, pulsa el icono de <b>instalar</b> en la barra de direcciones.', 'O abre el menú <b>⋮</b> y elige <b>«Instalar»</b>.', 'Para tenerla en el móvil, abre esta misma web desde el móvil.'];
  $('insSteps').innerHTML = steps.map(t => `<li>${t}</li>`).join(''); openSheet('shInstall');
};
$('insOk').onclick = closeSheets;

async function currentSub() { if (!pushOK()) return null; const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
async function refreshPush() {
  renderInstall();
  let on = false;
  try { const sub = Notification.permission === 'granted' && await currentSub(); if (sub && S.user) { on = true; await api.pushSave(sub).catch(() => {}); } } catch (e) {}
  S.pushOn = on;
  const can = pushOK() || (isIOS && !standalone());
  $('mePush').hidden = !can; $('mePush').textContent = on ? 'Desactivar avisos' : 'Activar avisos';
  $('pushBan').hidden = !can || on || api.mode === 'demo' || localStorage.getItem('nexo-pushban') === 'no';
}
async function pushOn(quiet) {
  if (!pushOK()) {
    if (isIOS && !standalone()) { toast('En iPhone, primero instala Nexo Coach en tu pantalla de inicio y ábrela desde ahí'); $('meInstall').click(); }
    else toast('Este navegador no permite avisos. Prueba con Chrome, Edge, Firefox o Safari.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(perm === 'denied' ? 'Los avisos están bloqueados. Actívalos en los ajustes del navegador.' : 'No se han activado los avisos'); return; }
  try {
    const key = await api.pushKey(), reg = await navigator.serviceWorker.ready;
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (sub && localStorage.getItem('nexo-pushkey') !== key) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    localStorage.setItem('nexo-pushkey', key);
    await api.pushSave(sub); if (quiet !== true) toast('¡Avisos activados! 🔔');
  } catch (e) { if (quiet !== true) toast(errText(e)); }
  refreshPush();
}
async function pushOff(quiet) {
  try { const sub = await currentSub(); if (sub) { await api.pushRemove(sub.endpoint).catch(() => {}); if (!quiet) await sub.unsubscribe(); } } catch (e) {}
  if (!quiet) { toast('Avisos desactivados en este dispositivo'); refreshPush(); }
}
$('mePush').onclick = () => S.pushOn ? pushOff() : pushOn();
$('pbOn').onclick = pushOn;
$('pbX').onclick = () => { localStorage.setItem('nexo-pushban', 'no'); $('pushBan').hidden = true; };
// al entrar, si aún no tienes avisos, te lo pedimos (como mucho una vez por semana si dices «Ahora no»)
async function maybePushAsk() {
  if (!S.user || api.mode === 'demo') return;
  if (pushOK() && Notification.permission === 'granted') { if (!(await currentSub().catch(() => null))) await pushOn(true); return; }
  if (document.querySelector('.sheet.show') || S.screen !== 'sCoach') return;
  if (Date.now() - (+localStorage.getItem('nexo-pushask') || 0) < 7 * 864e5) return;
  const ios = isIOS && !standalone();
  if (!ios && (!pushOK() || Notification.permission !== 'default')) return;
  $('psTxt').textContent = ios ? 'En iPhone los avisos llegan cuando Nexo Coach está instalada en tu pantalla de inicio. Te enseñamos cómo en un momento.'
    : 'Sin avisos, Nexo Coach no sirve: te avisamos al momento de clases urgentes cerca de ti y de cuándo un coach acepta la tuya.';
  $('psYes').textContent = ios ? 'Instalar Nexo Coach' : 'Activar avisos';
  $('shPush').classList.add('show'); $('shade').classList.add('show');
}
$('psYes').onclick = () => { localStorage.setItem('nexo-pushask', Date.now()); closeSheets(); pushOn().then(refreshPush); };
$('psNo').onclick = () => { localStorage.setItem('nexo-pushask', Date.now()); closeSheets(); toast('Puedes activarlos cuando quieras en Ajustes'); };

// ---------- enlaces: QR de llegada, avisos y panel ----------
function openFromHash() {
  if (!S.user || !S.me) return false;
  const cq = location.hash.match(/cqr=([0-9a-z-]+)\.([0-9a-z]+)/i); if (cq) { coCheckIn(cq[1], cq[2]); return true; }
  if (/^#admin\b/.test(location.hash)) { try { history.replaceState(null, '', location.pathname); } catch (e) {} openCoach(); checkAdmin().then(() => { if (S.isAdmin) openAdmin(); }); return true; }
  if (/^#coach\b/.test(location.hash)) { try { history.replaceState(null, '', location.pathname); } catch (e) {} openCoach(); return true; }
  return false;
}
addEventListener('hashchange', () => { if (S.user && S.me) openFromHash(); });

// ---------- Coach suplente ----------
const CO_DISC = ['CrossFit', 'Hyrox', 'Halterofilia', 'Funcional', 'Open box', 'Gimnasia', 'Ciclo indoor', 'Pilates', 'Yoga', 'Boxeo'];
const CO_LVL = ['Iniciación', 'Mixto', 'Avanzado'];
const CO_TAGS = ['Puntual', 'Buena técnica', 'Motiva al grupo', 'Siguió el WOD', 'Cuida al grupo', 'Repetiría'];
const CO_BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>';
const coHour = iso => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const coWhen = iso => { const d = new Date(iso), t = new Date(), m = new Date(Date.now() + 864e5);
  return (d.toDateString() === t.toDateString() ? 'Hoy' : d.toDateString() === m.toDateString() ? 'Mañana' : d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')) + ' · ' + coHour(iso); };
const coSoon = iso => { const m = Math.round((new Date(iso) - Date.now()) / 6e4); return m <= 0 ? '' : m < 60 ? `En ${m} min` : m < 1440 ? `En ${Math.round(m / 60)} h` : ''; };
const eur = n => (+n || 0).toLocaleString('es-ES', { minimumFractionDigits: (+n || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const coAv = p => { const u = p && api.photoUrl(p.photo_path); return `<span class="coav">${u ? `<img alt="" src="${esc(u)}">` : initial(p)}</span>`; };
const coStars = n => `<span class="costr" role="img" aria-label="${n} de 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
S.co = { mode: localStorage.getItem('nexo-co-mode') || '', me: null, hide: (() => { try { return JSON.parse(localStorage.getItem('nexo-co-hide')) || []; } catch (e) { return []; } })() };

async function openCoach(mode) {
  if (mode) S.co.mode = mode;
  show('sCoach'); $('coBody').innerHTML = '<div class="spin"></div>';
  try { S.co.me = await api.coachMe(); } catch (e) { $('coBody').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; return; }
  if (!S.co.mode) S.co.mode = S.co.me?.coach && !S.co.me?.box ? 'coach' : 'box';
  paintCoSeg(); renderCoach();
}
function paintCoSeg() { document.querySelectorAll('#coSeg button').forEach(b => { const on = b.dataset.m === S.co.mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); }
$('coSeg').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.m === S.co.mode) return; S.co.mode = b.dataset.m; localStorage.setItem('nexo-co-mode', S.co.mode); paintCoSeg(); renderCoach(); };
function renderCoach() {
  clearInterval(S.coT);
  S.coT = setInterval(() => { if (S.screen !== 'sCoach') { clearInterval(S.coT); return; } if (!document.querySelector('.sheet.show') && document.visibilityState === 'visible') S.co.mode === 'box' ? loadCoBox() : loadCoCoach(); }, 10000);
  $('coBody').scrollTop = 0;
  return S.co.mode === 'box' ? renderCoBox() : renderCoCoach();
}
// cabecera de alta, espera y rechazo
function coIntro(kind) {
  return kind === 'box'
    ? `<div class="cointro">${CO_BOLT}<h3>¿Se te ha caído un coach?</h3><p>Publica la clase y avisamos al momento a coaches verificados de tu ciudad. El primero que acepta se la queda, ficha con tu QR al llegar y tú le valoras.</p></div>`
    : `<div class="cointro">${CO_BOLT}<h3>Cubre clases cerca de ti</h3><p>Recibe avisos de boxes de tu ciudad que necesitan coach hoy. Aceptas, fichas con su QR al llegar y cobras la clase.</p></div>`;
}
function coWait(kind, x) {
  const rej = x.status === 'rejected';
  return `<div class="cowait${rej ? ' no' : ''}"><b>${rej ? 'No hemos podido verificarlo' : kind === 'box' ? 'Estamos verificando tu box' : 'Estamos verificando tu titulación'}</b>
    <p>${rej ? 'Revisa los datos y vuelve a enviarlos.' : 'Lo revisamos a mano para que solo haya boxes y coaches de verdad. Te avisaremos al terminar.'}</p></div>`;
}

// ---- modo box ----
function boxForm(b) {
  return `<form class="coform" id="coBoxF"><label class="field"><span>Nombre del box o centro</span><input class="in" id="coBoxN" maxlength="60" required value="${esc(b?.name || '')}" placeholder="Ej.: Box Norte"></label>
    <label class="field"><span>Dirección <em class="opt">(la ve el coach que acepte)</em></span><input class="in" id="coBoxA" maxlength="120" value="${esc(b?.address || '')}" placeholder="Calle y número"></label>
    <p class="cosub">Ciudad: <b>${esc(S.me?.city || '')}</b>${S.me?.zone ? ' · ' + esc(S.me.zone) : ''}. Se cambia en Ajustes → Editar.</p>
    <p class="qinfo no" id="coBoxE" hidden></p><button class="btn" type="submit">${b ? 'Guardar' : 'Enviar para verificar'}</button></form>`;
}
function bindBoxForm() {
  $('coBoxF').onsubmit = async e => {
    e.preventDefault(); const n = $('coBoxN').value.trim(), btn = $('coBoxF').querySelector('button[type=submit]');
    if (n.length < 2) { $('coBoxE').textContent = 'Escribe el nombre del box.'; $('coBoxE').hidden = false; return; }
    btn.disabled = true;
    try { await api.boxSave(n, $('coBoxA').value.trim()); S.co.me = await api.coachMe(); toast(S.co.me.box?.status === 'ok' ? 'Box guardado' : '¡Recibido! Lo revisamos y te avisamos'); renderCoBox(); }
    catch (err) { $('coBoxE').textContent = errText(err); $('coBoxE').hidden = false; btn.disabled = false; }
  };
}
function renderCoBox() {
  const b = S.co.me?.box, el = $('coBody');
  if (!b) { el.innerHTML = coIntro('box') + boxForm(null); bindBoxForm(); return; }
  if (b.status !== 'ok') { el.innerHTML = coWait('box', b) + boxForm(b); bindBoxForm(); return; }
  el.innerHTML = `<div class="cohead">${coAv({ name: b.name })}<div><small>Tu box</small><b>${esc(b.name)}</b><span>${esc([b.zone, b.city].filter(Boolean).join(' · '))}</span></div><button type="button" class="cotx" id="coBoxEd">Editar</button></div>
    <button type="button" class="cobig" id="coNew">${CO_BOLT}<span><b>Cubrir una clase</b><small>Avisamos ya a coaches verificados de ${esc(b.city)}</small></span></button>
    <h5 class="seth">Tus clases</h5><div id="coList"><div class="spin"></div></div>`;
  $('coNew').onclick = openCoNew;
  $('coBoxEd').onclick = () => { el.innerHTML = boxForm(b); bindBoxForm(); };
  loadCoBox();
}
async function loadCoBox() {
  if (!$('coList')) return;
  try { S.co.list = await api.coverBoxList(); } catch (e) { $('coList').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; return; }
  $('coList').innerHTML = S.co.list.length ? S.co.list.map(coBoxCard).join('') : '<p class="coempty">Aún no has pedido ninguna clase. Cuando un coach te falle, publícala aquí y te avisamos en cuanto alguien la acepte.</p>';
}
function coachMini(c, bench) {
  const fiable = c.done + c.drops ? `${c.done}/${c.done + c.drops} sin fallar` : 'Nuevo en Nexo Coach';
  return `<div class="comini">${coAv(c)}<div><b>${esc(c.name)} ${c.verified ? VB : ''}</b><small>${c.rating ? '★ ' + String(c.rating).replace('.', ',') + ' · ' : ''}${fiable}${bench ? ' · en tu banquillo' : ''}</small>${c.certs ? `<small class="cocert">${esc(c.certs)}</small>` : ''}</div></div>`;
}
function coBoxCard(r) {
  const late = Date.now() > new Date(r.starts_at).getTime() + 15 * 60e3;
  const st = { open: ['Buscando coach', 'w'], filled: [r.checkin_at ? 'Ha llegado' : 'Cubierta', 'ok'], done: ['Hecha', 'd'], cancelled: ['Cancelada', 'x'] }[r.status] || ['', ''];
  let body = '', act = '';
  if (r.status === 'open') {
    body = `<p class="cosub">${r.notified ? `Hemos avisado a ${r.notified} coach${r.notified === 1 ? '' : 'es'}. Te avisamos en cuanto alguien acepte.` : 'Ahora mismo no hay coaches verificados que encajen. Si se libera alguno, le llegará el aviso.'}</p>`;
    act = '<button type="button" class="btn ghost" data-a="cancel">Cancelar</button>';
  }
  if (r.coach && r.status !== 'open') body += coachMini(r.coach, r.bench);
  if (r.status === 'filled' && !r.checkin_at) act = '<button type="button" class="btn" data-a="qr">Mostrar QR</button>' + (late ? '<button type="button" class="btn ghost" data-a="noshow">No ha venido</button>' : '<button type="button" class="btn ghost" data-a="cancel">Cancelar clase</button>');
  if (r.status === 'filled' && r.checkin_at) { body += `<p class="qinfo ok">✅ Fichó a las ${coHour(r.checkin_at)}</p>`; act = '<button type="button" class="btn" data-a="rate">Valorar y cerrar</button>'; }
  if (r.status === 'done') body += `<p class="cosub">${coStars(r.rating || 0)} ${esc((r.tags || []).join(' · '))}</p>`;
  return `<article class="cocard st-${r.status}" data-id="${esc(r.id)}"><header><span class="copill ${st[1]}">${st[0]}</span><b class="coeur">${eur(r.pay_eur)}</b></header>
    <h4>${esc(r.discipline)} · ${coWhen(r.starts_at)}</h4><p class="cosub">${r.minutes} min · ${r.group_size} persona${r.group_size === 1 ? '' : 's'} · nivel ${esc(String(r.level).toLowerCase())}${r.need_l1 ? ' · pide Level 1' : ''}</p>
    ${body}${act ? `<div class="coact">${act}</div>` : ''}</article>`;
}
$('coBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const card = b.closest('.cocard'), id = card?.dataset.id, a = b.dataset.a;
  if (S.co.mode === 'box') {
    const r = (S.co.list || []).find(x => x.id === id); if (!r) return;
    if (a === 'qr') return coShowQR(r);
    if (a === 'rate') return coRate(r);
    if (a === 'cancel') {
      if (!await confirmBox('¿Cancelar la clase?', r.coach_id ? `Avisaremos a ${r.coach?.name || 'el coach'} de que ya no hace falta.` : 'Dejaremos de buscar coach para esta clase.', 'Cancelar clase')) return;
      try { await api.coverCancel(id); toast('Clase cancelada'); } catch (err) { toast(errText(err)); } return loadCoBox();
    }
    if (a === 'noshow') {
      if (!await confirmBox('¿No ha venido?', `${r.coach?.name || 'El coach'} contará con un fallo y saldrá de tu banquillo. La clase quedará cancelada.`, 'Marcar «no vino»')) return;
      try { await api.coverNoShow(id); toast('Marcado como «no vino»'); } catch (err) { toast(errText(err)); } return loadCoBox();
    }
  } else {
    if (a === 'accept') {
      b.disabled = true;
      try { await api.coverAccept(id); toast('✅ ¡Clase tuya! El box ya lo sabe'); }
      catch (err) { toast(/YA_CUBIERTA/.test(err.message || '') ? 'Otra persona la ha aceptado antes 😕' : errText(err)); }
      return loadCoCoach();
    }
    if (a === 'hide') { S.co.hide = [...S.co.hide.slice(-50), id]; localStorage.setItem('nexo-co-hide', JSON.stringify(S.co.hide)); card.remove(); if (!$('coOff').children.length) loadCoCoach(); return; }
    if (a === 'scan') return startScan();
    if (a === 'drop') {
      const r = (S.co.mine || []).find(x => x.id === id); if (!r) return;
      const pen = new Date(r.starts_at) - Date.now() < 864e5;
      if (!await confirmBox('¿No puedes ir?', pen ? 'Falta menos de un día: contará como un fallo en tu ficha. La clase volverá a buscar coach.' : 'La clase volverá a buscar coach. Como falta más de un día, no cuenta como fallo.', 'Dejar la clase')) return;
      try { await api.coverWithdraw(id); toast('Has dejado la clase'); } catch (err) { toast(errText(err)); } return loadCoCoach();
    }
  }
});

// publicar una clase
function openCoNew() {
  const t = new Date(Date.now() + 90 * 60e3); t.setMinutes(t.getMinutes() < 30 ? 30 : 60, 0, 0);
  const p2 = n => String(n).padStart(2, '0'), d = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`, h = `${p2(t.getHours())}:${p2(t.getMinutes())}`;
  $('coSheet').innerHTML = `<h4>Cubrir una clase</h4><p>Avisamos al momento a coaches verificados de ${esc(S.co.me.box.city)}.</p>
    <form id="coNewF"><span class="l">Disciplina</span><div class="chips" id="coD"></div>
    <div class="two"><label class="field"><span>Día</span><input class="in" type="date" id="coDay" value="${d}" required></label><label class="field"><span>Hora</span><input class="in" type="time" id="coHour" value="${h}" required></label></div>
    <div class="two"><label class="field"><span>Duración</span><select class="in" id="coMin"><option value="45">45 min</option><option value="60" selected>60 min</option><option value="90">90 min</option><option value="120">2 horas</option></select></label>
    <label class="field"><span>Personas apuntadas</span><input class="in" type="number" id="coSize" min="1" max="60" value="12" required></label></div>
    <span class="l">Nivel del grupo</span><div class="chips" id="coL"></div>
    <label class="sw">Pedir CrossFit Level 1 o superior<input type="checkbox" id="coL1"></label>
    <label class="field"><span>Pago al coach (€)</span><input class="in" type="number" id="coPay" min="5" max="300" step="0.5" value="25" required></label>
    <label class="field"><span>Notas <em class="opt">(opcional)</em></span><textarea class="in" id="coNotes" rows="2" maxlength="300" placeholder="Ej.: el WOD está en la pizarra"></textarea></label>
    <p class="qinfo no" id="coNewE" hidden></p><button class="btn" type="submit">${CO_BOLT} Avisar a coaches ahora</button><button class="btn ghost" type="button" id="coNewX">Cancelar</button></form>`;
  chips('coD', CO_DISC, [0]); chips('coL', CO_LVL, [1]);
  openSheet('shCo'); $('shCo').scrollTop = 0;
  $('coNewX').onclick = closeSheets;
  $('coNewF').onsubmit = async e => {
    e.preventDefault(); const err = m => { $('coNewE').textContent = m; $('coNewE').hidden = false; };
    const at = new Date(`${$('coDay').value}T${$('coHour').value}`), pay = +$('coPay').value, size = +$('coSize').value;
    if (isNaN(at)) return err('Elige el día y la hora.');
    if (at < Date.now() + 10 * 60e3) return err('La clase tiene que empezar dentro de 10 minutos como pronto.');
    if (!(pay >= 5 && pay <= 300)) return err('El pago tiene que estar entre 5 y 300 €.');
    if (!(size >= 1 && size <= 60)) return err('Escribe cuántas personas hay apuntadas (1 a 60).');
    const btn = $('coNewF').querySelector('button[type=submit]'); btn.disabled = true;
    try {
      await api.coverCreate({ discipline: CO_DISC[picked('coD')[0] ?? 0], starts_at: at.toISOString(), minutes: +$('coMin').value, group_size: size, level: CO_LVL[picked('coL')[0] ?? 1], need_l1: $('coL1').checked, pay_eur: pay, notes: $('coNotes').value.trim() });
      closeSheets(); toast('⚡ ¡Publicada! Avisando a coaches…'); loadCoBox();
    } catch (x) { err(errText(x)); btn.disabled = false; }
  };
}
// QR de llegada (lo enseña el box)
let qrLib = null;
const loadQR = () => window.qrcode ? Promise.resolve() : (qrLib = qrLib || new Promise((res, rej) => { const s = document.createElement('script'); s.src = '../vendor/qrcode/qrcode.js'; s.onload = res; s.onerror = () => { qrLib = null; rej(new Error('No se ha podido cargar el QR')); }; document.head.appendChild(s); }));
async function coShowQR(r) {
  $('coSheet').innerHTML = `<h4>QR de llegada</h4><p>Enséñaselo a ${esc(r.coach?.name || 'el coach')} cuando llegue. Lo escanea con su móvil y queda fichado.</p><div class="qrbox" id="coQR"><div class="spin"></div></div><p class="qrcount" id="coQRst" aria-live="polite">Esperando a que fiche…</p><button type="button" class="btn ghost" id="coQRx">Cerrar</button>`;
  openSheet('shCo');
  $('coQRx').onclick = () => { closeSheets(); clearInterval(S.coQT); loadCoBox(); };
  try {
    const [code] = await Promise.all([api.coverCode(r.id), loadQR()]);
    const qr = qrcode(0, 'M'); qr.addData(location.origin + location.pathname + '#cqr=' + r.id + '.' + code); qr.make();
    $('coQR').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  } catch (e) { $('coQR').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; $('coQRst').textContent = ''; return; }
  clearInterval(S.coQT);
  S.coQT = setInterval(async () => {
    if (!$('shCo').classList.contains('show') || !$('coQR')) { clearInterval(S.coQT); return; }
    try { const l = await api.coverBoxList(), x = l.find(y => y.id === r.id); S.co.list = l;
      if (x?.checkin_at) { clearInterval(S.coQT); $('coQR').innerHTML = `<div class="qrdone"><span>✅</span><b>¡${esc(x.coach?.name || 'El coach')} ya ha llegado!</b><small>Fichó a las ${coHour(x.checkin_at)}. Al terminar, valórale.</small></div>`; $('coQRst').textContent = ''; } } catch (e) {}
  }, 3000);
}
// valorar y cerrar
function coRate(r) {
  let n = 5;
  $('coSheet').innerHTML = `<h4>¿Qué tal ha ido?</h4><p>Valora a ${esc(r.coach?.name || 'tu coach')}. Su nota la ven otros boxes.</p>
    <div class="costars" id="coSt" role="radiogroup" aria-label="Valoración">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" data-n="${i}" aria-label="${i} de 5">★</button>`).join('')}</div>
    <span class="l">Lo mejor</span><div class="chips" id="coTg"></div>
    <label class="sw">Añadir a mi banquillo · recibirá tus avisos la primera<input type="checkbox" id="coBn" checked></label>
    <p class="copay">Págale <b>${eur(r.pay_eur)}</b> como lo hagáis siempre. Pronto se podrá pagar desde Nexo Coach.</p>
    <button type="button" class="btn" id="coRok">Cerrar la clase</button><button type="button" class="btn ghost" id="coRx">Ahora no</button>`;
  chips('coTg', CO_TAGS, [], true);
  const paint = () => $('coSt').querySelectorAll('button').forEach(b => { const on = +b.dataset.n <= n; b.classList.toggle('on', on); b.setAttribute('aria-checked', +b.dataset.n === n); });
  $('coSt').onclick = e => { const b = e.target.closest('button'); if (b) { n = +b.dataset.n; paint(); } }; paint();
  openSheet('shCo');
  $('coRx').onclick = closeSheets;
  $('coRok').onclick = async () => {
    $('coRok').disabled = true;
    try { await api.coverFinish(r.id, n, picked('coTg').map(i => CO_TAGS[i]), $('coBn').checked); closeSheets(); toast('⭐ ¡Gracias! Clase cerrada'); loadCoBox(); }
    catch (e) { toast(errText(e)); $('coRok').disabled = false; }
  };
}

// ---- modo coach ----
function coachForm(c) {
  return `<form class="coform" id="coCoF"><span class="l">¿Qué clases puedes dar?</span><div class="chips" id="coCoD"></div>
    <label class="field"><span>Tu titulación</span><textarea class="in" id="coCoC" rows="3" maxlength="300" required placeholder="Ej.: CrossFit Level 2 · Grado en CAFYD · 4 años dando clases">${esc(c?.certs || '')}</textarea></label>
    <label class="sw">Tengo CrossFit Level 1 o superior<input type="checkbox" id="coCoL"${c?.has_l1 ? ' checked' : ''}></label>
    <p class="cosub">Te avisaremos de clases en <b>${esc(S.me?.city || '')}</b>. La revisamos a mano antes de activarte${c?.status === 'ok' ? ' (si cambias la titulación, se vuelve a revisar)' : ''}.</p>
    <p class="qinfo no" id="coCoE" hidden></p><button class="btn" type="submit">${c ? 'Guardar' : 'Enviar para verificar'}</button></form>`;
}
function bindCoachForm(c) {
  chips('coCoD', CO_DISC, c ? c.disciplines.map(d => CO_DISC.indexOf(d)).filter(i => i >= 0) : [0], true);
  $('coCoF').onsubmit = async e => {
    e.preventDefault(); const d = picked('coCoD').map(i => CO_DISC[i]), t = $('coCoC').value.trim(), er = m => { $('coCoE').textContent = m; $('coCoE').hidden = false; };
    if (!d.length) return er('Elige al menos una clase.');
    if (t.length < 2) return er('Cuéntanos tu titulación.');
    const btn = $('coCoF').querySelector('button[type=submit]'); btn.disabled = true;
    try { await api.coachSave(d, t, $('coCoL').checked); S.co.me = await api.coachMe(); toast(S.co.me.coach?.status === 'ok' ? 'Guardado' : '¡Recibido! La revisamos y te avisamos'); renderCoCoach(); }
    catch (x) { er(errText(x)); btn.disabled = false; }
  };
}
function renderCoCoach() {
  const c = S.co.me?.coach, el = $('coBody');
  if (!c) { el.innerHTML = coIntro('coach') + coachForm(null); bindCoachForm(null); return; }
  if (c.status !== 'ok') { el.innerHTML = coWait('coach', c) + coachForm(c); bindCoachForm(c); return; }
  const k = S.co.me.card || { done: 0, drops: 0, benches: 0 }, tot = (+k.done || 0) + (+k.drops || 0);
  el.innerHTML = `<button type="button" class="today${c.available ? ' on' : ''}" id="coAv" aria-pressed="${c.available}"><span class="tdot"></span><span><b>${c.available ? 'Disponible' : 'No disponible'}</b><small>${c.available ? 'Te avisamos de clases urgentes en ' + esc(S.me?.city || 'tu ciudad') : 'No te llegarán avisos de clases'}</small></span><span class="tsw"></span></button>
    <div class="costat"><div class="comon"><small>Este mes</small><b>${eur(S.co.me.month)}</b><small>${S.co.me.month_n} clase${S.co.me.month_n === 1 ? '' : 's'} cubierta${S.co.me.month_n === 1 ? '' : 's'}</small></div>
      <div><b>${tot ? `${k.done}/${tot}` : '–'}</b><small>clases sin fallar</small></div><div><b>${k.rating ? String(k.rating).replace('.', ',') : '–'}</b><small>valoración</small></div><div><b>${k.benches}</b><small>banquillo${k.benches === 1 ? '' : 's'}</small></div></div>
    <h5 class="seth">Clases urgentes</h5><div id="coOff"><div class="spin"></div></div>
    <h5 class="seth">Mis clases</h5><div id="coMine"><div class="spin"></div></div>
    <button type="button" class="link" id="coCoEd">Cambiar mis clases o mi titulación</button>`;
  $('coAv').onclick = async () => { const on = !c.available; try { await api.coachAvailable(on); c.available = on; renderCoCoach(); toast(on ? 'Recibirás avisos de clases' : 'No te avisaremos de clases'); } catch (e) { toast(errText(e)); } };
  $('coCoEd').onclick = () => { el.innerHTML = coachForm(c); bindCoachForm(c); };
  loadCoCoach();
}
async function loadCoCoach() {
  if (!$('coOff')) return;
  let off = [], mine = [];
  try { [off, mine] = await Promise.all([S.co.me.coach.available ? api.coverOffers() : [], api.coverMine()]); } catch (e) { $('coOff').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; $('coMine').innerHTML = ''; return; }
  S.co.mine = mine; off = off.filter(r => !S.co.hide.includes(r.id));
  $('coOff').innerHTML = !S.co.me.coach.available ? '<p class="coempty">Activa «Disponible» para ver las clases que necesitan coach.</p>'
    : off.length ? off.map(r => `<article class="cocard cooffer" data-id="${esc(r.id)}"><header><span class="copill hot">${CO_BOLT} ${coSoon(r.starts_at) || 'Urgente'}</span>${r.bench ? '<span class="copill bn">Estás en su banquillo</span>' : ''}</header>
        <h4>${esc(r.discipline)} · ${coWhen(r.starts_at)}</h4><p class="cosub">${esc(r.box_name)}${r.box_zone ? ' · ' + esc(r.box_zone) : ''}</p>
        <div class="cotags"><span>${r.minutes} min</span><span>${r.group_size} personas</span><span>Nivel ${esc(String(r.level).toLowerCase())}</span>${r.need_l1 ? '<span>Level 1</span>' : ''}</div>
        ${r.notes ? `<p class="conote">${esc(r.notes)}</p>` : ''}
        <div class="coact cobuy"><b class="coeur">${eur(r.pay_eur)}</b><button type="button" class="btn ghost" data-a="hide">No puedo</button><button type="button" class="btn" data-a="accept">Aceptar</button></div></article>`).join('')
    : '<p class="coempty">Ahora no hay clases urgentes para ti. Te avisaremos al móvil en cuanto un box necesite coach.</p>';
  $('coMine').innerHTML = mine.length ? mine.map(coMineCard).join('') : '<p class="coempty">Aquí verás las clases que aceptes.</p>';
}
function coMineCard(r) {
  const t = new Date(r.starts_at).getTime(), open = Date.now() >= t - 2 * 36e5 && Date.now() <= t + r.minutes * 6e4;
  const st = { filled: [r.checkin_at ? G('Fichada', 'Fichado', 'Fichade') : 'Aceptada', 'ok'], done: ['Hecha', 'd'], cancelled: ['Cancelada', 'x'], open: ['Cancelada', 'x'] }[r.status] || ['', ''];
  let body = `<p class="cosub">${esc(r.box_name)}${r.box_address ? ' · ' + esc(r.box_address) : ''}${r.box_zone ? ' · ' + esc(r.box_zone) : ''}</p>`, act = '';
  if (r.status === 'filled' && !r.checkin_at) {
    act = (open ? '<button type="button" class="btn" data-a="scan">📷 Escanear QR</button>' : '') + (Date.now() < t ? '<button type="button" class="btn ghost" data-a="drop">No puedo ir</button>' : '');
    if (!open && Date.now() < t) body += '<p class="cosub">Al llegar, escanea el QR que te enseñe el box (se abre 2 horas antes).</p>';
  }
  if (r.status === 'filled' && r.checkin_at) body += `<p class="qinfo ok">✅ ${G('Fichada', 'Fichado', 'Fichade')} a las ${coHour(r.checkin_at)}. El box te valorará al terminar.</p>`;
  if (r.status === 'done') body += `<p class="cosub">${coStars(r.rating || 0)} ${esc((r.tags || []).join(' · '))}</p>`;
  return `<article class="cocard st-${r.status}" data-id="${esc(r.id)}"><header><span class="copill ${st[1]}">${st[0]}</span><b class="coeur">${eur(r.pay_eur)}</b></header>
    <h4>${esc(r.discipline)} · ${coWhen(r.starts_at)}</h4>${body}${act ? `<div class="coact">${act}</div>` : ''}</article>`;
}
async function coCheckIn(id, code) {
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  try { const box = await api.coverCheckIn(id, code); toast(`✅ ${G('Fichada', 'Fichado', 'Fichade')} en ${box || 'el box'}. ¡Buena clase!`); }
  catch (e) { toast(errText(e)); }
  openCoach('coach');
}
// escáner dentro de la app (si el móvil lo permite); si no, se explica cómo usar la cámara
async function startScan() {
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) { openSheet('shScanHelp'); return; }
  let det; try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { openSheet('shScanHelp'); return; }
  try { S.scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
  catch (e) { openSheet('shScanHelp'); return; }
  const v = $('scanV'); v.srcObject = S.scanStream; await v.play().catch(() => {}); $('scan').hidden = false;
  const loop = async () => {
    if ($('scan').hidden) return;
    try { const r = await det.detect(v), c = (r[0]?.rawValue || '').match(/cqr=([0-9a-z-]+)\.([0-9a-z]+)/i);
      if (c) { stopScan(); coCheckIn(c[1], c[2]); return; } } catch (e) {}
    setTimeout(loop, 250);
  };
  loop();
}
function stopScan() { $('scan').hidden = true; S.scanStream?.getTracks().forEach(t => t.stop()); S.scanStream = null; }
$('scanX').onclick = stopScan;
$('scanHelpOk').onclick = closeSheets;

// ---------- administración: boxes y coaches por verificar ----------
async function checkAdmin() {
  let a = false; try { a = await api.isAdmin(); } catch (e) {}
  S.isAdmin = a; $('meAdminBox').hidden = !a;
  if (a) loadAdmTodo(); else paintAdmTodo(0);
}
async function loadAdmTodo() {
  if (!S.isAdmin) return;
  let d = null; try { d = await api.adminCoachPending(); } catch (e) {}
  paintAdmTodo(d ? (d.boxes || []).length + (d.coaches || []).length : 0);
}
function paintAdmTodo(n) { $('meAdmin').textContent = n ? `Panel de verificación (${n})` : 'Panel de verificación'; $('setDot').hidden = !n; }
async function openAdmin() {
  $('admCo').innerHTML = '<div class="spin"></div>'; openSheet('shAdmin');
  let d = { boxes: [], coaches: [] }; try { d = await api.adminCoachPending(); } catch (e) {}
  const rows = [...(d.boxes || []).map(b => `<div class="adm" data-k="box" data-id="${esc(b.id)}"><p><b>🏋️ ${esc(b.name)}</b> · ${esc(b.city)}${b.zone ? ' · ' + esc(b.zone) : ''}<br><small>${esc(b.address || 'Sin dirección')} · lo da de alta ${esc(b.owner_name)}</small></p><div class="two"><button class="btn ghost" data-ok="0">Rechazar</button><button class="btn" data-ok="1">Aprobar</button></div></div>`),
    ...(d.coaches || []).map(c => `<div class="adm" data-k="coach" data-id="${esc(c.id)}"><p><b>🧑‍🏫 ${esc(c.name)}</b> · ${esc(c.city)}<br><small>${esc((c.disciplines || []).join(', '))}${c.has_l1 ? ' · dice tener Level 1' : ''}</small><br><small>«${esc(c.certs)}»</small></p><div class="two"><button class="btn ghost" data-ok="0">Rechazar</button><button class="btn" data-ok="1">Aprobar</button></div></div>`)];
  $('admCo').innerHTML = rows.length ? rows.join('') : '<p>No hay boxes ni coaches por verificar. 🎉</p>';
  paintAdmTodo(rows.length);
}
$('admCo').onclick = async e => {
  const b = e.target.closest('[data-ok]'); if (!b) return; const row = b.closest('.adm'); row.querySelectorAll('button').forEach(x => x.disabled = true);
  try { await api.adminCoachReview(row.dataset.k, row.dataset.id, b.dataset.ok === '1'); toast(b.dataset.ok === '1' ? 'Aprobado ✅' : 'Rechazado'); openAdmin(); if (S.screen === 'sCoach') { S.co.me = await api.coachMe().catch(() => S.co.me); renderCoach(); } }
  catch (err) { toast(errText(err)); row.querySelectorAll('button').forEach(x => x.disabled = false); }
};
$('meAdmin').onclick = openAdmin;
$('admX').onclick = closeSheets;

boot();
}

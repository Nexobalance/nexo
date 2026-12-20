// =============================================================
//  NEXO · lógica de la app
// =============================================================
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const GROUPS = [
  ['Raqueta y precisión', ['Pádel', 'Tenis', 'Bádminton', 'Pickleball', 'Golf']],
  ['Correr y rodar', ['Running', 'Ciclismo', 'Triatlón', 'Patinaje']],
  ['Gimnasio y fuerza', ['Gimnasio', 'Crossfit', 'Calistenia']],
  ['Cuerpo y mente', ['Yoga', 'Pilates', 'Baile']],
  ['Montaña y nieve', ['Senderismo', 'Escalada', 'Esquí', 'Snowboard']],
  ['Agua', ['Natación', 'Surf', 'Kayak', 'Vela']],
  ['En equipo', ['Fútbol', 'Baloncesto', 'Voleibol', 'Rugby', 'Balonmano']],
  ['Contacto', ['Boxeo', 'Artes marciales']]];
const SPORTS = GROUPS.flatMap(g => g[1]);
// más deportes: solo se pueden elegir de esta lista (no texto libre)
const EXTRA = ['Atletismo', 'Trail running', 'Marcha nórdica', 'Caminar', 'Duatlón', 'Orientación', 'Ciclismo de montaña', 'Spinning', 'BMX', 'Skate', 'Patinaje sobre hielo',
  'Squash', 'Tenis de mesa', 'Frontón', 'Hockey', 'Hockey sobre hielo', 'Fútbol sala', 'Fútbol playa', 'Vóley playa', 'Waterpolo', 'Béisbol', 'Softball', 'Críquet', 'Fútbol americano', 'Ultimate frisbee', 'Disc golf',
  'Remo', 'Piragüismo', 'Paddle surf', 'Kitesurf', 'Windsurf', 'Wakeboard', 'Buceo', 'Apnea', 'Natación en aguas abiertas',
  'Alpinismo', 'Esquí de fondo', 'Esquí de travesía', 'Barranquismo', 'Espeleología', 'Parapente', 'Equitación', 'Tiro con arco', 'Esgrima',
  'Judo', 'Kárate', 'Taekwondo', 'Kickboxing', 'Muay thai', 'Jiu-jitsu', 'Lucha', 'MMA', 'Halterofilia', 'Powerlifting', 'Hyrox',
  'Zumba', 'Aeróbic', 'Gimnasia rítmica', 'Gimnasia artística', 'Ballet', 'Hip hop', 'Pole dance', 'Tai chi', 'Petanca', 'Bolos', 'Billar'];
// cada familia de deportes tiene su color (fondo suave + color de acento)
// [fondo, acento, acento 2 (degradado), tono oscuro]
const TONES = [['#fbf0c4', '#ffd23f', '#ffa94d', '#c98a00'], ['#fde3d9', '#ff8f6b', '#ff6fa0', '#d9502c'], ['#ebe4fb', '#a68af0', '#7aa2f7', '#6a4fd0'], ['#dcf1e5', '#52c493', '#3fb6c9', '#1f8f63'],
  ['#e5efd7', '#86b85e', '#c3d84a', '#4f8a2c'], ['#d9ebf8', '#5aaee8', '#4fd1d9', '#2479bd'], ['#fde8cf', '#ffa94d', '#ffd23f', '#d26a0c'], ['#f9dde1', '#ef7287', '#ff9a6b', '#c43a55']];
const TONE0 = ['#f6efd9', '#ffd23f', '#ffa94d', '#b8862a'];
const toneOf = k => { const i = GROUPS.findIndex(g => g[1].includes(k)); return i < 0 ? TONE0 : TONES[i]; };
const sportTag = ([k, v]) => { const t = toneOf(k); return `<span class="tag sp-t" style="--t1:${t[1]};--t2:${t[2]}">${esc(k)} · ${esc(v)}</span>`; };
// deporte principal: el que elige cada persona (si no, el primero de su lista)
// cómo hablar a cada persona: f = femenino, m = masculino, n = neutro (lo elige quien no es mujer ni hombre)
const trato = p => p?.trato || (p?.gender === 'Mujer' ? 'f' : p?.gender === 'Hombre' ? 'm' : 'n');
const G = (f, m, n, p = S.me) => { const t = trato(p); return t === 'm' ? m : t === 'n' ? n : f; };
const TRATOS = [['f', 'En femenino'], ['m', 'En masculino'], ['n', 'En neutro']];
function applyG() { document.querySelectorAll('[data-g]').forEach(el => { el.textContent = G(...el.dataset.g.split('|')); }); }
const mainSport = p => { const k = Object.keys(p?.sports || {}); return p?.main_sport && k.includes(p.main_sport) ? p.main_sport : k[0] || ''; };
const sportsOrdered = p => { const m = mainSport(p); return Object.entries(p?.sports || {}).sort((a, b) => (b[0] === m) - (a[0] === m)); };
function tone(p) { return toneOf(mainSport(p)); }
function setTheme(p) { let [bg, acc] = tone(p); const ph = $('phone'); if (document.documentElement.dataset.theme === 'dark') bg = '#1d2234'; ph.style.setProperty('--bg', bg); ph.style.setProperty('--acc', acc); document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg); }
const HINT = { 'Gimnasio': 'Pesas, máquinas…', 'Senderismo': 'Rutas de 15 km…', 'Pilates': 'Máquina, suelo…', 'Crossfit': 'RX, escalado…', 'Baloncesto': 'Pachangas, liga…', 'Voleibol': 'Pista, playa…', 'Boxeo': 'Saco, sparring…', 'Baile': 'Salsa, bachata…', 'Triatlón': 'Sprint, olímpico…', 'Esquí': 'Pistas rojas…', 'Golf': 'Hándicap 20…', 'Calistenia': 'Dominadas, muscle-up…', 'Pádel': 'Intermedio, 4ª categoría…', 'Running': '10K, media maratón…', 'Escalada': 'Bloque, 6b…', 'Ciclismo': 'Carretera, MTB…', 'Yoga': 'Vinyasa, hatha…', 'Fútbol': 'Fútbol 7, sala…', 'Tenis': 'Iniciación, NTRP 3.5…', 'Surf': 'Intermedio, longboard…', 'Trekking': 'Montaña, rutas de 20 km…', 'Natación': 'Piscina, aguas abiertas…' };
const LV = ['Iniciación', 'Intermedio', 'Avanzado'];
const SPLV = ['Iniciación', 'Intermedio', 'Avanzado', 'Competición'];   // nivel en cada deporte
// niveles escritos a mano antes de los botones («pro», «avanzado», «iniciacion»…) → su botón
function lvIndex(v) {
  const t = norm(String(v || '')); if (!t) return -1;
  if (/compet|pro\b|federad|elite|torneo/.test(t)) return 3;
  if (/avanz|alto|experto/.test(t)) return 2;
  if (/inter|medio|normal/.test(t)) return 1;
  if (/inici|princip|novat|basico|empez|bajo/.test(t)) return 0;
  return -1;
}
const GENDERS = ['Mujer', 'Hombre', 'No binario', 'Prefiero no decirlo'];
const SHOW = ['Todas las personas', 'Solo mujeres', 'Solo hombres'];
const EMOJIS = ['👍', '❤️', '😂', '😮', '🔥', '💪'];
const SCHED = ['Mañanas', 'Tardes entre semana', 'Noches', 'Fines de semana'];
const WHEN = ['Hoy', 'Mañana', 'Este finde', 'Próxima semana'];

const DIST = [0, 5, 10, 25, 50];
const S = { user: null, me: null, sel: [], draftPhoto: null, km: {}, pool: [], filter: { dist: 0, show: 0, ageMin: 18, ageMax: 99, photo: false, sched: false, city: false, common: false, lvl: [0, 1, 2] }, matches: [], chat: null, msgs: [], unread: new Set(), back: null, busy: false };
try { Object.assign(S.filter, JSON.parse(localStorage.getItem('nexo-filter')) || {}); } catch (e) {}
if (!(S.filter.show >= 0 && S.filter.show < SHOW.length)) S.filter.show = 0;

// ---------- utilidades de pantalla ----------
const SCREENS = ['sLoad', 'sAuth', 'sInv', 'sReset', 'sSports', 'sEdit', 'sDisc', 'sMatch', 'sList', 'sChat', 'sView', 'sMe', 'sSet', 'sQd', 'sQ', 'sLiga', 'sCoach'];
const TABBED = ['sDisc', 'sQd', 'sLiga', 'sList', 'sMe'];
function show(id) {
  applyG();
  SCREENS.forEach(s => $(s).hidden = s !== id);
  $('tabbar').hidden = !TABBED.includes(id);
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.t === id));
  S.screen = id;
  if (id === 'sDisc') { const f = $('deck').lastElementChild?.dataset.id; setTheme(f ? S.pool.find(x => x.id === f) : S.me); }
  else if (!['sMatch', 'sChat', 'sView', 'sQ'].includes(id)) setTheme(S.me);
  if (id === 'sSet' || id === 'sList') refreshPush();
  $('phone').scrollTop = 0; $(id).scrollTop = 0;
}
// aviso emergente arriba (como las notificaciones del móvil), en cualquier pantalla, también dentro de un chat
function notify(p, title, body, onTap) {
  const n = $('notif'); avatar($('ntAv'), p); $('ntT').textContent = title; $('ntB').textContent = body;
  n.hidden = false; n.classList.remove('show'); void n.offsetWidth; n.classList.add('show');
  n.onclick = () => { n.classList.remove('show'); setTimeout(() => { n.hidden = true; }, 300); onTap && onTap(); };
  clearTimeout(notify.t); notify.t = setTimeout(() => { n.classList.remove('show'); setTimeout(() => { if (!n.classList.contains('show')) n.hidden = true; }, 300); }, 4500);
  if (navigator.vibrate) navigator.vibrate(40);
}
const msgPreview = m => m.plan ? `📅 Plan: ${m.plan.sport} · ${m.plan.when}` : m.media ? (m.media.type === 'audio' ? '🎤 Audio' : '📷 Foto (ver una vez)') : m.body;
S.notified = new Set();
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
function openSheet(id) { closeSheets(); $(id).classList.add('show'); $('shade').classList.add('show'); }
function closeSheets() { if (typeof cancelRec === 'function') cancelRec(); document.querySelectorAll('.sheet').forEach(s => s.classList.remove('show')); $('shade').classList.remove('show'); }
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
  if (/schema cache|PGRST20[25]/i.test(m)) return 'Esta función aún no está activada en el servidor. Hay que actualizar la base de datos (schema.sql).';
  if (/RELAMPAGO_HORA/.test(m)) return 'Una quedada relámpago tiene que empezar en las próximas 3 horas.';
  if (/ALERTAS_LIMITE/.test(m)) return 'Puedes tener hasta 5 alertas. Borra alguna para crear otra.';
  if (/RELAMPAGO_LIMITE/.test(m)) return 'Solo puedes lanzar una quedada relámpago al día.';
  if (e && e.photo) return 'No se ha podido subir la foto. Prueba con otra o guarda el perfil sin foto y añádela después. (' + m.replace(/^No se ha podido subir la foto: /, '') + ')';
  return m;
};
const initial = p => esc((p?.name || '?').trim()[0]?.toUpperCase() || '?');
function avatar(el, p) {
  const url = p && api.photoUrl(p.photo_path);
  el.innerHTML = url ? `<img alt="" src="${esc(url)}">` : initial(p);
}
const timeTxt = iso => { const d = new Date(iso), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };

// ---------- compatibilidad ----------
// Compatibilidad sobre 100 puntos:
//   deportes en común 40 · nivel en esos deportes 20 · horarios 20 · cercanía 20.
//   Sin ningún deporte en común, como mucho 30 %.
function compat(p) {
  const me = S.me || {}, mine = Object.keys(me.sports || {}), theirs = Object.keys(p.sports || {});
  const com = theirs.filter(s => mine.includes(s));
  // deportes (0-10): 1 en común = 7, 2 = 8,5, 3 o más = 10; +1 si es el principal de alguno
  let sc = com.length ? Math.min(10, 7 + (com.length - 1) * 1.5 + (com.some(x => x === mainSport(p) || x === mainSport(me)) && com.length < 3 ? 1 : 0)) : 0;
  // nivel (0-10): se compara el nivel de cada deporte en común
  const lvl = com.map(x => [lvIndex(me.sports[x]), lvIndex(p.sports[x])]).filter(([a, b]) => a >= 0 && b >= 0);
  const nv = !com.length ? 0 : lvl.length ? lvl.reduce((t, [a, b]) => t + [10, 7, 3, 0][Math.abs(a - b)], 0) / lvl.length : [10, 6, 2][Math.abs((me.level ?? 1) - (p.level ?? 1))];
  // horarios (0-10): proporción de franjas que coinciden; si alguien no los indicó, neutro
  const sh = (p.schedules || []).filter(x => (me.schedules || []).includes(x));
  const hr = !(p.schedules || []).length || !(me.schedules || []).length ? 5 : Math.max(1, sh.length / Math.min(p.schedules.length, me.schedules.length) * 10);
  // cercanía (0-10): por kilómetros si los sabemos; si no, por ciudad y zona
  const city = sameCity(p.city, me.city) && !!(p.city || '').trim(), km = S.km?.[p.id];
  const zn = km != null ? (km <= 3 ? 10 : km <= 8 ? 9 : km <= 15 ? 7 : km <= 30 ? 5 : km <= 60 ? 3 : 1)
    : city ? (sameCity(p.zone, me.zone) && (p.zone || '').trim() ? 10 : 8) : 2;
  let t = Math.round(sc * 4 + nv * 2 + hr * 2 + zn * 2);
  if (!com.length) t = Math.min(t, 30);
  const r1 = x => Math.round(x * 10) / 10;
  return { com, sh, city, km, sc: r1(sc), nv: r1(nv), hr: r1(hr), zn: r1(zn), t: Math.max(1, Math.min(100, t)) };
}

// cómo se enseña: una etiqueta clara + medidor de 5 rayas + motivos (en vez de un %)
const TIERS = [[80, 'Muy compatibles'], [60, 'Buena pareja'], [40, 'Algo en común'], [0, 'Poco en común']];
const joinY = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';
function compatInfo(p, c = compat(p)) {
  const ti = TIERS.findIndex(([m]) => c.t >= m), label = TIERS[ti][1], bars = Math.max(1, Math.min(5, Math.ceil(c.t / 20)));
  const me = S.me || {}, lc = x => x.toLowerCase();
  const lvl = c.com.map(x => [x, lvIndex(me.sports?.[x]), lvIndex(p.sports?.[x])]).filter(([, a, b]) => a >= 0 && b >= 0);
  const same = lvl.filter(([, a, b]) => a === b).map(([x]) => lc(x));
  const why = [
    { k: 'Deporte', ok: !!c.com.length, t: c.com.length ? `${joinY(c.com.map(lc)).replace(/^./, m => m.toUpperCase())} en común` : 'Ningún deporte en común', d: c.com.length ? '' : `${p.name} hace ${joinY(Object.keys(p.sports || {}).map(lc))}.` },
    { k: 'Nivel', ok: c.com.length > 0 && c.nv >= 7, t: !c.com.length ? 'Sin deporte que comparar' : same.length ? `Mismo nivel${c.com.length > 1 ? ' en ' + joinY(same) : ''}` : c.nv >= 7 ? 'Nivel parecido' : 'Distinto nivel',
      d: lvl.map(([x]) => `${x}: ${p.name} ${lc(String(p.sports[x]))}, tú ${lc(String(me.sports[x]))}`).join(' · ') },
    { k: 'Horario', ok: c.sh.length > 0, t: c.sh.length ? `Coincidís: ${joinY(c.sh.map(lc))}` : (p.schedules || []).length && (me.schedules || []).length ? 'Horarios distintos' : 'Sin horarios indicados', d: !c.sh.length && (p.schedules || []).length ? `${p.name}: ${joinY(p.schedules.map(lc))}.` : '' },
    { k: 'Cercanía', ok: c.zn >= 7, t: c.km != null ? `A ${c.km} km` : c.city ? (c.zn >= 10 ? 'En tu zona' : 'En tu ciudad') : `En ${p.city || 'otra ciudad'}`, d: '' }];
  return { ti, label, bars, why };
}
const meter = n => `<span class="mtr" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span>`;

// ---------- arranque y sesión ----------
async function boot() {
  if (api.mode === 'demo') $('demoBanner').hidden = false;
  if (location.hash.includes('type=recovery')) { show('sReset'); return; }
  try { S.user = await api.getUser(); } catch (e) { S.user = null; }
  await afterLogin();
}
api.onAuth((ev, user) => {
  if (ev === 'PASSWORD_RECOVERY') { show('sReset'); return; }
  if (ev === 'SIGNED_OUT') { S.user = null; S.me = null; stopLive(); show('sAuth'); }
});
async function afterLogin() {
  if (location.hash === '#registro') { try { history.replaceState(null, '', location.pathname); } catch (e) {} if (!S.user) setMode('up'); }   // viene de la web: abre «Crear cuenta»
  const inv = (location.hash.match(/inv=([0-9a-z]+)/i) || [])[1];
  if (inv && !S.user) { openInvite(inv); return; }
  if (inv) { localStorage.setItem('nexo-inv', inv); try { history.replaceState(null, '', location.pathname); } catch (e) {} }   // se abre en cuanto tengas perfil
  if (!S.user) { show('sAuth'); return; }
  show('sLoad');
  $('loadMsg').hidden = true; $('loadBtns').hidden = true;
  try { S.me = await api.getMyProfile(); }
  catch (e) { $('loadMsg').textContent = 'No hemos podido cargar tu perfil: ' + errText(e); $('loadMsg').hidden = false; $('loadBtns').hidden = false; return; }
  if (!S.me) { S.sel = []; S.onboarding = true; $('spSearch').value = ''; renderBubbles(); show('sSports'); return; }
  S.onboarding = false; $('dPlus').style.visibility = isPlus(S.me) ? 'visible' : 'hidden';
  api.hasLocation().then(v => { S.hasLoc = v; }).catch(() => {});
  startLive(); loadMatches().then(openFromHash); loadDeck(); show('sDisc'); refreshPush(); loadQUnread();
  if (!S.me.gender) { S.sel = []; openEdit(); toast('Nuevo: indica tu género para poder usar los filtros'); }
  else maybeTour();
}

// ---------- entrar / registro ----------
function ageFrom(iso) {
  const b = new Date(iso + 'T12:00:00'), n = new Date(); if (isNaN(b)) return NaN;
  return n.getFullYear() - b.getFullYear() - (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate()) ? 1 : 0);
}
let mode = 'in';
function setMode(m) {
  mode = m; $('tabIn').classList.toggle('on', m === 'in'); $('tabUp').classList.toggle('on', m === 'up');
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
    if (age < 18) return $('aErr').textContent = 'Nexo es solo para mayores de 18 años.';
    if (pass !== $('aPass2').value) return $('aErr').textContent = 'Las contraseñas no coinciden.';
    if (!$('aTerms').checked) return $('aErr').textContent = 'Tienes que aceptar las condiciones y la política de privacidad.';
    meta = { first_name: name, last_name: last, birthdate: birth };
  }
  $('aBtn').disabled = true;
  try {
    if (mode === 'up') {
      const r = await api.signUp(email, pass, meta);
      if (r.needsConfirm) { $('aErr').textContent = ''; toast('Te hemos enviado un email para confirmar tu cuenta.'); setMode('in'); $('aErr').textContent = 'Revisa tu email y pulsa el enlace de confirmación. Después, entra aquí.'; return; }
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

// ---------- deportes ----------
const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function renderBubbles() {
  const q = norm($('spSearch').value.trim()), extra = S.sel.filter(n => !SPORTS.includes(n));
  const btn = n => `<button type="button" class="sp${S.sel.includes(n) ? ' on' : ''}" data-n="${esc(n)}" aria-pressed="${S.sel.includes(n)}">${esc(n)}</button>`;
  const more = q ? EXTRA.filter(n => !extra.includes(n)) : [];
  const groups = [...(extra.length ? [['Más deportes elegidos', extra]] : []), ...GROUPS, ...(more.length ? [['Más deportes', more]] : [])]
    .map(([t, list]) => [t, list.filter(n => !q || norm(n).includes(q))]).filter(([, l]) => l.length);
  $('sports').innerHTML = groups.map(([t, l]) => `<div class="grp"><b>${esc(t)}</b><div class="sps">${l.map(btn).join('')}</div></div>`).join('')
    + (groups.length ? '' : '<p class="none">No encontramos ese deporte. Prueba con otro nombre o mira la lista completa:</p>')
    + `<div class="grp"><div class="sps"><button type="button" class="sp add" id="spAdd">+ Ver más deportes</button></div></div>`;
  const k = S.sel.length;
  $('count').textContent = k ? `${k} deporte${k > 1 ? 's' : ''} elegido${k > 1 ? 's' : ''}` : 'Elige al menos uno';
  $('spNext').disabled = !k;
  $('spBack').style.visibility = S.onboarding ? 'hidden' : 'visible';
}
$('spSearch').addEventListener('input', renderBubbles);
function toggleSport(n) {
  if (!S.sel.includes(n) && S.sel.length >= 12) { toast('Puedes elegir hasta 12 deportes'); return false; }
  S.sel = S.sel.includes(n) ? S.sel.filter(x => x !== n) : [...S.sel, n]; return true;
}
$('sports').onclick = e => {
  const b = e.target.closest('.sp'); if (!b) return;
  if (b.id === 'spAdd') { $('osName').value = $('spSearch').value.trim(); renderMore(); openSheet('shSport'); return; }
  if (!toggleSport(b.dataset.n)) return;
  renderBubbles();
};
// lista completa de «más deportes», con buscador (solo se elige de la lista)
function renderMore() {
  const q = norm($('osName').value.trim()), l = EXTRA.filter(n => !q || norm(n).includes(q));
  $('osList').innerHTML = l.length ? l.map(n => `<button type="button" class="sp${S.sel.includes(n) ? ' on' : ''}" data-n="${esc(n)}" aria-pressed="${S.sel.includes(n)}">${esc(n)}</button>`).join('')
    : '<p class="none">No lo tenemos todavía. Prueba con otro nombre.</p>';
}
$('osName').addEventListener('input', renderMore);
$('osList').onclick = e => { const b = e.target.closest('.sp'); if (b && toggleSport(b.dataset.n)) renderMore(); };
$('osDone').onclick = () => { closeSheets(); $('spSearch').value = ''; renderBubbles(); };
$('spBack').onclick = () => show('sSet');
$('spNext').onclick = () => { openEdit(); if (!S.onboarding && S.me) setTimeout(() => $('edSports').scrollIntoView({ block: 'center', behavior: 'smooth' }), 250); };

// ---------- formulario de perfil ----------
// «¿Cómo quieres que te hablemos?» solo para quien no marca Mujer ni Hombre
function syncTrato() { const gi = picked('edGender')[0]; $('edTratoF').hidden = !(gi >= 2); }
function openEdit() {
  const p = S.me || {};
  $('edTitle').textContent = S.me ? 'Editar perfil' : 'Tu perfil';
  const um = S.user?.user_metadata || {};   // lo que pusiste al crear la cuenta
  $('edName').value = p.name || um.first_name || ''; $('edAge').value = p.age || (um.birthdate ? ageFrom(um.birthdate) : '') || ''; $('edCity').value = p.city || ''; $('edZone').value = p.zone || ''; acReset(!!p.city); $('edBio').value = p.bio || '';
  chips('edGender', GENDERS, p.gender ? [GENDERS.indexOf(p.gender)] : []);
  { const pick = $('edGender').onclick; $('edGender').onclick = e => { pick(e); syncTrato(); }; }
  chips('edTrato', TRATOS.map(t => t[1]), p.trato ? [TRATOS.findIndex(t => t[0] === p.trato)] : []); syncTrato(); chips('edLevel', LV, [p.level ?? 1]); chips('edSched', SCHED, (p.schedules || []).map(s => SCHED.indexOf(s)).filter(i => i >= 0), true);
  const sports = S.sel.length ? S.sel : Object.keys(p.sports || {});
  S.edMain = sports.includes(p.main_sport) ? p.main_sport : (sports.includes(mainSport(p)) ? mainSport(p) : sports[0]);
  $('edSports').innerHTML = (sports.length > 1 ? '<p class="mainhint">Toca ⭐ en el deporte que quieras como principal: da color a tu tarjeta y sale el primero.</p>' : '')
    + sports.map((s, i) => `<div class="field"><span class="sphd">${esc(s)} · tu nivel${sports.length > 1 ? `<button type="button" class="mainst${s === S.edMain ? ' on' : ''}" data-main="${esc(s)}" aria-pressed="${s === S.edMain}">${s === S.edMain ? '⭐ Principal' : '☆ Principal'}</button>` : ''}</span><div class="chips splv" id="edSp${i}" data-s="${esc(s)}"></div></div>`).join('');
  $('edSports').onclick = e => { const b = e.target.closest('[data-main]'); if (!b) return; e.preventDefault(); S.edMain = b.dataset.main;
    $('edSports').querySelectorAll('[data-main]').forEach(x => { const on = x.dataset.main === S.edMain; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.textContent = (on ? '⭐' : '☆') + ' Principal'; }); };
  sports.forEach((s, i) => { const k = lvIndex(p.sports?.[s]); chips('edSp' + i, SPLV, k >= 0 ? [k] : []); });
  S.draftPhoto = null; showPick(p.photo_path ? api.photoUrl(p.photo_path) : '');
  S.draftMore = (p.photos || []).map(path => ({ path, url: api.photoUrl(path) })); renderThumbs(); renderLoc();
  $('edErr').textContent = '';
  show('sEdit');
}
function showPick(url) { $('edPick').querySelector('img')?.remove(); $('edPickTxt').hidden = !!url; if (url) { const i = new Image(); i.alt = ''; i.src = url; $('edPick').prepend(i); } }
$('edBack').onclick = () => S.me ? show('sSet') : show('sSports');
function renderThumbs() {
  const d = S.draftMore || [];
  $('edThumbs').innerHTML = d.map((x, i) => `<span class="th"><img src="${esc(x.url)}" alt="Foto ${i + 2}"><button type="button" data-i="${i}" aria-label="Quitar foto">✕</button></span>`).join('')
    + (d.length < 4 ? '<button type="button" class="th add" id="edMoreBtn" aria-label="Añadir más fotos">+</button>' : '');
}
$('edThumbs').onclick = e => {
  if (e.target.closest('#edMoreBtn')) { $('edMore').click(); return; }
  const b = e.target.closest('button[data-i]'); if (b) { S.draftMore.splice(+b.dataset.i, 1); renderThumbs(); }
};
$('edMore').onchange = async e => {
  const fs = [...e.target.files].slice(0, 4 - S.draftMore.length); e.target.value = '';
  for (const f of fs) { try { const blob = await shrink(f); S.draftMore.push({ blob, url: URL.createObjectURL(blob) }); } catch (err) { toast('No se ha podido leer una de las fotos'); } }
  renderThumbs();
};
function renderLoc() { $('edLoc').textContent = S.hasLoc ? '📍 Ubicación guardada · actualizar' : '📍 Usar mi ubicación'; $('fLoc').hidden = !!S.hasLoc; }
async function askLocation() {
  if (!navigator.geolocation) { toast('Este navegador no permite usar la ubicación'); return false; }
  const pos = await new Promise(res => navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }));
  if (!pos) { toast('No hemos podido obtener tu ubicación. Revisa el permiso en el navegador.'); return false; }
  const rd = x => Math.round(x * 100) / 100; // ~1 km: nunca guardamos la ubicación exacta
  try { await api.saveLocation(rd(pos.coords.latitude), rd(pos.coords.longitude)); S.hasLoc = true; renderLoc(); toast('Ubicación guardada. Ya verás a cuántos km está cada persona'); loadDeck(); return true; }
  catch (e) { toast(errText(e)); return false; }
}
$('edLoc').onclick = askLocation;
$('fLoc').onclick = askLocation;
$('edPhoto').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { S.draftPhoto = await shrink(f); showPick(URL.createObjectURL(S.draftPhoto)); }
  catch (err) { $('edErr').textContent = 'No se ha podido leer esa imagen. Prueba con otra (JPG o PNG).'; }
  e.target.value = '';
};
function shrink(file, max = 900, q = .85) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('img')), 'image/jpeg', q);
    };
    img.onerror = rej; img.src = url;
  });
}
// ciudad y barrio: solo se pueden elegir de la lista (OpenStreetMap vía Photon; Open-Meteo de reserva para ciudades)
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
  $(l).addEventListener('mousedown', e => e.preventDefault());   // que no se pierda el foco antes de elegir
  $(l).addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); acPick(k, +b.dataset.i); } });
});
document.addEventListener('click', e => { if (!e.target.closest('#edCity, #edZone, .sugs')) { acHide('city'); acHide('zone'); } });
$('edForm').onsubmit = async e => {
  e.preventDefault(); $('edErr').textContent = '';
  const name = $('edName').value.trim(), age = +$('edAge').value, city = $('edCity').value.trim();
  if (!name) return $('edErr').textContent = 'Escribe tu nombre.';
  if (!(age >= 18 && age <= 99)) return $('edErr').textContent = 'Nexo es solo para mayores de 18 años.';
  if (!city) return $('edErr').textContent = 'Escribe tu ciudad para encontrar gente cerca.';
  if (!AC.city.ok) { $('edCity').focus(); return $('edErr').textContent = 'Elige tu ciudad de la lista de sugerencias.'; }
  if ($('edZone').value.trim() && !AC.zone.ok) { $('edZone').focus(); return $('edErr').textContent = 'Elige tu barrio o zona de la lista, o déjalo vacío.'; }
  const gi = picked('edGender')[0];
  if (gi === undefined) return $('edErr').textContent = 'Indica tu género (puedes elegir «Prefiero no decirlo»).';
  const ti = picked('edTrato')[0], tr = gi === 0 ? 'f' : gi === 1 ? 'm' : TRATOS[ti]?.[0];
  if (!tr) { $('edTrato').scrollIntoView({ block: 'center' }); return $('edErr').textContent = 'Elige cómo quieres que te hablemos.'; }
  const sports = {}; let noLv = '';
  $('edSports').querySelectorAll('.splv').forEach(c => { const k = picked(c.id)[0]; if (k === undefined) noLv = noLv || c.dataset.s; else sports[c.dataset.s] = SPLV[k]; });
  if (noLv) { $('edSports').querySelector(`[data-s="${CSS.escape(noLv)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return $('edErr').textContent = `Elige tu nivel de ${noLv}.`; }
  if (!Object.keys(sports).length) return $('edErr').textContent = 'Elige al menos un deporte.';
  $('edSave').disabled = true;
  try {
    let photo_path = S.me?.photo_path || null;
    if (S.draftPhoto) { const old = photo_path; photo_path = await api.uploadPhoto(S.draftPhoto); if (old && old !== photo_path) api.deletePhoto(old).catch(() => {}); }
    const oldMore = S.me?.photos || [], photos = [];
    for (const x of S.draftMore || []) photos.push(x.path || await api.uploadPhoto(x.blob));
    const extra = (S.me && 'photos' in S.me) || photos.length ? { photos } : {};
    S.me = await api.saveProfile({ name, age, city, zone: $('edZone').value.trim(), bio: $('edBio').value.trim(), sports, ...(S.edMain && sports[S.edMain] ? { main_sport: S.edMain } : {}), gender: GENDERS[gi], trato: tr, level: picked('edLevel')[0] ?? 1, schedules: picked('edSched').map(i => SCHED[i]), photo_path, ...extra });
    oldMore.filter(x => !photos.includes(x)).forEach(x => api.deletePhoto(x).catch(() => {}));
    const wasOnb = S.onboarding; S.sel = []; toast(S.onboarding ? '¡Perfil listo! A buscar tu gente' : 'Perfil guardado');
    if (S.onboarding) { S.onboarding = false; startLive(); loadMatches(); loadQUnread(); if (!pendingInvite()) maybeTour(); }
    loadDeck(); renderMe(); show(wasOnb ? 'sDisc' : 'sMe');
  } catch (err) { $('edErr').textContent = errText(err); }
  finally { $('edSave').disabled = false; }
};

// ---------- descubrir ----------
// animación de búsqueda: lupa con ondas y deportes flotando alrededor (iconos de línea propios)
const SPORT_ICONS = [
  '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 3v4.5M3.6 9.3l4.6 1M20.4 9.3l-4.6 1M6.7 19.3l3-4.6M17.3 19.3l-3-4.6"/>',
  '<ellipse cx="10" cy="9" rx="6" ry="6.5" transform="rotate(-35 10 9)"/><path d="M14.2 14.2l5.3 5.3M7 6l6 6M6 9.5l4.5 4.5M9.5 5.5l4 4"/><circle cx="19" cy="5" r="1.6"/>',
  '<path d="M3 16.5c3 0 4-1 5.5-4l1.5-3 3 1.5 2.5-1 2 3.5c1 1.6 2.4 2.5 4.5 2.5v2H3z"/><path d="M10 9.5l1-3M8 13l2 1M7 15.5l2 .8"/>',
  '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h6l2 7M10 9l3 7h-7M14 6h3"/>',
  '<path d="M2 12h20M5 8v8M8 6.5v11M16 6.5v11M19 8v8"/>',
  '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.6 3.6 3.6 9.2 0 12.8M18.4 5.6c-3.6 3.6-3.6 9.2 0 12.8"/>',
  '<path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><circle cx="16" cy="6" r="2"/><path d="M4 13l5-4 3 2.5 4-2"/>',
  '<path d="M3 20l6.5-11 4 6 2.5-3.5L21 20z"/><path d="M8 12.5l1.5-1.5 1.5 1.5"/>'
];
function searchingHTML() {
  return `<div class="empty"><div class="radar" role="status" aria-label="Buscando gente para entrenar">
    <span class="ring"></span><span class="ring r2"></span><span class="ring r3"></span>
    ${SPORT_ICONS.map((d, i) => `<span class="orb" style="--a:${i * 45}deg;--d:${(i % 3) * .6}s"><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg></span>`).join('')}
    <span class="lens"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></span>
  </div><b class="srch">Buscando tu gente<span class="dots3"><i>.</i><i>.</i><i>.</i></span></b></div>`;
}
async function loadDeck() {
  $('deck').innerHTML = searchingHTML(); $('acts').style.visibility = 'hidden'; const t0 = Date.now();
  try { S.pool = await api.discover(); } catch (e) { S.pool = []; toast(errText(e)); }
  try { S.km = await api.distances(S.pool.map(p => p.id)); } catch (e) { S.km = {}; }
  try { S.lst = await api.leagueStats(S.pool.map(p => p.id)); } catch (e) { S.lst = {}; }
  try { S.kst = { ...(S.kst || {}), ...await api.kudosStats(S.pool.map(p => p.id)) }; } catch (e) {}
  const wait = 1400 - (Date.now() - t0); if (wait > 0) await new Promise(r => setTimeout(r, wait));   // que se vea la búsqueda
  renderDeck();
}
const isAvail = p => !!(p?.available_until && new Date(p.available_until) > Date.now());
function visible() {
  const F = S.filter, want = [null, 'Mujer', 'Hombre'][F.show || 0];
  return S.pool.filter(p => {
    const c = compat(p);
    if (want && p.gender !== want) return false;
    if (p.age < (F.ageMin || 18) || p.age > (F.ageMax || 99)) return false;
    if (F.photo && !p.photo_path) return false;
    if (F.sched && !c.sh.length) return false;
    if (F.city && !c.city) return false;
    if (F.common && !c.com.length) return false;
    if (F.dist && !(S.km[p.id] <= DIST[F.dist])) return false;
    return F.lvl.includes(p.level ?? 1)
    && (!F.today || isAvail(p));
  }).sort((a, b) => ((b.id === S.pinTop) - (a.id === S.pinTop)) || (isAvail(b) - isAvail(a)) || compat(b).t - compat(a).t);
}
const pics = p => [p.photo_path, ...(p.photos || [])].filter(Boolean).map(x => api.photoUrl(x));
function flipPhoto(ph, x) {
  const r = ph.getBoundingClientRect(), n = +ph.dataset.n, i = Math.max(0, Math.min(n - 1, +ph.dataset.i + (x - r.left < r.width / 2 ? -1 : 1)));
  ph.dataset.i = i; ph.querySelectorAll('img').forEach((x, k) => x.classList.toggle('on', k === i)); ph.querySelectorAll('.dots i').forEach((x, k) => x.classList.toggle('on', k === i));
}
document.addEventListener('click', e => { const ph = e.target.closest('#vCard .photo[data-n]'); if (ph) flipPhoto(ph, e.clientX); });
function face(p) { const url = api.photoUrl(p.photo_path); return url ? `<img alt="Foto de ${esc(p.name)}" src="${esc(url)}" draggable="false">` : `<span class="noph" aria-hidden="true">${initial(p)}</span>`; }
const MEDAL = ['', '🥇', '🥈', '🥉'];
// niveles de jugador según las quedadas hechas
const LEVELS = [['Novato', 0], ['Habitual', 3], ['Veterano', 10], ['Leyenda', 25]];
const LVN = [['Novata', 'Novato', 'Novate'], ['Habitual', 'Habitual', 'Habitual'], ['Veterana', 'Veterano', 'Veterane'], ['Leyenda', 'Leyenda', 'Leyenda']];
function lvlOf(done = 0, p = S.me) {
  let i = 0; while (i < LEVELS.length - 1 && done >= LEVELS[i + 1][1]) i++;
  const next = LEVELS[i + 1];
  return { i, name: G(...LVN[i], p), next: next ? G(...LVN[i + 1], p) : undefined, need: next ? next[1] - done : 0, pct: next ? Math.round((done - LEVELS[i][1]) / (next[1] - LEVELS[i][1]) * 100) : 100 };
}
const lvlTag = (done, p) => { const l = lvlOf(done, p); return `<span class="lvl lv${l.i}">${l.name}</span>`; };
const reliab = x => x && x.done + x.flaky > 0 ? Math.round(x.done / (x.done + x.flaky) * 100) : null;
function leagueLine(id, p) {
  const x = S.lst?.[id] || { done: 0, flaky: 0, badges: [] };
  const r = reliab(x), b = (x.badges || []).slice(0, 3).map(b => MEDAL[b.place]).join('');
  const pn = S.partners?.[id] || 0;
  return `<div class="lgl">${lvlTag(x.done, p)}${pn >= 3 ? '<span class="buddy">Compañeros habituales</span>' : ''}${b ? `<span>${b}</span>` : ''}${x.done ? `<span>${x.done} quedada${x.done === 1 ? '' : 's'}${pn ? ` · ${pn} juntos` : ''}</span>` : ''}${r !== null ? `<span class="${r >= 90 ? 'ok' : r < 70 ? 'lo' : ''}">✓ ${r}% fiable</span>` : ''}</div>`;
}
function cardHTML(p, cls = '') {
  const c = compat(p), ci = compatInfo(p, c), [, acc, acc2, deep] = tone(p), w = mainSport(p);
  return `<article class="card ${cls}" data-id="${esc(p.id)}" style="--acc:${acc};--acc2:${acc2};--deep:${deep};--fs:${w ? Math.round(Math.min(56, 400 / Math.max(w.length, 4))) : 0}px">
   ${w ? `<div class="bigw" aria-hidden="true">${esc(w)}</div>` : ''}
   <div class="photo"${pics(p).length > 1 ? ` data-n="${pics(p).length}" data-i="0"` : ''}>${pics(p).length > 1 ? pics(p).map((u, i) => `<img class="${i ? '' : 'on'}" alt="Foto ${i + 1} de ${esc(p.name)}" src="${esc(u)}" draggable="false">`).join('') + `<span class="dots">${pics(p).map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</span>` : face(p)}<span class="stamp y">NEXO</span><span class="stamp n">PASO</span></div>
   <span class="pill tier${ci.ti}" title="Compatibilidad: ${c.t} sobre 100">${meter(ci.bars)}${ci.label}</span>
   <div class="name">${esc(p.name)}, ${esc(p.age)}${vbadge(p)}${plusTag(p)}</div>
   <div class="loc">${esc(p.city)}${p.zone ? ' · ' + esc(p.zone) : ''}${S.km?.[p.id] ? ` · <b>a ${S.km[p.id]} km</b>` : ''}${p.demo ? ' · perfil de ejemplo' : ''}</div>
   ${ci.why.some(w => w.ok) ? `<div class="why">${ci.why.filter(w => w.ok).slice(0, 3).map(w => `<span>${esc(w.t)}</span>`).join(' ')}</div>` : ''}
   ${isAvail(p) ? '<div class="avail">🟢 Hoy quiere entrenar</div>' : ''}${leagueLine(p.id, p)}${kudosLine(p.id)}
   <div class="tags">${sportsOrdered(p).map(sportTag).join('')}</div>
   <div class="tags sch">${(p.schedules || []).map(s => `<span class="tag g">${esc(s)}</span>`).join('')}<span class="tag g">${LV[p.level ?? 1]}</span></div>
   ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}</article>`;
}
function renderDeck() {
  const list = visible(), d = $('deck');
  $('acts').style.visibility = list.length ? 'visible' : 'hidden';
  if (!list.length) {
    setTheme(S.me);
    const filtered = S.pool.length > 0;
    d.innerHTML = `<div class="empty"><b>${filtered ? 'Nadie más con estos filtros' : 'Has visto a todo el mundo'}</b><span style="font-size:14px">${filtered ? 'Prueba a quitar algún filtro.' : 'Vuelve más tarde: cada día se une gente nueva.'}</span><button class="btn" style="padding:0 18px;width:auto" id="dRetry">${filtered ? 'Quitar filtros' : 'Actualizar'}</button></div>`;
    $('dRetry').onclick = () => { if (filtered) { S.filter = { dist: 0, show: 0, ageMin: 18, ageMax: 99, photo: false, sched: false, city: false, common: false, lvl: [0, 1, 2] }; saveFilter(); renderDeck(); } else loadDeck(); };
    return;
  }
  setTheme(list[0]);
  d.innerHTML = list.slice(0, 2).reverse().map((p, i, a) => cardHTML(p, i === a.length - 1 ? '' : 'back')).join('');
    drag(d.lastElementChild);
}
function drag(c) {
  let x0 = null, dx = 0;
  c.onpointerdown = e => { x0 = e.clientX; dx = 0; c.classList.add('drag'); c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (x0 === null) return; dx = e.clientX - x0; c.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; c.querySelector('.y').style.opacity = Math.max(0, dx / 90); c.querySelector('.n').style.opacity = Math.max(0, -dx / 90); };
  c.onpointerup = c.onpointercancel = e => {
    if (x0 === null) return; x0 = null; c.classList.remove('drag');
    if (Math.abs(dx) <= 6 && e.type === 'pointerup') { const ph = document.elementFromPoint(e.clientX, e.clientY)?.closest('.photo[data-n]'); if (ph && c.contains(ph)) flipPhoto(ph, e.clientX); }
    if (dx > 90) swipe(true); else if (dx < -90) swipe(false);
    else { c.style.transform = ''; c.querySelectorAll('.stamp').forEach(s => s.style.opacity = 0); }
  };
}
async function swipe(yes, sup) {
  if (S.busy) return;
  const c = $('deck').lastElementChild; if (!c?.dataset.id) return;
  const p = S.pool.find(x => x.id === c.dataset.id); if (!p) return;
  S.busy = true;
  c.style.transform = `translateX(${yes ? 520 : -520}px) rotate(${yes ? 24 : -24}deg)`; c.style.opacity = 0;
  const nb = $('deck').querySelector('.back'); nb?.classList.add('next'); setTheme(nb ? S.pool.find(x => x.id === nb.dataset.id) : S.me);
  try {
    const mid = await api.swipe(p.id, yes, sup);
    S.pool = S.pool.filter(x => x.id !== p.id); S.pinTop = null; S.lastSwiped = mid ? null : p;
    if (mid) { await loadMatches(); showMatch(p, mid); }
    else { if (yes) toast(sup ? `Súper nexo enviado a ${p.name}` : `Te avisamos si ${p.name} también quiere`); renderDeck(); }
  } catch (e) {
    if (/LIMITE_PERFILES/.test(e.message)) openPlus('Has visto los 25 perfiles de hoy. Mañana tendrás más… o hazte Plus y sigue sin límite.');
    else if (/LIMITE_SUPER/.test(e.message)) { if (isPlus(S.me)) toast('Has usado tus 5 súper nexos de hoy. ¡Mañana tienes más!'); else openPlus('Ya has usado tu súper nexo de hoy. Con Plus tienes 5 cada día.'); }
    else toast(errText(e));
    renderDeck();
  }
  finally { S.busy = false; }
}
$('dYes').onclick = () => swipe(true); $('dNo').onclick = () => swipe(false); $('dSuper').onclick = () => swipe(true, true);
addEventListener('keydown', e => { if (S.screen !== 'sDisc' || e.target.closest('input,textarea') || document.querySelector('.sheet.show')) return; if (e.key === 'ArrowRight') swipe(true); if (e.key === 'ArrowLeft') swipe(false); });

// filtros
function saveFilter() { try { localStorage.setItem('nexo-filter', JSON.stringify(S.filter)); } catch (e) {} }
$('dFilter').onclick = () => {
  const F = S.filter;
  chips('fShow', SHOW, [F.show || 0]); $('fAgeMin').value = F.ageMin || 18; $('fAgeMax').value = F.ageMax || 99;
  $('fPhoto').checked = !!F.photo; $('fSched').checked = !!F.sched; $('fCity').checked = !!F.city; $('fCommon').checked = !!F.common; $('fToday').checked = !!F.today;
  chips('fLvl', LV, F.lvl, true); chips('fDist', DIST.map(d => d ? `${d} km` : 'Sin límite'), [F.dist || 0]); renderLoc(); $('fErr').textContent = ''; openSheet('shFilter');
};
$('fApply').onclick = () => {
  const mn = +$('fAgeMin').value || 18, mx = +$('fAgeMax').value || 99;
  if (mn < 18 || mx > 99 || mn > mx) { $('fErr').textContent = 'Revisa la edad: entre 18 y 99, y la mínima no puede ser mayor que la máxima.'; return; }
  if ((picked('fDist')[0] || 0) && !S.hasLoc) toast('Para filtrar por distancia, activa tu ubicación');
  S.filter = { dist: picked('fDist')[0] || 0, show: picked('fShow')[0] ?? 0, ageMin: mn, ageMax: mx, photo: $('fPhoto').checked, sched: $('fSched').checked, city: $('fCity').checked, common: $('fCommon').checked, today: $('fToday').checked, lvl: picked('fLvl').length ? picked('fLvl') : [0, 1, 2] };
  saveFilter(); closeSheets(); renderDeck(); toast('Filtros aplicados');
};

// ---------- nuevo nexo ----------
function showMatch(p, mid) {
  const c = compat(p); S.matchShown = { p, mid }; setTheme(p);
  $('mTitle').textContent = `¡Nuevo nexo con ${p.name}!`;
  avatar($('mMe'), S.me); avatar($('mOther'), p);
  const ci = compatInfo(p, c);
  $('mPct').innerHTML = `<span class="tierbig tier${ci.ti}">${meter(ci.bars)}<b>${ci.label}</b></span>`;
  $('mBd').innerHTML = `<ul class="whyl">${ci.why.map(w => `<li class="${w.ok ? 'ok' : 'no'}"><span class="ck" aria-hidden="true">${w.ok ? '✓' : '–'}</span><span><small>${w.k}</small><b>${esc(w.t)}</b>${w.d ? `<em>${esc(w.d)}</em>` : ''}</span></li>`).join('')}</ul>`;
  show('sMatch');
}
$('mKeep').onclick = $('mClose').onclick = () => { renderDeck(); show('sDisc'); };
$('mPlan').onclick = () => { const m = S.matches.find(x => x.id === S.matchShown.mid); if (m) { openChat(m); openPlan(); } };

// ---------- lista de nexos ----------
async function loadMatches() {
  try { S.matches = await api.myMatches(); } catch (e) { toast(errText(e)); }
  renderList();
  const ids = S.matches.map(m => m.other.id).filter(id => !(id in (S.partners || {})));
  if (ids.length) api.partners(ids).then(pa => { S.partners = { ...(S.partners || {}), ...pa }; renderList(); }).catch(() => {});
}
function renderList() {
  const seen = JSON.parse(localStorage.getItem('nexo-seen') || '{}');
  S.unread = new Set(S.matches.filter(m => m.last ? (m.last.sender !== S.user?.id && m.last.created_at > (seen[m.id] || '')) : !seen[m.id]).map(m => m.id));
  // cuántos mensajes sin leer hay en cada conversación (como el circulito de WhatsApp)
  const cnt = m => (m.inbox || []).filter(t => t > (seen[m.id] || '')).length || (S.unread.has(m.id) ? 1 : 0);
  const total = S.matches.reduce((a, m) => a + cnt(m), 0);
  $('dot').textContent = total ? (total > 99 ? '99+' : total) : '';
  $('list').innerHTML = S.matches.length ? S.matches.map(m => {
    const l = m.last, txt = !l ? '¡Nuevo nexo! Di hola' : l.plan ? `Plan: ${l.plan.sport} · ${l.plan.when}` : (l.sender === S.user?.id ? 'Tú: ' : '') + (l.media ? (l.media.type === 'audio' ? '🎤 Audio' : '📷 Foto') : l.body);
    const n = cnt(m), when = l ? timeTxt(l.created_at) : '';
    const pn = S.partners?.[m.other.id] || 0;
    return `<button class="li${n ? ' unr' : ''}" data-id="${esc(m.id)}"><span class="av"></span><div><b>${esc(m.other.name)}${vbadge(m.other)}${pn >= 3 ? `<em class="buddy" title="Habéis hecho ${pn} quedadas juntos">Compañeros · ${pn}</em>` : ''}</b><small>${esc(txt)}</small></div><span class="lim"><time>${when}</time>${n ? `<span class="cnt" aria-label="${n} sin leer">${n > 99 ? '99+' : n}</span>` : ''}</span></button>`;
  }).join('') : '<p class="sub" style="margin-top:30px">Aún no tienes nexos.<br>Desliza a la derecha a quien te encaje.</p>';
  $('list').querySelectorAll('.li').forEach(b => avatar(b.querySelector('.av'), S.matches.find(m => m.id === b.dataset.id).other));
  filterList();
}
$('list').onclick = e => { const b = e.target.closest('.li'); if (b) openChat(S.matches.find(m => m.id === b.dataset.id)); };
function markSeen(id) { try { const s = JSON.parse(localStorage.getItem('nexo-seen') || '{}'); s[id] = new Date().toISOString(); localStorage.setItem('nexo-seen', JSON.stringify(s)); } catch (e) {} }

// ---------- chat ----------
async function openChat(m) {
  S.chat = m; S.msgs = []; $('cName').innerHTML = esc(m.other.name) + vbadge(m.other); avatar($('cAv'), m.other);
  $('msgs').innerHTML = '<div class="spin"></div>'; setTheme(m.other); show('sChat');
  try { history.replaceState(null, '', '#chat=' + m.id); } catch (e) {}
  try { S.msgs = await api.messages(m.id); } catch (e) { toast(errText(e)); }
  renderMsgs(); markSeen(m.id); renderList(); seenServer(); $('cText').value = ''; autoGrow();
  if (S.flashId) { const o = $('msgs').querySelector(`.mw[data-id="${CSS.escape(S.flashId)}"]`); S.flashId = null; if (o) { o.scrollIntoView({ block: 'center' }); o.classList.add('flash'); } }
  S.typ?.leave(); S.typ = api.typing(m.id, showTyping);
}
function rxHTML(x) {
  const rs = x.reactions || []; if (!rs.length) return '';
  const by = {}; rs.forEach(r => { (by[r.emoji] = by[r.emoji] || []).push(r.user_id); });
  return `<div class="rx">${Object.entries(by).map(([e, us]) => `<button type="button" class="${us.includes(S.user.id) ? 'mine' : ''}" data-e="${e}" aria-label="${e} ${us.length}${us.includes(S.user.id) ? ', tu reacción: toca para quitarla' : ''}">${e}${us.length > 1 ? `<small>${us.length}</small>` : ''}</button>`).join('')}</div>`;
}
const snip = m => !m ? 'Mensaje borrado' : m.plan ? `📅 ${m.plan.sport} · ${m.plan.when}` : m.media ? (m.media.type === 'audio' ? '🎤 Audio' : '📷 Foto') : m.body;
function quoteHTML(x) {
  if (!x.reply_to) return '';
  const o = S.msgs.find(m => m.id === x.reply_to), who = o ? (o.sender === S.user.id ? 'Tú' : S.chat?.other?.name) : '';
  return `<span class="quote" data-q="${esc(x.reply_to)}"><b>${esc(who || '')}</b>${esc(snip(o))}</span>`;
}
function startReply(id) {
  const m = S.msgs.find(x => x.id === id); if (!m) return;
  S.reply = m.id; $('rbWho').textContent = m.sender === S.user.id ? 'Tú' : S.chat.other.name; $('rbTxt').textContent = snip(m);
  $('replyBar').hidden = false; $('cText').focus();
}
function stopReply() { S.reply = null; $('replyBar').hidden = true; }
$('rbX').onclick = stopReply;
function msgHTML(x) {
  const mine = x.sender === S.user.id, seen = x.id === S.lastMine && S.chat?.seenOther && S.chat.seenOther >= x.created_at;
  return `<div class="mw ${x.plan ? 'pw' : mine ? 'me' : 'them'}" data-id="${esc(x.id)}">${bubbleHTML(x, mine)}${rxHTML(x)}${seen ? '<span class="seen">Visto ✓✓</span>' : ''}</div>`;
}
// tiempo previsto (Open-Meteo, gratis y sin claves). Solo para los próximos 15 días.
const WMO = c => c === 0 ? ['☀️', 'Despejado'] : c <= 2 ? ['🌤️', 'Poco nuboso'] : c === 3 ? ['☁️', 'Nublado'] : c <= 48 ? ['🌫️', 'Niebla'] : c <= 57 ? ['🌦️', 'Llovizna'] : c <= 67 ? ['🌧️', 'Lluvia'] : c <= 77 ? ['❄️', 'Nieve'] : c <= 82 ? ['🌦️', 'Chubascos'] : c <= 86 ? ['🌨️', 'Nieve'] : ['⛈️', 'Tormenta'];
const geoCache = new Map(), wxCache = new Map();
const wxSpan = (city, at) => city && at && new Date(at) > Date.now() - 3 * 3600e3 && new Date(at) - Date.now() < 15 * 864e5 ? `<span class="wx" data-city="${esc(city)}" data-at="${esc(at)}"></span>` : '';
async function wxFor(city, at) {
  const k = city.trim().toLowerCase();
  if (!geoCache.has(k)) geoCache.set(k, fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(city.trim())}`).then(r => r.json()).then(j => j.results?.[0] || null).catch(() => null));
  const g = await geoCache.get(k); if (!g) return null;
  const d = new Date(at), day = ymd(d), wk = k + day;
  if (!wxCache.has(wk)) wxCache.set(wk, fetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&hourly=temperature_2m,weather_code,precipitation_probability&timezone=auto&start_date=${day}&end_date=${day}`).then(r => r.json()).catch(() => null));
  const w = await wxCache.get(wk), h = w?.hourly; if (!h?.time) return null;
  const i = Math.max(0, Math.min(h.time.length - 1, d.getHours()));
  return { t: Math.round(h.temperature_2m[i]), c: h.weather_code[i], p: h.precipitation_probability?.[i] };
}
function hydrateWx(root) {
  root.querySelectorAll('.wx:not(.done)').forEach(async el => {
    el.classList.add('done');
    const w = await wxFor(el.dataset.city, el.dataset.at); if (!w) return;
    const [ic, tx] = WMO(w.c);
    el.textContent = `${ic} ${w.t}° · ${tx}${w.p != null && w.p >= 20 ? ` · ${w.p}% lluvia` : ''}`; el.classList.add('on');
    if (w.p >= 60 || w.c >= 61) el.classList.add('bad');
  });
}
// estado del plan: etiqueta + botones (aceptar, cancelar, "¿se hizo?" y resultado de la liga)
function planState(x, mine) {
  const p = x.plan, st = p.status, t = p.at_utc ? new Date(p.at_utc) : null, past = t && t <= Date.now(), who = esc(S.chat?.other?.name || 'tu nexo');
  const tag = (txt, c = '') => `<span class="st ${c}">${txt}</span>`;
  if (st === 'pending') return [mine ? tag('Esperando respuesta') : '', mine ? (past ? '' : '<button type="button" class="plink" data-c="cancel">Retirar propuesta</button>') : '<div class="pb"><button data-a="no">No puedo</button><button class="y" data-a="yes">¡Me apunto!</button></div>'];
  if (st === 'declined') return [tag('Rechazado', 'no'), ''];
  if (st === 'cancelled') return [tag(`Cancelado${p.cancelled_by === S.user.id ? ' por ti' : ''}${p.late ? ' · menos de 24 h (−15 en la liga)' : ''}`, 'no'), ''];
  if (st !== 'accepted') return ['', ''];
  const L = p.league;
  if (L) {
    const mineNo = p.check?.[S.user.id] === 'noshow';
    const txt = { hecho: ['✅ Plan hecho · cuenta para la liga', 'ok'], disputa: ['⚖️ No coincidís en lo que pasó: sin puntos', ''], no: ['No se hizo · sin puntos', ''], sin_respuesta: ['Nadie lo confirmó · sin puntos', ''],
      planton_a: [mineNo ? `🚫 ${who} no vino (−20 para ${who})` : '🚫 Plantón · −20 para ti', 'no'] }[L === 'planton_b' ? 'planton_a' : L] || ['', ''];
    return [tag(txt[0], txt[1]), L === 'hecho' && !kGiven().has(x.id + ':' + S.chat?.other?.id) ? `<button type="button" class="kdbtn" data-c="kudos">⭐ Valorar a ${who}</button>` : ''];
  }
  if (!t || !past) return [tag('Aceptado', 'ok'), (p.at ? '<button type="button" class="calbtn">📅 Añadir al calendario</button>' : '') + (t ? '<button type="button" class="plink" data-c="cancel">Cancelar plan</button>' : '')];
  if (p.check?.[S.user.id]) return [tag(`Has respondido. Falta ${who} (si no responde en 48 h, vale tu respuesta)`), ''];
  return ['', '<div class="chk"><p>¿Se hizo el plan?</p><div class="pb3"><button type="button" data-c="si">✅ Sí</button><button type="button" data-c="noshow">🚫 No vino</button><button type="button" data-c="no">🤷 No se hizo</button></div></div>'];
}
async function planAction(id, c, btn) {
  const m = S.msgs.find(x => x.id === id); if (!m) return;
  if (c === 'cancel') {
    const t = m.plan.at_utc ? new Date(m.plan.at_utc) : null, late = m.plan.status === 'accepted' && t && t - Date.now() < 864e5;
    const ok = await confirmBox(m.plan.status === 'pending' ? '¿Retirar la propuesta?' : '¿Cancelar el plan?',
      late ? `Faltan menos de 24 horas: cancelar ahora resta 15 puntos en la liga. ${S.chat.other.name} verá que lo has cancelado.` : `${S.chat.other.name} verá que lo has cancelado. Con más de 24 h de antelación no pierdes puntos.`,
      m.plan.status === 'pending' ? 'Retirar' : 'Cancelar plan');
    if (!ok) return;
    try { const l = await api.cancelPlan(id); m.plan = { ...m.plan, status: 'cancelled', cancelled_by: S.user.id, late: !!l }; renderMsgs(true); toast(l ? 'Plan cancelado · −15 en la liga' : 'Plan cancelado'); }
    catch (e) { toast(errText(e)); }
    return;
  }
  if (c === 'kudos') { openKudos([S.chat.other], id); return; }
  if (c === 'noshow' && !await confirmBox(`¿${S.chat.other.name} no vino?`, `Si ${S.chat.other.name} no lo niega en 48 h, perderá 20 puntos en la liga. Si dice que sí fue, nadie suma puntos.`, 'Sí, no vino')) return;
  btn.closest('.pb3')?.querySelectorAll('button').forEach(b => b.disabled = true);
  try {
    const res = await api.checkPlan(id, c);
    m.plan = { ...m.plan, check: { ...(m.plan.check || {}), [S.user.id]: c }, ...(res ? { league: res } : {}) }; renderMsgs(true);
    toast(res === 'hecho' ? '¡Plan hecho! Sumas puntos en la liga 🏆' : res ? 'Respuesta guardada' : `Respuesta guardada. Falta que responda ${S.chat.other.name}`);
  } catch (e) { toast(errText(e)); renderMsgs(true); }
}
function bubbleHTML(x, mine) {
  if (x.plan) {
    const [lab, act] = planState(x, mine);
    return `<div class="plan" data-id="${esc(x.id)}"><small>${mine ? 'PROPUESTA ENVIADA' : 'TE PROPONE UN PLAN'}</small><b>${esc(x.plan.sport)} · ${esc(x.plan.when)}</b>${x.plan.place ? `<p class="where">📍 ${esc(x.plan.place)}</p>` : ''}${['pending', 'accepted'].includes(x.plan.status) ? wxSpan(S.me?.city, x.plan.at_utc) : ''}${x.body ? `<p>${esc(x.body)}</p>` : ''}${lab}${act}</div>`;
  }
  if (x.media) return mediaHTML(x, mine);
  return `<div class="msg ${mine ? 'me' : 'them'}">${quoteHTML(x)}${esc(x.body)}<time>${timeTxt(x.created_at)}</time></div>`;
}
const fmtDur = sec => { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const PLAY = '<svg class="i-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><svg class="i-pause" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3.2"/></svg>';
function mediaHTML(x, mine) {
  const md = x.media, side = mine ? 'me' : 'them', t = `<time>${timeTxt(x.created_at)}</time>`;
  if (md.type === 'audio') {
    const who = mine ? S.me : S.chat?.other;
    return `<div class="msg ${side} au" data-path="${esc(md.path)}" data-dur="${+md.dur || 0}"><span class="auav" data-who="${mine ? 'me' : 'o'}"></span><button type="button" class="play" aria-label="Reproducir audio">${PLAY}</button><span class="wvw"><span class="wv">${waveBars(md.path).map(h => `<i style="height:${h}%"></i>`).join('')}</span><span class="knob"></span></span><span class="aumeta"><span class="dur">${fmtDur(md.dur)}</span><button type="button" class="spd" aria-label="Cambiar velocidad">1x</button>${t}</span></div>`;
  }
  if (md.once) {
    // como en WhatsApp: «Foto» hasta que se abre y luego «Abierta»
    const lab = md.opened ? 'Abierta' : 'Foto', aria = mine ? (md.opened ? 'Foto de una vez, ya abierta' : 'Foto de una vez, aún sin abrir') : (md.opened ? 'Foto de una vez, ya abierta' : 'Foto de una vez: toca para verla');
    return `<div class="msg ${side} once${md.opened ? ' done' : ''}"><button type="button" class="oncebtn" aria-label="${aria}"${mine || md.opened ? ' disabled' : ''}>${ONCE_IC}<span>${lab}</span></button>${t}</div>`;
  }
  return `<div class="msg ${side} pic"><img class="mimg" data-path="${esc(md.path)}" alt="Foto"><span class="ph-load"></span>${t}</div>`;
}
const ONCE_IC = '<svg class="oic" viewBox="0 0 24 24" aria-hidden="true"><path class="arc" d="M12 2.5a9.5 9.5 0 1 1-9.1 6.8"/><path class="dash" d="M3.6 7.3l.4-.7M5.2 5.1l.6-.6M7.4 3.5l.7-.4M9.9 2.7l.7-.1"/><path class="n1" d="M10.3 9.4L12.6 8v8.2"/></svg>';
const urlCache = new Map();
async function mediaSrc(path) {
  const c = urlCache.get(path); if (c && Date.now() - c.t < 45 * 60e3) return c.u;
  const u = await api.mediaUrl(path); urlCache.set(path, { u, t: Date.now() }); return u;
}
function hydrateMedia() {
  $('msgs').querySelectorAll('img.mimg:not([src])').forEach(img => mediaSrc(img.dataset.path).then(u => { img.src = u; img.onload = () => img.parentElement.classList.add('ok'); }).catch(() => { img.parentElement.classList.add('gone'); }));
  updAu();
}
function iceHTML() {
  const o = S.chat.other, com = compat(o).com, sp = (com[0] || mainSport(o) || 'entrenar').toLowerCase(), zone = o.zone || o.city;
  const ideas = [`¡Hola ${o.name}! ¿Te apetece ${com[0] ? 'un ' + sp : 'entrenar'} esta semana?`, `¿Cuánto tiempo llevas con el ${sp}?`, `¿Dónde sueles entrenar por ${zone}?`, `Veo que te gusta ${Object.keys(o.sports || {})[1] ? 'también el ' + Object.keys(o.sports)[1].toLowerCase() : 'el ' + sp}. ¿Cómo empezaste?`];
  return `<div class="icebox"><p class="sub">¡Tenéis nexo! 🎉<br>Rompe el hielo con una de estas ideas:</p>${ideas.map(t => `<button type="button" class="ice">${esc(t)}</button>`).join('')}</div>`;
}
function renderMsgs(keep) {
  const el = $('msgs'), st = el.scrollTop, atEnd = el.scrollHeight - st - el.clientHeight < 40;
  if (!keep) closePick();
  S.lastMine = [...S.msgs].reverse().find(x => x.sender === S.user.id)?.id;
  $('msgs').innerHTML = S.msgs.length ? S.msgs.map(msgHTML).join('') : iceHTML();
  hydrateMedia(); hydrateWx(el);
  el.querySelectorAll('.auav').forEach(a => avatar(a, a.dataset.who === 'me' ? S.me : S.chat?.other));
  el.scrollTop = keep && !atEnd ? st : el.scrollHeight;
  if (S.msgs.length && !localStorage.getItem('nexo-rx-tip')) { localStorage.setItem('nexo-rx-tip', '1'); toast('Consejo: toca un mensaje para reaccionar y deslízalo a la derecha para responder'); }
}
// reacciones: toca un mensaje para elegir emoji; toca tu reacción para quitarla
function closePick() { $('rxPick').hidden = true; S.pickFor = null; }
function openPick(w) {
  const pk = $('rxPick'), m = S.msgs.find(x => x.id === w.dataset.id); if (!m) return;
  const mineE = (m.reactions || []).find(r => r.user_id === S.user.id)?.emoji;
  pk.innerHTML = EMOJIS.map(e => `<button type="button" data-e="${e}" class="${e === mineE ? 'on' : ''}" aria-label="Reaccionar con ${e}">${e}</button>`).join('') ;
  pk.hidden = false; S.pickFor = m.id;
  const sc = $('sChat').getBoundingClientRect(), bb = w.firstElementChild.getBoundingClientRect(), pw = pk.offsetWidth;
  let left = w.classList.contains('me') ? bb.right - sc.left - pw : w.classList.contains('pw') ? bb.left - sc.left + (bb.width - pw) / 2 : bb.left - sc.left;
  left = Math.max(10, Math.min(left, sc.width - pw - 10));
  let top = bb.top - sc.top - pk.offsetHeight - 8; if (top < 60) top = bb.bottom - sc.top + 8;
  pk.style.left = left + 'px'; pk.style.top = top + 'px';
}
async function react(id, e) {
  const m = S.msgs.find(x => x.id === id); if (!m) return;
  const prev = m.reactions || [], cur = prev.find(r => r.user_id === S.user.id)?.emoji, next = cur === e ? null : e;
  m.reactions = prev.filter(r => r.user_id !== S.user.id).concat(next ? [{ user_id: S.user.id, emoji: next }] : []);
  renderMsgs(true);
  try { await api.react(id, next); } catch (err) { m.reactions = prev; renderMsgs(true); toast(errText(err)); }
}
function applyReaction(r) {
  const m = S.msgs.find(x => x.id === r.message_id); if (!m) return;
  m.reactions = (m.reactions || []).filter(x => x.user_id !== r.user_id).concat(r.emoji ? [{ user_id: r.user_id, emoji: r.emoji }] : []);
  renderMsgs(true);
  if (r.emoji && r.user_id !== S.user.id && m.sender === S.user.id && S.screen !== 'sChat') toast(`${S.chat?.other.name || 'Tu nexo'} ha reaccionado ${r.emoji}`);
}
$('rxPick').onclick = e => { const b = e.target.closest('button'); if (b && S.pickFor) { const id = S.pickFor; closePick(); if (b.dataset.r) startReply(id); else react(id, b.dataset.e); } };
document.addEventListener('pointerdown', e => { if (!$('rxPick').hidden && !e.target.closest('#rxPick, .mw')) closePick(); });
$('msgs').addEventListener('scroll', () => { if (!$('rxPick').hidden) closePick(); });
// responder deslizando el mensaje hacia la derecha, como en WhatsApp
{
  const REP = 64; let sw = null;
  const reset = w => { w.classList.add('swback'); w.style.setProperty('--sx', '0px'); setTimeout(() => { w.classList.remove('swback', 'swing'); w.querySelector('.swr')?.remove(); }, 220); };
  $('msgs').addEventListener('pointerdown', e => {
    const w = e.target.closest('.mw[data-id]'); if (!w || e.button > 0 || e.target.closest('.wvw,.spd,input,textarea')) return;
    sw = { w, id: w.dataset.id, x: e.clientX, y: e.clientY, on: false, dx: 0, pid: e.pointerId };
  });
  $('msgs').addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.pid) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (dx < 12 || dx < Math.abs(dy) * 1.4) return;
      sw.on = true; closePick(); sw.w.classList.add('swing');
      sw.w.insertAdjacentHTML('afterbegin', '<span class="swr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/></svg></span>');
      try { sw.w.setPointerCapture(e.pointerId); } catch (er) {}
    }
    const d = Math.max(0, dx), x = d < REP ? d : REP + (d - REP) * .25;
    sw.w.style.setProperty('--sx', x + 'px');
    const ic = sw.w.querySelector('.swr'); ic.style.opacity = Math.min(1, d / REP); ic.style.transform = `scale(${.5 + Math.min(1, d / REP) * .5})`;
    if (d >= REP && sw.dx < REP) navigator.vibrate?.(12);
    ic.classList.toggle('go', d >= REP); sw.dx = d;
  });
  const end = e => {
    if (!sw || e.pointerId !== sw.pid) return;
    const s0 = sw; sw = null; if (!s0.on) return;
    S.swiped = Date.now(); reset(s0.w);
    if (s0.dx >= REP && e.type === 'pointerup') startReply(s0.id);
  };
  $('msgs').addEventListener('pointerup', end); $('msgs').addEventListener('pointercancel', end);
}
$('msgs').onclick = async e => {
  if (S.swiped && Date.now() - S.swiped < 400) return;
  const w0 = e.target.closest('.mw');
  if (e.target.closest('.play')) { togglePlay(e.target.closest('.au')); return; }
  if (e.target.closest('.spd')) { S.auRate = { 1: 1.5, 1.5: 2, 2: 1 }[S.auRate || 1]; if (S.au) S.au.a.playbackRate = S.auRate; updAu(); return; }
  if (e.target.closest('.wvw')) { const b = e.target.closest('.au'); if (S.au?.path === b.dataset.path) seekAu(b, e.clientX); else togglePlay(b); return; }
  if (e.target.closest('.oncebtn')) { viewOnce(w0.dataset.id); return; }
  if (e.target.closest('.calbtn')) { openCal(w0.dataset.id); return; }
  const qt = e.target.closest('.quote'); if (qt) { closePick(); const o = $('msgs').querySelector(`.mw[data-id="${CSS.escape(qt.dataset.q)}"]`); if (o) { o.scrollIntoView({ behavior: 'smooth', block: 'center' }); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); } return; }
  const ib = e.target.closest('.ice'); if (ib) { $('cText').value = ib.textContent; autoGrow(); $('cText').focus(); return; }
  const pc = e.target.closest('[data-c]'); if (pc && w0) { closePick(); planAction(w0.dataset.id, pc.dataset.c, pc); return; }
  if (e.target.closest('.pic.ok img')) { closePick(); const img = e.target.closest('img'); showViewer(img.src, '', w0.dataset.id); return; }
  const rb = e.target.closest('.rx button');
  if (rb) { react(rb.closest('.mw').dataset.id, rb.dataset.e); return; }
  if (!e.target.closest('button,a')) { const w = e.target.closest('.mw'); if (w && e.target.closest('.msg,.plan')) { if (S.pickFor === w.dataset.id) closePick(); else openPick(w); } return; }
  const b = e.target.closest('.pb button'); if (!b) return;
  const id = b.closest('.plan').dataset.id; b.parentElement.querySelectorAll('button').forEach(x => x.disabled = true);
  try { await api.respondPlan(id, b.dataset.a === 'yes'); const m = S.msgs.find(x => x.id === id); if (m) m.plan = { ...m.plan, status: b.dataset.a === 'yes' ? 'accepted' : 'declined' }; renderMsgs(); }
  catch (err) { toast(errText(err)); renderMsgs(); }
};
$('cForm').onsubmit = async e => {
  e.preventDefault(); const t = $('cText').value.trim(); if (!t) return;
  $('cText').value = ''; autoGrow();
  const rep = S.reply; stopReply();
  try { const m = await api.send(S.chat.id, t, null, rep); upsertMsg(m); }
  catch (err) { $('cText').value = t; toast(errText(err)); }
};
$('cText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('cForm').requestSubmit(); } });
function autoGrow() { const t = $('cText'); t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; micMode(); }
$('cText').addEventListener('input', autoGrow);
function seenServer() { if (S.chat && document.visibilityState === 'visible' && S.screen === 'sChat') api.markSeen(S.chat.id).catch(() => {}); }
document.addEventListener('visibilitychange', seenServer);
function showTyping() { $('cTyping').hidden = false; clearTimeout(showTyping.t); showTyping.t = setTimeout(() => { $('cTyping').hidden = true; }, 3500); }
$('cText').addEventListener('input', () => { if (!S.typ || Date.now() - (S.typSent || 0) < 2500) return; S.typSent = Date.now(); S.typ.send(); });
function upsertMsg(m) {
  if (!S.chat || m.match_id !== S.chat.id) return;
  if (m.sender !== S.user.id) { $('cTyping').hidden = true; setTimeout(seenServer, 300); }
  const i = S.msgs.findIndex(x => x.id === m.id);
  if (i >= 0) S.msgs[i] = { ...m, reactions: m.reactions || S.msgs[i].reactions }; else S.msgs.push(m);
  renderMsgs(); markSeen(S.chat.id);
}
$('cBack').onclick = () => { cancelRec(); stopReply(); S.typ?.leave(); S.typ = null; $('cTyping').hidden = true; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} closePick(); closeViewer(); if (S.au) { S.au.a.pause(); S.au = null; } S.chat = null; renderList(); show('sList'); };
$('cMenu').onclick = () => openSheet('shChat');
function viewCard(o) { $('vCard').innerHTML = cardHTML(o); const c = $('vCard').querySelector('.card'); const b = document.createElement('div'); b.className = 'albbox'; c.appendChild(b); loadAlbums(b, o.id, false); }
$('cAv').onclick = $('oView').onclick = () => { const o = S.chat.other; closeSheets(); viewCard(o); show('sView'); Promise.all([api.kudosStats([o.id]).catch(() => ({})), api.leagueStats([o.id]).catch(() => ({})), api.partners([o.id]).catch(() => ({}))]).then(([k, l, pa]) => { S.kst = { ...(S.kst || {}), ...k }; S.lst = { ...(S.lst || {}), ...l }; S.partners = { ...(S.partners || {}), ...pa }; if (S.screen === 'sView') viewCard(o); }); };
$('vBack').onclick = () => show('sChat');
$('oUnmatch').onclick = async () => {
  if (!await confirmBox(`¿Deshacer el nexo con ${S.chat.other.name}?`, 'Desaparecerá la conversación para los dos.', 'Deshacer nexo')) return;
  try { await api.unmatch(S.chat.id); toast('Nexo deshecho'); S.chat = null; await loadMatches(); show('sList'); } catch (e) { toast(errText(e)); }
};
$('oBlock').onclick = async () => {
  if (!await confirmBox(`¿Bloquear a ${S.chat.other.name}?`, 'No volveréis a veros en Nexo ni podrá escribirte.', 'Bloquear')) return;
  await doBlock(S.chat.other.id);
};
async function doBlock(id) {
  try { await api.block(id); const m = S.matches.find(x => x.other.id === id); if (m) await api.unmatch(m.id).catch(() => {}); toast('Persona bloqueada'); S.chat = null; await loadMatches(); show('sList'); }
  catch (e) { toast(errText(e)); }
}
$('oReport').onclick = () => { $('rpText').value = ''; openSheet('shReport'); };
$('rpSend').onclick = async () => {
  const t = $('rpText').value.trim(); if (!t) { toast('Cuéntanos brevemente qué ha pasado'); return; }
  try { await api.report(S.chat.other.id, t); closeSheets(); toast('Gracias. Revisaremos la denuncia.'); if ($('rpBlock').checked) await doBlock(S.chat.other.id); }
  catch (e) { toast(errText(e)); }
};

// ---------- proponer plan ----------
function openPlan() {
  const o = S.chat.other, sp = Object.keys(o.sports || {}), com = compat(o).com;
  const list = [...new Set([...com, ...sp])];
  $('pTitle').textContent = `Proponer plan a ${o.name}`;
  chips('pSport', list, [0]); chips('pWhen', WHEN, [0]);
  $('pDate').min = ymd(new Date()); $('pDate').value = whenDate(0); $('pTime').value = '19:00'; $('pPlace').value = '';
  $('pMsg').value = `¿Te apetece ${(list[0] || 'quedar').toLowerCase()}?`;
  openSheet('shPlan');
}
const pad2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function whenDate(i) {
  const d = new Date(), wd = d.getDay();
  if (i === 1) d.setDate(d.getDate() + 1);
  if (i === 2 && wd !== 6 && wd !== 0) d.setDate(d.getDate() + 6 - wd);
  if (i === 3) d.setDate(d.getDate() + ((8 - wd) % 7 || 7));
  return ymd(d);
}
const fmtWhen = at => new Date(at).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') + ' · ' + at.slice(11, 16);
$('pWhen').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) $('pDate').value = whenDate(+b.dataset.i); });
$('pDate').addEventListener('input', () => $('pWhen').querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', $('pDate').value === whenDate(+c.dataset.i)); c.setAttribute('aria-pressed', c.classList.contains('on')); }));
$('pSend').onclick = async () => {
  const sp = [...$('pSport').querySelectorAll('.chip')], s = sp[picked('pSport')[0] ?? 0]?.textContent || 'Deporte';
  const at = `${$('pDate').value}T${$('pTime').value || '19:00'}`;
  if (!$('pDate').value) { toast('Elige el día del plan'); return; }
  if (new Date(at) < new Date(Date.now() - 5 * 60e3)) { toast('Esa hora ya ha pasado: elige una fecha futura'); return; }
  const plan = { sport: s, when: fmtWhen(at), at, at_utc: new Date(at).toISOString() }, place = $('pPlace').value.trim(); if (place) plan.place = place;
  $('pSend').disabled = true;
  try { const m = await api.send(S.chat.id, $('pMsg').value.trim(), plan); closeSheets(); if (S.screen !== 'sChat') show('sChat'); upsertMsg(m); toast(`Plan enviado a ${S.chat.other.name}`); }
  catch (e) { toast(errText(e)); }
  finally { $('pSend').disabled = false; }
};

// ---------- añadir al chat: plan, foto o audio ----------
$('cAdd').onclick = () => openSheet('shAdd');
$('adPlan').onclick = () => { closeSheets(); openPlan(); };
$('adImg').onclick = () => { closeSheets(); $('cFile').click(); };
$('cFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { S.imgDraft = await shrink(f, 1400, .82); $('imgPrev').src = URL.createObjectURL(S.imgDraft); openSheet('shImg'); }
  catch (err) { toast('No se ha podido leer esa imagen. Prueba con otra (JPG o PNG).'); }
};
$('imgSend').onclick = async () => {
  if (!S.imgDraft || !S.chat) return;
  $('imgSend').disabled = true; $('imgSend').textContent = 'Enviando…';
  try { const m = await api.sendMedia(S.chat.id, S.imgDraft, { type: 'image', once: true }); S.imgDraft = null; closeSheets(); upsertMsg(m); }
  catch (e) { toast(errText(e)); }
  finally { $('imgSend').disabled = false; $('imgSend').textContent = 'Enviar foto'; }
};

// grabar audio
// audios tipo WhatsApp: mantener pulsado el micro, soltar para enviar, deslizar a la izquierda para cancelar
// y deslizar hacia arriba para bloquear (sigue grabando sin mantener pulsado)
let rec = null;
const MIC_IC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const SEND_IC = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
function micMode() { const empty = !$('cText').value.trim(); $('cMic').hidden = !empty; $('cSend').hidden = empty; }
$('cText').addEventListener('input', micMode);
function cancelRec() { if (rec) { rec.cancel = true; stopRec(); } }
function stopRec() { if (rec) { clearInterval(rec.iv); if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); else if (!rec.mr) { rec = null; recUI(false); } } }
function recUI(on) {
  $('recBar').hidden = !on; $('cText').hidden = on; $('cAdd').hidden = on; $('cMic').classList.toggle('on', on); $('recBar').classList.remove('away', 'locked');
  $('cMic').style.transform = ''; $('recLock').hidden = !on; $('recLock').classList.remove('done'); $('recLock').style.transform = ''; $('recDel').hidden = true;
  $('recSlide').textContent = '‹ Desliza para cancelar'; $('cMic').innerHTML = MIC_IC; $('cMic').classList.remove('lockd');
  $('cMic').setAttribute('aria-label', 'Mantén pulsado para grabar un audio');
}
function lockRec() {
  if (!rec || rec.locked) return;
  rec.locked = true; rec.held = false;
  $('cMic').style.transform = ''; $('cMic').classList.remove('on'); $('cMic').classList.add('lockd'); $('cMic').innerHTML = SEND_IC; $('cMic').setAttribute('aria-label', 'Enviar audio');
  $('recLock').classList.add('done'); $('recLock').style.transform = ''; setTimeout(() => { $('recLock').hidden = true; }, 600);
  $('recBar').classList.remove('away'); $('recBar').classList.add('locked'); $('recSlide').textContent = 'Grabando…'; $('recDel').hidden = false;
  if (navigator.vibrate) navigator.vibrate(20);
}
$('recDel').onclick = () => { if (rec) { rec.cancel = 'slide'; stopRec(); } };
$('cMic').addEventListener('contextmenu', e => e.preventDefault());
$('cMic').addEventListener('pointerdown', async e => {
  if (e.button > 0) return;
  if (rec?.locked) { e.preventDefault(); stopRec(); return; }   // bloqueado: un toque envía
  if (rec) return;
  e.preventDefault();
  const r = { x0: e.clientX, y0: e.clientY, t0: Date.now(), held: true, id: e.pointerId };
  rec = r; try { $('cMic').setPointerCapture(e.pointerId); } catch (_) {}
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { rec = null; toast('Este navegador no permite grabar audio'); return; }
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) { rec = null; toast('Necesitamos permiso para usar el micrófono'); return; }
  if (rec !== r || !r.held) { st.getTracks().forEach(t => t.stop()); if (rec === r) rec = null; if (!r.cancel) toast('Mantén pulsado el micrófono mientras hablas'); return; }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(st, type ? { mimeType: type } : {}), chunks = [];
  r.mr = mr; r.t0 = Date.now();
  mr.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
  mr.onstop = async () => {
    st.getTracks().forEach(t => t.stop()); rec = null; recUI(false);
    if (r.cancel || !S.chat) { if (r.cancel === 'slide') toast('Audio cancelado'); return; }
    const dur = (Date.now() - r.t0) / 1000;
    if (dur < 1) { toast('Mantén pulsado el micrófono mientras hablas'); return; }
    const blob = new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] });
    try { const m = await api.sendMedia(S.chat.id, blob, { type: 'audio', dur: Math.round(dur) }); upsertMsg(m); }
    catch (err) { toast(errText(err)); }
  };
  r.iv = setInterval(() => { const sec = (Date.now() - r.t0) / 1000; $('recTime').textContent = fmtDur(sec); if (sec >= 120) stopRec(); }, 200);
  $('recTime').textContent = '0:00'; recUI(true); mr.start(250);
  if (navigator.vibrate) navigator.vibrate(30);
});
$('cMic').addEventListener('pointermove', e => {
  if (!rec || !rec.mr || rec.locked) return;
  const dx = Math.min(0, e.clientX - rec.x0), dy = Math.min(0, e.clientY - rec.y0);
  if (-dy > -dx) {   // hacia arriba: bloquear
    $('cMic').style.transform = `translateY(${Math.max(dy, -90)}px)`; $('recLock').style.transform = `translateY(${Math.max(dy, -90) * .5}px)`;
    $('recBar').classList.remove('away');
    if (dy < -80) lockRec();
  } else {           // hacia la izquierda: cancelar
    $('cMic').style.transform = `translateX(${Math.max(dx, -120)}px)`; $('recLock').style.transform = '';
    $('recBar').classList.toggle('away', dx < -60);
    if (dx < -100) { rec.cancel = 'slide'; rec.held = false; stopRec(); }
  }
});
const micUp = () => { if (!rec || rec.locked) return; rec.held = false; if (rec.mr) stopRec(); };
$('cMic').addEventListener('pointerup', micUp);
$('cMic').addEventListener('pointercancel', () => { if (rec && !rec.locked) { rec.cancel = true; rec.held = false; stopRec(); } });

// reproducir audios (ondas, avance y velocidad 1x · 1,5x · 2x)
const waveBars = path => { let h = 0; for (const c of String(path)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return Array.from({ length: 30 }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; return 22 + (h >>> 16) % 70 + (i % 7 === 3 ? 8 : 0); }); };
const blobCache = new Map();
async function audioBlob(path) {
  if (blobCache.has(path)) return blobCache.get(path);
  const u = await mediaSrc(path);
  const res = await fetch(u); if (!res.ok) throw new Error('no disponible');
  const o = URL.createObjectURL(await res.blob()); blobCache.set(path, o); return o;
}
async function togglePlay(b) {
  const path = b.dataset.path;
  if (S.au && S.au.path === path) { if (S.au.a.paused) S.au.a.play(); else S.au.a.pause(); return; }
  if (S.au) S.au.a.pause();
  b.classList.add('loading');
  // se descarga entero antes de sonar: así no se corta ni va a tirones
  let u; try { u = await audioBlob(path); } catch (e) { b.classList.remove('loading'); toast('Este audio ya no está disponible'); return; }
  b.classList.remove('loading');
  const a = new Audio(); a.preload = 'auto'; a.src = u; a.playbackRate = S.auRate || 1; S.au = { a, path, dur: +b.dataset.dur || 0 };
  a.onpause = updAu; a.onplay = () => { cancelAnimationFrame(S.auRaf); const tick = () => { updAu(); if (S.au?.a === a && !a.paused) S.auRaf = requestAnimationFrame(tick); }; tick(); };
  a.onended = () => { a.pause(); a.currentTime = 0; updAu(); };
  a.play().catch(() => toast('No se ha podido reproducir el audio'));
}
function seekAu(b, x) {
  if (!S.au || S.au.path !== b.dataset.path) return;
  const w = b.querySelector('.wv').getBoundingClientRect(), a = S.au.a, d = isFinite(a.duration) && a.duration > 0 ? a.duration : S.au.dur;
  if (d) { a.currentTime = Math.max(0, Math.min(.999, (x - w.left) / w.width)) * d; updAu(); }
}
function updAu() {
  document.querySelectorAll('#msgs .au').forEach(b => {
    const on = S.au && S.au.path === b.dataset.path, a = on && S.au.a, d = on && (isFinite(a.duration) && a.duration > 0 ? a.duration : S.au.dur);
    const pr = on && d ? Math.min(1, a.currentTime / d) : 0, bars = b.querySelectorAll('.wv i');
    b.classList.toggle('playing', !!(on && !a.paused));
    bars.forEach((x, i) => x.classList.toggle('p', i / bars.length < pr));
    b.querySelector('.knob').style.left = (pr * 100) + '%';
    b.querySelector('.dur').textContent = fmtDur(on && a.currentTime > 0 ? a.currentTime : +b.dataset.dur);
    b.querySelector('.spd').textContent = (S.auRate || 1).toString().replace('.', ',') + 'x';
  });
}
// ver fotos en grande (y "ver una vez")
function showViewer(src, note, id, onClose) {
  $('vwImg').src = src; $('vwNote').textContent = note || ''; $('viewer').hidden = false; S.vw = { id, onClose };
  const m = S.msgs.find(x => x.id === id), mineE = m && (m.reactions || []).find(r => r.user_id === S.user.id)?.emoji;
  $('vwRx').innerHTML = id ? EMOJIS.map(e => `<button type="button" data-e="${e}" class="${e === mineE ? 'on' : ''}" aria-label="Reaccionar con ${e}">${e}</button>`).join('') : '';
}
function closeViewer() { if ($('viewer').hidden) return; $('viewer').hidden = true; $('vwImg').removeAttribute('src'); const f = S.vw?.onClose; S.vw = null; if (f) f(); }
$('vwClose').onclick = closeViewer;
$('vwRx').onclick = e => { const b = e.target.closest('button'); if (!b || !S.vw?.id) return; react(S.vw.id, b.dataset.e); $('vwRx').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b && !x.classList.contains('on'))); };
addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });
async function viewOnce(id) {
  const m = S.msgs.find(x => x.id === id); if (!m || m.media.opened) return;
  if (!await confirmBox('Foto de ver una vez', 'Solo podrás verla ahora. Cuando la cierres, desaparecerá para siempre.', 'Ver foto', true)) return;
  try {
    const u = await api.openOnce(m), path = m.media.path;
    m.media = { ...m.media, opened: true }; renderMsgs(true);
    showViewer(u, 'Ver una vez · al cerrar desaparecerá', id, () => api.removeMedia(path).catch(() => {}));
  } catch (e) { toast(errText(e)); }
}

// añadir un plan al calendario del móvil
function calData(id) {
  const m = S.msgs.find(x => x.id === id); if (!m?.plan?.at) return null;
  const p = m.plan, s = new Date(p.at), e = new Date(s.getTime() + 90 * 60e3);
  const f = d => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
  return { title: `${p.sport} con ${S.chat.other.name}`, start: f(s), end: f(e), place: p.place || '', desc: `Plan de Nexo con ${S.chat.other.name}.${m.body ? ' ' + m.body : ''}`, id };
}
function openCal(id) { const c = calData(id); if (!c) return; S.cal = c; $('calTxt').textContent = `${c.title} · ${S.msgs.find(x => x.id === id).plan.when}${c.place ? ' · ' + c.place : ''}`; openSheet('shCal'); }
const icsEsc = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
$('calIcs').onclick = () => {
  const c = S.cal; if (!c) return;
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nexo//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${c.id}@nexo`, `DTSTAMP:${now}`, `DTSTART:${c.start}`, `DTEND:${c.end}`,
    `SUMMARY:${icsEsc(c.title)}`, ...(c.place ? [`LOCATION:${icsEsc(c.place)}`] : []), `DESCRIPTION:${icsEsc(c.desc)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(c.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'plan-nexo.ics'; document.body.appendChild(a); a.click(); a.remove(); closeSheets();
};
$('calGoogle').onclick = () => {
  const c = S.cal; if (!c) return;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: c.title, dates: `${c.start}/${c.end}`, details: c.desc, location: c.place });
  window.open('https://calendar.google.com/calendar/render?' + q, '_blank', 'noopener'); closeSheets();
};

// ---------- app instalable y avisos al móvil ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol !== 'file:';
let installEvt = null;
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('../sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'open') { try { history.replaceState(null, '', new URL(e.data.url).hash); } catch (_) {} openFromHash(); } });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
addEventListener('appinstalled', () => { installEvt = null; renderInstall(); toast('¡Nexo instalado! Ya lo tienes en tu pantalla de inicio'); });
function renderInstall() { $('meInstall').hidden = standalone(); }
$('meInstall').onclick = async () => {
  if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r?.outcome === 'accepted') installEvt = null; return; }
  const steps = isIOS
    ? ['Abre Nexo en <b>Safari</b> (en otros navegadores de iPhone no se puede).', 'Toca el botón <b>Compartir</b> <span class="kbd">⎋↑</span> de la barra de abajo.', 'Elige <b>«Añadir a pantalla de inicio»</b> y pulsa <b>Añadir</b>.']
    : /android/i.test(navigator.userAgent)
      ? ['Abre el menú <b>⋮</b> del navegador (arriba a la derecha).', 'Toca <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.', 'Confirma con <b>Instalar</b>.']
      : ['En Chrome o Edge, pulsa el icono de <b>instalar</b> en la barra de direcciones (una pantalla con una flecha).', 'O abre el menú <b>⋮</b> y elige <b>«Instalar Nexo»</b>.', 'Para tenerla en el móvil, abre esta misma web desde el móvil.'];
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
    if (isIOS && !standalone()) { toast('En iPhone, primero instala Nexo en tu pantalla de inicio y ábrelo desde ahí'); $('meInstall').click(); }
    else toast('Este navegador no permite avisos. Prueba con Chrome, Edge, Firefox o Safari.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(perm === 'denied' ? 'Los avisos están bloqueados. Actívalos para Nexo en los ajustes del navegador.' : 'No se han activado los avisos'); return; }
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
// al entrar, si aún no tienes avisos, te lo pedimos una vez (y como mucho una vez por semana si dices «Ahora no»)
async function maybePushAsk() {
  if (!S.user || api.mode === 'demo') return;
  // permiso dado pero el móvil perdió la suscripción (pasa en iPhone): se renueva sola, sin preguntar
  if (pushOK() && Notification.permission === 'granted') { if (!(await currentSub().catch(() => null))) await pushOn(true); return; }
  if (tourI >= 0 || document.querySelector('.sheet.show') || S.screen === 'sChat') return;
  if (Date.now() - (+localStorage.getItem('nexo-pushask') || 0) < 7 * 864e5) return;
  const ios = isIOS && !standalone();
  if (!ios && (!pushOK() || Notification.permission !== 'default')) return;
  $('psTxt').textContent = ios ? 'En iPhone los avisos llegan cuando Nexo está instalada en tu pantalla de inicio. Te enseñamos cómo en un momento.' : 'Te avisamos al móvil de mensajes nuevos, nexos y quedadas aunque tengas Nexo cerrado.';
  $('psYes').textContent = ios ? 'Instalar Nexo' : 'Activar avisos';
  $('shPush').classList.add('show'); $('shade').classList.add('show');
}
$('psYes').onclick = () => { localStorage.setItem('nexo-pushask', Date.now()); closeSheets(); pushOn().then(refreshPush); };
$('psNo').onclick = () => { localStorage.setItem('nexo-pushask', Date.now()); closeSheets(); toast('Puedes activarlos cuando quieras en Ajustes ⚙️'); };
$('pbX').onclick = () => { localStorage.setItem('nexo-pushban', 'no'); $('pushBan').hidden = true; };
// ---------- álbumes por deporte (fotos de quedadas) ----------
function albumsHTML(list, mine) {
  const by = {}; list.forEach(f => (by[f.sport] = by[f.sport] || []).push(f));
  const keys = Object.keys(by);
  if (!keys.length && !mine) return '';
  return `<div class="albs">${mine ? '<button type="button" class="alb add" data-add="1"><span class="ring"><span class="plus">+</span></span><small>Nueva</small></button>' : ''}${keys.map(k => { const t = toneOf(k); return `<button type="button" class="alb" data-sp="${esc(k)}" style="--t1:${t[1]};--t2:${t[2]}" aria-label="Álbum de ${esc(k)}: ${by[k].length} fotos"><span class="ring"><img alt="" src="${esc(api.photoUrl(by[k][0].path))}"></span><small>${esc(k)}</small></button>`; }).join('')}</div>${mine && !keys.length ? '<p class="albhint">Sube fotos de las quedadas a las que vayas y crea tus álbumes por deporte.</p>' : ''}`;
}
async function loadAlbums(box, userId, mine) {
  if (!box || !userId) return;
  let list; try { list = await api.qPhotos(userId); } catch (e) { box.innerHTML = ''; return; }   // si el servidor aún no tiene álbumes, no se muestra nada
  box.innerHTML = albumsHTML(list, mine);
  box.onclick = e => { const b = e.target.closest('.alb'); if (!b) return; e.stopPropagation(); if (b.dataset.add) { openAddPhoto(); return; } openStory(list.filter(f => f.sport === b.dataset.sp), 0, () => loadAlbums(box, userId, mine)); };
}
function wentToQ() { const q = S.q, m = S.qmem.find(x => x.user_id === S.user.id); return !!(q && m && (m.checked_in || (q.status === 'done' && !m.absent))); }
async function loadQPh() { const id = S.q?.id; if (!id) return; try { const l = await api.qPhotosOfQ(id); if (S.q?.id === id) { S.qph = l; renderQPh(); } } catch (e) {} }
function renderQPh() {
  const q = S.q, went = wentToQ(), l = S.qph || [];
  if (!q || q.status === 'cancelled' || (!went && !l.length)) { $('qPh').innerHTML = ''; return; }
  $('qPh').innerHTML = `<h5 class="qct">Fotos de la quedada${l.length ? ` · ${l.length}` : ''}</h5><div class="qphg">${l.map((f, i) => `<button type="button" data-i="${i}" aria-label="Foto de ${esc(f.name)}"><img alt="" loading="lazy" src="${esc(api.photoUrl(f.path))}"></button>`).join('')}${went ? '<button type="button" class="qphadd" id="qPhAdd" aria-label="Añadir foto"><span>+</span><small>Añadir</small></button>' : ''}</div>`;
  $('qPh').onclick = e => { if (e.target.closest('#qPhAdd')) { pickAlbFile(q.id); return; } const b = e.target.closest('[data-i]'); if (b) openStory(l, +b.dataset.i, loadQPh); };
}
async function openAddPhoto() {
  $('albList').innerHTML = '<div class="spin"></div>'; openSheet('shAlb');
  let l = []; try { l = await api.myAttended(); } catch (e) { $('albList').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; return; }
  // mismo deporte, sitio y día = una sola fila (la foto acaba en el mismo álbum)
  const byKey = new Map();
  for (const q of l) { const d = new Date(q.at_utc), k = [q.sport.toLowerCase(), (q.place || '').trim().toLowerCase(), d.toDateString()].join('|'); const g = byKey.get(k); if (g) g.photos += q.photos || 0; else byKey.set(k, { ...q, photos: q.photos || 0 }); }
  l = [...byKey.values()];
  $('albList').innerHTML = l.length ? l.map(q => { const t = toneOf(q.sport); return `<button type="button" class="albq" data-q="${esc(q.id)}" style="--t1:${t[1]};--t2:${t[2]}"><span class="dt"></span><span><b>${esc(q.sport)} · ${esc(q.place)}</b><small>${new Date(q.at_utc).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · ${new Date(q.at_utc).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${q.photos ? ` · ${q.photos} foto${q.photos > 1 ? 's' : ''}` : ''}</small></span><span class="go">📸</span></button>`; }).join('')
    : '<p class="qinfo">Aún no has ido a ninguna quedada. Cuando vayas a una (y escanees el QR al llegar), podrás subir aquí tus fotos.</p>';
  $('albList').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { closeSheets(); pickAlbFile(b.dataset.q); } };
}
let albQ = null;
function pickAlbFile(qid) { albQ = qid; $('albFile').value = ''; $('albFile').click(); }
$('albFile').onchange = async () => {
  const f = $('albFile').files[0], qid = albQ; if (!f || !qid) return;
  toast('Subiendo foto…');
  try {
    const blob = await shrink(f, 1400, .85); await api.addQPhoto(qid, blob);
    toast('📸 Foto añadida a tu álbum'); renderMe(); if (S.q?.id === qid) loadQPh();
  } catch (e) {
    if (/LIMITE_FOTOS/.test(e.message)) { if (isPlus(S.me)) toast('Ya tienes 30 fotos de este deporte. Borra alguna para subir más'); else openPlus('Ya tienes 10 fotos de este deporte. Con Nexo Plus guardas hasta 30.'); }
    else toast(errText(e));
  }
};
// visor de fotos a pantalla completa (tipo historias)
const ST = { list: [], i: 0, done: null };
function openStory(list, i, onChange) {
  if (!list.length) return; ST.list = list; ST.i = i; ST.done = onChange;
  $('stBars').innerHTML = list.map(() => '<i><b></b></i>').join(''); $('story').hidden = false; $('stOpts').hidden = true; stShow();
}
function stShow() {
  const f = ST.list[ST.i]; if (!f) { closeStory(); return; }
  $('stImg').src = api.photoUrl(f.path); $('stImg').alt = `Foto de ${f.sport} de ${f.name}`;
  $('stWho').textContent = f.mine ? 'Tú' : f.name;
  $('stMeta').textContent = [f.sport, f.place, f.at_utc && new Date(f.at_utc).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ');
  [...$('stBars').children].forEach((b, k) => { b.className = k < ST.i ? 'seen' : k === ST.i ? 'on' : ''; });
  const bar = $('stBars').children[ST.i]?.firstElementChild; if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
}
function stGo(d) { const n = ST.i + d; if (n < 0) { ST.i = 0; stShow(); return; } if (n >= ST.list.length) { closeStory(); return; } ST.i = n; stShow(); }
function closeStory() { $('story').hidden = true; $('stImg').src = ''; $('story').classList.remove('paused'); }
$('stBars').addEventListener('animationend', () => { if (!$('story').hidden) stGo(1); });
$('stPrev').onclick = () => stGo(-1); $('stNext').onclick = () => stGo(1); $('stX').onclick = closeStory;
$('stMenu').onclick = () => {
  const f = ST.list[ST.i], o = $('stOpts');
  if (!o.hidden) { o.hidden = true; $('story').classList.remove('paused'); return; }
  o.innerHTML = (f.mine ? '<button type="button" data-a="del" class="danger">🗑️ Borrar foto</button>' : '') + (!f.mine && f.can_remove ? '<button type="button" data-a="del" class="danger">🙈 Quitar foto (salgo yo)</button>' : '') + (!f.mine ? '<button type="button" data-a="rep">🚩 Denunciar foto</button>' : '') + '<button type="button" data-a="x">Cancelar</button>';
  o.hidden = false; $('story').classList.add('paused');
};
$('stOpts').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const f = ST.list[ST.i];
  $('stOpts').hidden = true;
  if (b.dataset.a === 'x') { $('story').classList.remove('paused'); return; }
  try {
    if (b.dataset.a === 'del') { await api.delQPhoto(f.id); toast(f.mine ? 'Foto borrada' : 'Foto quitada'); ST.list.splice(ST.i, 1); if (!ST.list.length) closeStory(); else { $('stBars').lastElementChild.remove(); if (ST.i >= ST.list.length) ST.i = ST.list.length - 1; stShow(); } ST.done?.(); }
    else { await api.reportQPhoto(f.id, ''); toast('Gracias. La revisaremos lo antes posible'); }
  } catch (err) { toast(errText(err)); }
  $('story').classList.remove('paused');
};
addEventListener('keydown', e => { if ($('story').hidden) return; if (e.key === 'Escape') closeStory(); else if (e.key === 'ArrowRight') stGo(1); else if (e.key === 'ArrowLeft') stGo(-1); });

// ---------- guía interactiva (primera vez) ----------
const TOUR = [
  { t: '¡Te damos la bienvenida a Nexo! 👋', x: 'Te enseñamos lo básico en menos de un minuto. Puedes saltarla cuando quieras.', b: 'Empezar' },
  { el: '#deck', t: 'Personas compatibles', x: 'Aquí salen perfiles que encajan contigo. La etiqueta y las rayas dicen cuánto encajáis, y debajo ves por qué: deporte, nivel, horario y cercanía.' },
  { el: '#dYes', t: '¿Te interesa? ✓', x: 'Pulsa aquí o desliza la tarjeta a la derecha. Si la otra persona también dice que sí, ¡hay nexo!' },
  { el: '#dNo', t: '¿No encaja? ✕', x: 'Pulsa aquí o desliza a la izquierda y pasas al siguiente perfil.' },
  { el: '#dSuper', t: 'Súper nexo ⚡', x: 'Para destacar: esa persona te verá antes que al resto. Tienes 1 al día gratis.' },
  { el: '#dFilter', t: 'Filtros', x: 'Elige distancia, edad, nivel, horarios… y verás solo a quien buscas.' },
  { el: '.tabbar [data-t="sQd"]', t: 'Quedadas', x: 'Planes abiertos cerca de ti. Apúntate a uno o crea el tuyo con hora, sitio y plazas.' },
  { el: '.tabbar [data-t="sLiga"]', t: 'La Liga 🏆', x: 'Cada mes sumas puntos por las quedadas a las que vas de verdad. ¡A por el primer puesto!' },
  { el: '.tabbar [data-t="sList"]', t: 'Nexos', x: 'Aquí tienes tus chats: mensajes, audios, fotos y planes.' },
  { el: '.tabbar [data-t="sMe"]', t: 'Tu perfil', x: 'Tus fotos por deporte y tus logros. En la rueda de arriba tienes los ajustes: editar perfil, apariencia, avisos y más.', b: '¡A moverse!' }];
let tourI = -1;
function startTour() { if (S.screen !== 'sDisc') show('sDisc'); closeSheets(); tourI = 0; $('tour').hidden = false; $('tDots').innerHTML = TOUR.map(() => '<i></i>').join(''); tourStep(); $('tNext').focus(); }
function maybeTour() { if (!localStorage.getItem('nexo-tour-v1')) setTimeout(() => { if (S.screen === 'sDisc' && tourI < 0) startTour(); }, 1100); else setTimeout(maybePushAsk, 2500); }
function endTour() { tourI = -1; $('tour').hidden = true; localStorage.setItem('nexo-tour-v1', '1'); setTimeout(maybePushAsk, 700); }
function tourStep() {
  const st = TOUR[tourI], ph = $('phone').getBoundingClientRect(), el = st.el && document.querySelector(st.el), spot = $('tSpot'), card = $('tCard');
  $('tTitle').textContent = st.t; $('tText').textContent = st.x; $('tNext').textContent = st.b || 'Siguiente';
  $('tStep').textContent = tourI ? `${tourI} de ${TOUR.length - 1}` : '';
  $('tSkip').hidden = tourI === TOUR.length - 1;
  [...$('tDots').children].forEach((d, k) => d.classList.toggle('on', k === tourI));
  card.classList.remove('tin'); void card.offsetWidth; card.classList.add('tin');
  if (!el) { spot.className = 'tspot none'; card.style.top = ''; card.style.bottom = ''; card.className = 'tcard mid tin'; return; }
  const r = el.getBoundingClientRect(), pad = 8, x = r.left - ph.left - pad, y = r.top - ph.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
  const round = el.matches('#dYes,#dNo,#dSuper,#dFilter,#dUndo');
  spot.className = 'tspot' + (round ? ' round' : '');
  Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const below = y + h / 2 < ph.height / 2;
  card.className = 'tcard tin';
  const ch = card.offsetHeight, room = Math.max(16, ph.height - ch - 16);
  if (below) { card.style.top = Math.max(16, Math.min(y + h + 14, room)) + 'px'; card.style.bottom = ''; }
  else { card.style.bottom = Math.max(16, Math.min(ph.height - y + 14, room)) + 'px'; card.style.top = ''; }
}
$('tNext').onclick = () => { if (tourI >= TOUR.length - 1) { endTour(); toast('¡Listo! Ya sabes moverte por Nexo'); return; } tourI++; tourStep(); };
$('tSkip').onclick = endTour;
$('meTour').onclick = startTour;
addEventListener('resize', () => { if (tourI >= 0) tourStep(); });
addEventListener('keydown', e => { if (tourI < 0) return; if (e.key === 'Escape') endTour(); else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); $('tNext').click(); } });

function openFromHash() {
  const cq = location.hash.match(/cqr=([0-9a-z-]+)\.([0-9a-z]+)/i); if (cq && S.user) { coCheckIn(cq[1], cq[2]); return; }
  if (/^#coach\b/.test(location.hash) && S.user) { try { history.replaceState(null, '', location.pathname); } catch (e) {} openCoach(); return; }
  const qr = location.hash.match(/qr=([0-9a-z-]+)\.([0-9a-z]+)/i); if (qr && S.user) { qrCheckIn(qr[1], qr[2]); return; }
  const pl = (location.hash.match(/plus=(ok|no|fin)/) || [])[1]; if (pl) { plusReturn(pl); return; }
  const inv = (location.hash.match(/inv=([0-9a-z]+)/i) || [])[1]; if (inv && S.user) { openInvite(inv); return; }
  if (S.user && pendingInvite()) return;
  if (/^#admin\b/.test(location.hash) && S.user) { try { history.replaceState(null, '', location.pathname); } catch (e) {} checkAdmin().then(() => { if (S.isAdmin) { show('sSet'); openAdmin(); loadAdmPh(); loadAdmEv(); loadAdmCo(); } }); return; }
  if (/^#eventos\b/.test(location.hash) && S.user) { try { history.replaceState(null, '', location.pathname); } catch (e) {} S.qf = 3; show('sQd'); loadQd(); return; }
  const qid = (location.hash.match(/q=([0-9a-z-]+)/i) || [])[1]; if (qid && S.user) { openQ(qid); return; }
  const id = (location.hash.match(/chat=([0-9a-z-]+)/i) || [])[1]; if (!id || !S.user) return;
  const m = S.matches.find(x => x.id === id);
  if (m) { if (!(S.screen === 'sChat' && S.chat?.id === id)) openChat(m); }
  else loadMatches().then(() => { const m2 = S.matches.find(x => x.id === id); if (m2) openChat(m2); });
}

// un enlace de Nexo abierto con la app ya en marcha (invitación, quedada, chat)
window.addEventListener('hashchange', () => {
  const inv = (location.hash.match(/inv=([0-9a-z]+)/i) || [])[1];
  if (inv && !S.user) { openInvite(inv); return; }
  if (S.user && S.me) openFromHash();
});

// ---------- tiempo real ----------
let unsub = null;
function startLive() {
  stopLive();
  unsub = api.subscribe(m => {
    if (!m || !m.match_id) return;
    if (S.chat && m.match_id === S.chat.id) upsertMsg(m);
    const mt = S.matches.find(x => x.id === m.match_id);
    if (mt) {
      const isNew = !S.notified.has(m.id) && (!mt.last || mt.last.id !== m.id) && Date.now() - new Date(m.created_at) < 120e3;
      if (isNew && m.sender !== S.user.id) (mt.inbox = mt.inbox || []).push(m.created_at);
      mt.last = m; renderList();
      const here = S.screen === 'sChat' && S.chat?.id === m.match_id && document.visibilityState === 'visible';
      if (isNew && m.sender !== S.user.id && !here) { S.notified.add(m.id); notify(mt.other, mt.other.name, msgPreview(m), () => openChat(mt)); }
    }
    else loadMatches();
  }, async p => {
    if (p?.eventType === 'UPDATE' && p.new?.id) {
      const so = p.new.user_a === S.user.id ? p.new.seen_b : p.new.seen_a, mt = S.matches.find(x => x.id === p.new.id);
      if (mt) mt.seenOther = so;
      if (S.chat?.id === p.new.id) { S.chat.seenOther = so; if (S.screen === 'sChat') renderMsgs(true); }
      return;
    }
    const before = new Set(S.matches.map(m => m.id)); await loadMatches();
    const fresh = S.matches.find(m => !before.has(m.id));
    if (fresh && S.screen !== 'sMatch') notify(fresh.other, '¡Nuevo nexo! 🎉', `${fresh.other.name} y tú hacéis nexo. Escríbele o propón un plan.`, () => openChat(fresh));
    if (S.chat && !S.matches.some(m => m.id === S.chat.id)) { S.chat = null; show('sList'); toast('Este nexo se ha deshecho'); }
  }, r => { if (r && r.message_id && S.chat) applyReaction(r); }, (kind, x) => onQEvent(kind, x));
}
function stopLive() { if (unsub) { unsub(); unsub = null; } }

// ---------- mi perfil ----------
function renderMe() {
  $('meYear').style.display = new Date().getMonth() === 11 ? '' : 'none'; // «Tu año» solo en diciembre
  const p = S.me; if (!p) return;
  avatar($('meAv'), p); $('meName').innerHTML = `${esc(p.name)}, ${esc(p.age)}${vbadge(p)}${plusTag(p)}`; $('meLoc').textContent = p.city + (p.zone ? ' · ' + p.zone : '');
  $('meTags').innerHTML = sportsOrdered(p).map(sportTag).join('');
  $('meBio').textContent = p.bio || '';
  renderToday(); renderAch(); renderVerify(); renderPlusBtn(); loadAlbums($('meAlb'), S.user.id, true);
  api.myLeague().then(x => {
    const d = x?.done || 0, l = lvlOf(d);
    $('meLvl').innerHTML = `<div class="lvh"><span>${G('Nivel de jugadora', 'Nivel de jugador', 'Tu nivel en Nexo')}</span><small>${d === 1 ? '1 quedada hecha' : d + ' quedadas hechas'}</small></div>
      <ol class="lvsteps">${LEVELS.map(([, m], i) => `<li class="${i < l.i ? 'done' : i === l.i ? 'now' : ''}"><i></i><b>${G(...LVN[i])}</b><small>${m ? m + '+' : 'Inicio'}</small></li>`).join('')}</ol>
      <p class="lvnext">${l.next ? `${l.need === 1 ? 'Te falta <b>1 quedada</b>' : `Te faltan <b>${l.need} quedadas</b>`} para ser <b>${l.next}</b>` : 'Has llegado al nivel máximo'}</p>`;
  }).catch(() => {});
  $('dPlus').style.visibility = isPlus(p) ? 'visible' : 'hidden';   // solo se ve si tienes Plus
}
function renderToday() {
  const on = isAvail(S.me); $('meToday').classList.toggle('on', on); $('meToday').setAttribute('aria-pressed', on);
  $('meTodayTxt').textContent = on ? 'Activado hasta medianoche: apareces antes en Descubrir' : isPlus(S.me) ? 'Actívalo y aparecerás antes en Descubrir hasta medianoche' : `Nexo Plus · actívalo y sal ${G('la primera', 'el primero', 'antes que nadie')} en Descubrir hoy`;
}
$('meToday').onclick = async () => {
  const on = !isAvail(S.me), t = new Date(); t.setHours(23, 59, 0, 0);
  if (on && !isPlus(S.me)) { openPlus('Activa «Hoy quiero entrenar» y aparece primero en Descubrir con el 🟢: es de Nexo Plus.'); return; }
  try { const p = await api.setAvailable(on ? t.toISOString() : null); S.me = { ...S.me, available_until: p?.available_until ?? (on ? t.toISOString() : null) }; renderToday(); toast(on ? '🟢 ¡A entrenar! Hoy apareces antes en Descubrir' : 'Modo "hoy quiero entrenar" desactivado'); }
  catch (e) { toast(errText(e)); }
};
// logros (se calculan con los datos de la liga)
const ACH = [
  ['🎯', 'Primera quedada', 'Haz tu primera quedada', x => x.done >= 1, x => [x.done, 1]],
  ['🔁', 'Habitual', '5 quedadas hechas', x => x.done >= 5, x => [x.done, 5]],
  ['⚡', 'Imparable', '10 quedadas hechas', x => x.done >= 10, x => [x.done, 10]],
  ['👑', 'Leyenda', '25 quedadas hechas', x => x.done >= 25, x => [x.done, 25]],
  ['🔥', 'Constancia', '4 semanas seguidas quedando', x => x.streak >= 4, x => [x.streak, 4]],
  ['🤝', 'Palabra de honor', '5 quedadas sin fallar nunca', x => x.done >= 5 && !x.flaky, x => [x.flaky ? 0 : x.done, 5]],
  ['🧩', 'Polideportivo', '3 deportes en tu perfil', () => Object.keys(S.me?.sports || {}).length >= 3, () => [Object.keys(S.me?.sports || {}).length, 3]],
  ['🏆', 'Podio', 'Acaba un mes en el top 3 de tu ciudad', x => (x.badges || []).length > 0, x => [(x.badges || []).length, 1]]
];
async function renderAch() {
  let x = { done: 0, flaky: 0, streak: 0, badges: [] };
  try { x = { ...x, ...(await api.myLeague()) }; } catch (e) {}
  const got = ACH.filter(a => a[3](x)).length;
  $('meAch').innerHTML = `<h5 class="lgh">Logros · ${got}/${ACH.length}</h5><div class="achg">${ACH.map(a => { const ok = a[3](x), [v, t] = a[4](x); return `<div class="ach${ok ? ' ok' : ''}" title="${esc(a[2])}"><span>${a[0]}</span><b>${esc(a[1])}</b><small>${ok ? '¡Conseguido!' : `${Math.min(v, t)}/${t} · ${esc(a[2])}`}</small></div>`; }).join('')}</div>`;
}
$('meSet').onclick = () => { renderMe(); show('sSet'); };
$('setBack').onclick = () => { renderMe(); show('sMe'); };
$('meEdit').onclick = () => { S.sel = []; openEdit(); };
$('meSports').onclick = () => { S.sel = Object.keys(S.me.sports || {}); $('spSearch').value = ''; renderBubbles(); show('sSports'); };
async function openBlocks() {
  $('blkList').innerHTML = '<div class="spin" style="border-color:#dbe9f2;border-top-color:var(--ink)"></div>'; openSheet('shBlocks');
  let list = [];
  try { list = await api.myBlocks(); } catch (e) { toast(errText(e)); }
  $('blkList').innerHTML = list.length ? list.map(p => `<div class="blk" data-id="${esc(p.id)}"><span class="av"></span><b>${esc(p.name)}</b><button type="button">Desbloquear</button></div>`).join('') : '<p>No has bloqueado a nadie.</p>';
  $('blkList').querySelectorAll('.blk').forEach(r => avatar(r.querySelector('.av'), list.find(p => p.id === r.dataset.id)));
  $('blkList').onclick = async e => {
    const r = e.target.closest('.blk'); if (!r || !e.target.closest('button')) return;
    const p = list.find(x => x.id === r.dataset.id);
    if (!await confirmBox(`¿Desbloquear a ${p.name}?`, 'Podréis volver a veros en Descubrir. El nexo y la conversación anteriores no se recuperan.', 'Desbloquear')) { openBlocks(); return; }
    try { await api.unblock(p.id); toast(`Has desbloqueado a ${p.name}`); loadDeck(); } catch (err) { toast(errText(err)); }
    openBlocks();
  };
}
$('meBlocks').onclick = openBlocks;
$('meOut').onclick = async () => { await pushOff(true); await api.signOut(); S.user = null; S.me = null; stopLive(); show('sAuth'); };
$('meDel').onclick = async () => {
  if (!await confirmBox('¿Borrar tu cuenta?', 'Se borrarán tu perfil, tus fotos, tus nexos y tus mensajes. No se puede deshacer.', 'Borrar para siempre')) return;
  await pushOff(true);
  try { await api.deleteAccount(); }
  catch (e) { if (!api.stillHere || await api.stillHere()) { toast(errText(e)); return; } try { await api.signOut(); } catch (e2) {} }
  S.user = null; S.me = null; stopLive();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  show('sAuth'); toast('Tu cuenta se ha borrado correctamente');
};

// ---------- quedadas de grupo ----------
const QF = ['Todas', 'Mi ciudad', 'Mis quedadas', 'Eventos'];
const SLOTS = [2, 3, 4, 5, 6, 8, 10, 12];
const DURS = [30, 45, 60, 90, 120, 180];
const durTxt = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
S.qd = []; S.qf = 0; S.q = null; S.qmsgs = []; S.qmem = []; S.qph = [];
const qTone = q => toneOf(q.sport);
const sameCity = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
async function loadQd() {
  if (!S.qd.length) $('qdList').innerHTML = '<div class="spin" style="margin-top:40px"></div>';
  try { S.qd = await api.quedadas(); } catch (e) { S.qd = []; toast(errText(e)); }
  renderQd();
}
function qCard(q) {
  const [, a1, a2, dp] = qTone(q), full = q.members >= q.slots, past = new Date(q.at_utc) <= Date.now();
  const badge = q.flash && q.status === 'open' && !past && !q.mine ? '<em class="flash">Relámpago</em>' : q.status === 'cancelled' ? '<em class="no">Cancelada</em>' : q.status === 'done' ? '<em>Hecha</em>' : q.hosting ? '<em class="you">Organizas</em>' : q.mine ? '<em class="ok">Apuntada ✓</em>' : past ? '<em>En curso</em>' : full ? '<em class="no">Completa</em>' : '';
  return `<button class="qc${q.flash && q.status === 'open' && !past ? ' isflash' : ''}" data-id="${esc(q.id)}" style="--t1:${a1};--t2:${a2};--t3:${dp}"><span class="qs">${esc(q.sport)}</span>${badge}
    <b>${esc(q.when_label)}${q.duration_min ? ` · ⏱ ${durTxt(q.duration_min)}` : ''}</b>${q.series_id ? '<span class="qwk">🔁 Cada semana</span>' : ''}${q.private ? '<span class="qwk priv">🔒 Privada</span>' : ''}<small>📍 ${esc(q.place)}${sameCity(q.city, S.me?.city) ? '' : ' · ' + esc(q.city)}</small>${q.status === 'open' ? wxSpan(q.city, q.at_utc) : ''}
    <span class="qf"><span>${esc(q.host_name)}${q.host_verified ? VB : ''} organiza${q.level != null ? ' · ' + LV[q.level] : ''}</span><span class="qn">${qUnreadOf(q.id) ? `<span class="cnt" aria-label="${qUnreadOf(q.id)} mensajes sin leer">${qUnreadOf(q.id)}</span>` : ''}👥 ${q.members}/${q.slots}</span></span></button>`;
}
function renderQd() {
  chips('qdFil', QF, [S.qf]);
  $('qdFil').onclick = e => { const b = e.target.closest('.chip'); if (b) { S.qf = +b.dataset.i; renderQd(); } };
  if (S.qf === 3) { if (S.qdMapOn) { S.qdMapOn = false; renderQdView(); } renderEvents(); return; }
  const list = qdVisible();
  $('qdList').innerHTML = list.length ? list.map(qCard).join('') : `<div class="qempty"><b>${S.qf === 2 ? 'Aún no te has apuntado a ninguna' : 'No hay quedadas abiertas'}</b><p>Crea una y deja que se apunte gente: «Busco 3 para fútbol el jueves».</p><button class="btn" type="button" id="qdEmptyNew">Crear quedada</button></div>`;
  if ($('qdEmptyNew')) $('qdEmptyNew').onclick = openQNew;
  hydrateWx($('qdList'));
  if (S.qdMapOn) drawQdMap();
}
// en la lista general, de una quedada semanal solo se ve la próxima
// una quedada terminada desaparece sola de las listas: si está hecha o cancelada, o si ya acabó
// (a quien fue se le deja 48 h más para confirmar la asistencia)
function qOver(q) {
  if (q.status === 'done' || q.status === 'cancelled') return true;
  const end = new Date(q.at_utc).getTime() + (q.duration_min || 60) * 60e3;
  return Date.now() > end + (q.mine ? 48 * 3600e3 : 0);
}
function qdVisible() {
  const seen = new Set();
  const fl = q => q.flash && q.status === 'open' && new Date(q.at_utc) > Date.now() ? 0 : 1;
  const ended = q => Date.now() > new Date(q.at_utc).getTime() + (q.duration_min || 60) * 60e3;
  return S.qd.filter(q => !qOver(q) && (S.qf === 2 || !ended(q))).filter(q => S.qf === 2 ? q.mine : (q.status === 'open' || q.mine) && (S.qf !== 1 || sameCity(q.city, S.me?.city)))
    .filter(q => S.qf === 2 || !q.series_id || q.status !== 'open' || (!seen.has(q.series_id) && seen.add(q.series_id))).sort((a, b) => fl(a) - fl(b));
}
$('qdList').onclick = e => { const b = e.target.closest('.qc'); if (b) openQ(b.dataset.id); };
$('qdNew').onclick = () => openQNew();

function openQNew() {
  const mine = Object.keys(S.me?.sports || {}), list = mine.length ? mine : ['Running', 'Pádel', 'Fútbol'];
  chips('qnSport', list, [0]); chips('qnWhen', WHEN, [1]); chips('qnSlots', SLOTS.map(String), [2]); chips('qnDur', DURS.map(durTxt), [2]); chips('qnLvl', ['Cualquiera', ...LV], [0]);
  $('qnDate').min = ymd(new Date()); $('qnDate').value = whenDate(1); $('qnTime').value = '19:00'; $('qnPlace').value = ''; $('qnNote').value = ''; $('qnErr').textContent = ''; $('qnErr').hidden = true;
  S.qnPos = null; $('qnWeekly').checked = false; $('qnFlash').checked = false; $('qnPrivate').checked = false; $('qnMap').hidden = true; $('qnPin').hidden = false; $('qnPinTxt').hidden = true; if (S.qnMarker) { S.qnMarker.remove(); S.qnMarker = null; }
  openSheet('shQNew');
}
$('qnWhen').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) $('qnDate').value = whenDate(+b.dataset.i); });
$('qnDate').addEventListener('input', () => $('qnWhen').querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', $('qnDate').value === whenDate(+c.dataset.i)); c.setAttribute('aria-pressed', c.classList.contains('on')); }));
$('qnSend').onclick = async () => {
  const err = t => { $('qnErr').textContent = t; $('qnErr').hidden = false; };
  const sport = $('qnSport').querySelector('.chip.on')?.textContent, at = `${$('qnDate').value}T${$('qnTime').value || '19:00'}`, place = $('qnPlace').value.trim();
  if (!$('qnDate').value) return err('Elige el día.');
  if (new Date(at) < new Date(Date.now() + 15 * 60e3)) return err('Elige una hora que sea al menos dentro de 15 minutos.');
  if (!place) return err('Indica dónde quedáis.');
  const lv = picked('qnLvl')[0] || 0, flash = $('qnFlash').checked;
  if (flash && new Date(at) > new Date(Date.now() + 3 * 3600e3)) return err('Una quedada relámpago tiene que empezar en las próximas 3 horas.');
  if (flash && $('qnWeekly').checked) return err('Una quedada relámpago no puede repetirse cada semana.');
  const priv = $('qnPrivate').checked;
  if (flash && priv) return err('Una quedada privada no puede ser relámpago: el relámpago avisa a toda tu ciudad.');
  $('qnSend').disabled = true;
  try {
    const pos = S.qnPos || await findPlace(place, S.me.city);
    const id = await api.createQuedada({ duration: DURS[picked('qnDur')[0] ?? 2], lat: pos?.lat ?? null, lon: pos?.lon ?? null, weekly: $('qnWeekly').checked, sport, at_utc: new Date(at).toISOString(), when_label: fmtWhen(at), place, city: S.me.city, slots: SLOTS[picked('qnSlots')[0] ?? 2], level: lv ? lv - 1 : null, note: $('qnNote').value.trim() });
    let fmsg = '¡Quedada publicada!';
    if (priv) { try { await api.setPrivate(id, true); fmsg = '🔒 Quedada privada creada. Comparte el enlace con quien quieras'; } catch (e2) { fmsg = 'Quedada publicada, pero no como privada: ' + errText(e2); } }
    if (flash) { try { await api.makeFlash(id); fmsg = '⚡ ¡Quedada relámpago! Avisamos a la gente de tu ciudad'; } catch (e2) { fmsg = 'Quedada publicada, pero no como relámpago: ' + errText(e2); } }
    closeSheets(); toast(fmsg); await loadQd(); await openQ(id); if (priv) setTimeout(shareQ, 600);
  } catch (e) { err(errText(e)); }
  finally { $('qnSend').disabled = false; }
};

async function openQ(id) {
  if (!S.qd.some(q => q.id === id)) { try { S.qd = await api.quedadas(); } catch (e) {} }
  const q = S.qd.find(x => x.id === id); if (!q) { toast('Esta quedada ya no está disponible'); return; }
  S.q = q; S.qmsgs = []; S.qmem = []; S.qph = []; S.qguests = [];
  setTheme({ sports: { [q.sport]: 1 } }); show('sQ'); markQSeen(q.id);
  try { history.replaceState(null, '', '#q=' + q.id); } catch (e) {}
  renderQ();
  try { S.qmem = await api.qMembers(q.id); } catch (e) { toast(errText(e)); }
  S.qguests = q.mine ? await api.qGuests(q.id).catch(() => []) : [];
  if (q.mine) { try { S.qmsgs = await api.qMessages(q.id); } catch (e) {} if (S.q && S.q.id === q.id) markQSeen(q.id); }
  renderQ(); loadQPh();
}
async function refreshQ() {
  if (!S.q) return;
  try { S.qd = await api.quedadas(); const q = S.qd.find(x => x.id === S.q.id); if (q) S.q = q; S.qmem = await api.qMembers(S.q.id); S.qguests = S.q.mine ? await api.qGuests(S.q.id).catch(() => []) : []; if (S.q.mine) { S.qmsgs = await api.qMessages(S.q.id); if (S.screen === 'sQ') markQSeen(S.q.id); } } catch (e) {}
  if (S.screen === 'sQ') renderQ();
}
function renderQ() {
  const q = S.q, [, a1, a2, dp] = qTone(q), past = new Date(q.at_utc) <= Date.now(), full = q.members >= q.slots, soon = new Date(q.at_utc) - Date.now() < 864e5;
  $('qHead').style.cssText = `--t1:${a1};--t2:${a2};--t3:${dp}`;
  $('qHead').innerHTML = `<span class="qs">${esc(q.sport)}</span><h3>${esc(q.when_label)}</h3>${q.duration_min ? `<p class="qdur">⏱ Dura ${durTxt(q.duration_min)}</p>` : ''}<p class="where">📍 ${esc(q.place)} · ${esc(q.city)}</p>
    <p class="qmeta">${q.private ? '🔒 Privada · ' : ''}${q.series_id ? '🔁 Cada semana · ' : ''}${esc(q.host_name)}${q.host_verified ? VB : ''} organiza · ${q.level != null ? LV[q.level] : 'Cualquier nivel'} · 👥 ${q.members}/${q.slots}</p>${q.note ? `<p class="qnote">${esc(q.note)}</p>` : ''}`;
  $('qMem').innerHTML = S.qmem.map(m => `<span class="qm${m.absent ? ' abs' : ''}" title="${esc(m.profile.name)}"><span class="av" data-u="${esc(m.user_id)}"></span><small>${m.checked_in && q.status === 'open' ? '✅ ' : ''}${esc(m.profile.name)}${m.profile.verified ? VB : ''}${m.user_id === q.host ? ' ⭐' : ''}</small></span>`).join('') + (q.slots > q.members && q.status === 'open' ? Array.from({ length: Math.min(4, q.slots - q.members) }, () => '<span class="qm free"><span class="av">+</span><small>Libre</small></span>').join('') : '');
  if (S.qguests?.length) {
    const free = $('qMem').querySelectorAll('.qm.free'); free.forEach((f, i) => { if (i < S.qguests.length) f.remove(); });
    $('qMem').insertAdjacentHTML('beforeend', S.qguests.map(g => `<span class="qm guest" title="${esc(g.name)} (sin cuenta)"><span class="av">${esc(g.name.trim()[0]?.toUpperCase() || '?')}</span><small>${esc(g.name)}${q.hosting && q.status === 'open' ? ` <button type="button" class="gx" data-g="${esc(g.id)}" aria-label="Quitar a ${esc(g.name)}">✕</button>` : ''}</small><em>invitada</em></span>`).join(''));
    $('qMem').onclick = async e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = S.qguests.find(x => x.id === b.dataset.g);
      if (!g || !await confirmBox(`¿Quitar a ${g.name}?`, 'Se apuntó sin cuenta con tu enlace. Dejará libre su plaza.', 'Quitar')) return;
      try { await api.removeGuest(g.id); toast(`Has quitado a ${g.name} de la quedada`); refreshQ(); } catch (err) { toast(errText(err)); } };
  }
  $('qMem').querySelectorAll('.av[data-u]').forEach(a => avatar(a, S.qmem.find(m => m.user_id === a.dataset.u).profile));
  renderQPh();
  let act = '';
  if (q.status === 'cancelled') act = '<p class="qinfo no">Esta quedada se ha cancelado.</p>';
  else if (q.status === 'done') act = '<p class="qinfo ok">✅ Quedada confirmada. ¡Puntos repartidos en la liga!</p>';
  else if (q.hosting && past) act = '<button class="btn" id="qDone">Confirmar quién vino</button><p class="qinfo">Si no lo confirmas en 48 h, contará como hecha para todos.</p>';
  else if (q.hosting) act = `<button class="btn ghost" id="qCancel">Cancelar quedada</button>${soon && q.members > 1 ? '<p class="qinfo">Cancelar ahora (menos de 24 h) resta 15 puntos.</p>' : ''}`;
  else if (q.mine && !past) act = `<button class="btn ghost" id="qLeave">Desapuntarme</button>${soon ? '<p class="qinfo">Faltan menos de 24 h: desapuntarte resta 15 puntos.</p>' : ''}`;
  else if (q.mine) act = '<p class="qinfo">Quien organiza confirmará la asistencia después de la quedada.</p>';
  else if (past) act = '<p class="qinfo">Esta quedada ya ha empezado.</p>';
  else act = full ? '<p class="qinfo no">Está completa.</p>' : '<button class="btn" id="qJoin">¡Me apunto!</button><p class="qinfo">Al apuntarte entras en el chat del grupo.</p>';
  $('qWx').innerHTML = q.status === 'open' ? wxSpan(q.city, q.at_utc) : ''; hydrateWx($('qWx'));
  act = qrActions(q) + act;
  if (q.status === 'done' && q.mine && !S.qmem.find(m => m.user_id === S.user.id)?.absent && S.qmem.some(m => m.user_id !== S.user.id && !m.absent)) act += '<button type="button" class="btn ghost" id="qKudos">⭐ Valorar al grupo</button>';
  if (q.series_id && q.status === 'open') act += q.hosting ? '<button type="button" class="btn ghost" id="qSerX">Cancelar todas las semanas</button>' : q.fixed ? '<button type="button" class="btn ghost" id="qSerOut">Dejar de ir fijo</button>' : '<button type="button" class="btn ghost" id="qSerIn">🔁 Apuntarme fijo cada semana</button>';
  if (q.status === 'open' && !past) act += '<button type="button" class="btn ghost share" id="qShare">📤 Invitar a amigos</button>';
  $('qAct').innerHTML = act;
  if ($('qShare')) $('qShare').onclick = shareQ;
  if ($('qQR')) $('qQR').onclick = showQR;
  if ($('qScan')) $('qScan').onclick = startScan;
  if ($('qKudos')) $('qKudos').onclick = () => openKudos(S.qmem.filter(m => m.user_id !== S.user.id && !m.absent).map(m => ({ id: m.user_id, name: m.profile.name })), q.id);
  if ($('qSerIn')) $('qSerIn').onclick = () => seriesAction('join');
  if ($('qSerOut')) $('qSerOut').onclick = () => seriesAction('leave');
  if ($('qSerX')) $('qSerX').onclick = () => seriesAction('cancel');
  const chat = q.mine && q.status !== 'cancelled';
  $('qChatT').hidden = !chat; $('qForm').hidden = !chat;
  $('qMsgs').innerHTML = chat ? (S.qmsgs.length ? S.qmsgs.map(qMsgHTML).join('') : '<p class="sub" style="margin:8px 0">Aún no hay mensajes. ¡Saluda al grupo!</p>') : '';
  if (chat) $('qScroll').scrollTop = $('qScroll').scrollHeight;
  if ($('qJoin')) $('qJoin').onclick = qJoin;
  if ($('qLeave')) $('qLeave').onclick = qLeave;
  if ($('qCancel')) $('qCancel').onclick = qCancel;
  if ($('qDone')) $('qDone').onclick = qDoneOpen;
}
function qMsgHTML(m) {
  const mine = m.sender === S.user.id, who = S.qmem.find(x => x.user_id === m.sender)?.profile?.name || 'Alguien';
  return `<div class="mw ${mine ? 'me' : 'them'}"><div class="msg ${mine ? 'me' : 'them'}">${mine ? '' : `<b class="qwho">${esc(who)}</b>`}${esc(m.body)}<time>${timeTxt(m.created_at)}</time></div></div>`;
}
async function shareQ() {
  const q = S.q; let code;
  try { code = await api.qInvite(q.id); } catch (e) { toast(errText(e)); return; }
  const url = location.origin + location.pathname + '#inv=' + code;
  const text = `¡Únete a mi quedada de ${q.sport}! 📅 ${q.when_label} · 📍 ${q.place}. Quedan ${Math.max(0, q.slots - q.members)} plazas. Puedes apuntarte aunque no tengas Nexo:`;
  if (navigator.share) { try { await navigator.share({ title: `Quedada de ${q.sport}`, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Enlace copiado: pégalo en WhatsApp o donde quieras'); }
  catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(`${text} ${url}`), '_blank', 'noopener'); }
}
async function qJoin() {
  $('qJoin').disabled = true;
  try { await api.joinQuedada(S.q.id); S.q.mine = true; S.q.members++; toast('¡Te has apuntado! 🙌'); await refreshQ(); }
  catch (e) { toast(errText(e)); renderQ(); }
}
async function qLeave() {
  const soon = new Date(S.q.at_utc) - Date.now() < 864e5;
  if (!await confirmBox('¿Desapuntarte?', soon ? 'Faltan menos de 24 horas: desapuntarte ahora resta 15 puntos en la liga.' : 'Con más de 24 h de antelación no pierdes puntos.', 'Desapuntarme')) return;
  try { const late = await api.leaveQuedada(S.q.id); toast(late ? 'Te has desapuntado · −15 en la liga' : 'Te has desapuntado'); S.q.mine = false; await refreshQ(); }
  catch (e) { toast(errText(e)); }
}
async function qCancel() {
  const soon = new Date(S.q.at_utc) - Date.now() < 864e5 && S.q.members > 1;
  if (!await confirmBox('¿Cancelar la quedada?', soon ? 'Faltan menos de 24 horas y hay gente apuntada: cancelar ahora resta 15 puntos.' : 'Se avisará en el chat del grupo. No pierdes puntos.', 'Cancelar quedada')) return;
  if (S.qCanceling) return; S.qCanceling = true;
  const id = S.q.id; let late = false;
  try { late = await api.cancelQuedada(id); }
  catch (e) {
    // si ya estaba cancelada (doble toque), no es un error: comprobamos cómo ha quedado
    let q, ok = false; try { S.qd = await api.quedadas(); q = S.qd.find(x => x.id === id); ok = !q || q.status === 'cancelled'; } catch (e2) {}
    if (!ok) { S.qCanceling = false; toast(errText(e)); return; }
  }
  S.qCanceling = false;
  toast(late ? 'Quedada cancelada correctamente · −15 en la liga' : 'Quedada cancelada correctamente');
  S.q = null; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  show('sQd'); loadQd();
}
function qDoneOpen() {
  const others = S.qmem.filter(m => m.user_id !== S.q.host);
  const usedQR = others.some(m => m.checked_in);
  $('qdoneList').innerHTML = (usedQR ? '<p class="qinfo">Hemos marcado como «no vino» a quien no escaneó el QR. Cámbialo si hace falta.</p>' : '') + (others.length ? others.map(m => `<label class="sw">${m.checked_in ? '✅ ' : ''}${esc(m.profile.name)} no vino <input type="checkbox" value="${esc(m.user_id)}"${usedQR && !m.checked_in ? ' checked' : ''}></label>`).join('') : '<p>No se apuntó nadie más, así que no suma puntos.</p>');
  openSheet('shQDone');
}
$('qdoneOk').onclick = async () => {
  const absent = [...$('qdoneList').querySelectorAll('input:checked')].map(i => i.value);
  $('qdoneOk').disabled = true;
  try { await api.confirmQuedada(S.q.id, absent); closeSheets(); toast('¡Quedada confirmada! 🏆'); await refreshQ(); }
  catch (e) { toast(errText(e)); }
  finally { $('qdoneOk').disabled = false; }
};
$('qForm').onsubmit = async e => {
  e.preventDefault(); const t = $('qText').value.trim(); if (!t || !S.q) return;
  $('qText').value = '';
  try { const m = await api.qSend(S.q.id, t); if (!S.qmsgs.some(x => x.id === m.id)) S.qmsgs.push(m); renderQ(); }
  catch (err) { $('qText').value = t; toast(errText(err)); }
};
$('qText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('qForm').requestSubmit(); } });
$('qBack').onclick = () => { if (S.q) markQSeen(S.q.id); S.q = null; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} show('sQd'); loadQd(); };
// ---------- eventos de la ciudad ----------
S.ev = null;
const evDay = iso => { const d = new Date(iso); return { d: d.getDate(), m: d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', ''), w: d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', ''), h: d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) }; };
async function loadEvents() {
  try { S.ev = await api.events(S.me?.city || ''); } catch (e) { S.ev = []; toast(errText(e)); }
  if (S.qf === 3 && S.screen === 'sQd') renderEvents();
}
function evCard(e) {
  const t = toneOf(e.sport), d = evDay(e.at_utc), faces = (e.faces || []).slice(0, 3);
  return `<button type="button" class="evc" data-ev="${esc(e.id)}" style="--t1:${t[1]};--t2:${t[2]};--t3:${t[3]}">
    <span class="evd"><b>${d.d}</b><small>${esc(d.m)}</small></span>
    <span class="evb"><span class="qs">${esc(e.sport)}</span>${e.status === 'pending' ? '<em class="evp">En revisión</em>' : ''}<b class="evt">${esc(e.title)}</b><small>${esc(d.w)} · ${d.h} · 📍 ${esc(e.place)}</small>
      <span class="evg">${faces.map(f => `<span class="av" data-f="${esc(f.id)}"></span>`).join('')}<small>${e.going ? (e.going === 1 ? '1 va' : `${e.going} van`) : G('Sé la primera en apuntarte', 'Sé el primero en apuntarte', 'Apúntate antes que nadie')}</small></span></span>
    ${e.status === 'ok' ? `<span class="evgo${e.i_go ? ' on' : ''}" data-go="1">${e.i_go ? '✓ Voy' : 'Voy'}</span>` : ''}</button>`;
}
function renderEvents() {
  if (!S.ev) { $('qdList').innerHTML = '<div class="spin" style="margin-top:40px"></div>'; loadEvents(); return; }
  const city = S.me?.city || 'tu ciudad';
  $('qdList').innerHTML = `<div class="evhead"><p>Carreras, torneos y marchas en <b>${esc(city)}</b>. Pulsa «Voy» y mira quién más va.</p><button type="button" class="btn ghost sm" id="evNew">${S.isAdmin ? '+ Crear evento' : '+ Sugerir evento'}</button></div>`
    + (S.ev.length ? S.ev.map(evCard).join('') : `<div class="qempty"><b>Aún no hay eventos en ${esc(city)}</b><p>¿Conoces una carrera, un torneo o una marcha? Sugiérelo y, si encaja, lo publicamos.</p></div>`);
  $('qdList').querySelectorAll('.evc').forEach(c => { const e = S.ev.find(x => x.id === c.dataset.ev); c.querySelectorAll('.av[data-f]').forEach(a => avatar(a, e.faces.find(f => f.id === a.dataset.f))); });
  $('evNew').onclick = openEvNew;
  $('qdList').onclick = async ev => {
    const c = ev.target.closest('.evc'); if (!c) return; const e = S.ev.find(x => x.id === c.dataset.ev); if (!e) return;
    if (ev.target.closest('[data-go]')) { await toggleGoing(e); renderEvents(); return; }
    openEvent(e);
  };
}
async function toggleGoing(e) {
  const on = !e.i_go;
  try { await api.setGoing(e.id, on); e.i_go = on; e.going += on ? 1 : -1; toast(on ? `¡Apuntada a ${e.title}!` : 'Ya no vas a este evento'); }
  catch (err) { toast(errText(err)); }
}
async function openEvent(e) {
  S.evCur = e; const d = evDay(e.at_utc), t = toneOf(e.sport);
  $('evBody').style.cssText = `--t1:${t[1]};--t2:${t[2]};--t3:${t[3]}`;
  $('evBody').innerHTML = `<span class="qs">${esc(e.sport)}</span><h4>${esc(e.title)}</h4>
    <p class="evw">📅 ${esc(d.w)} ${d.d} ${esc(d.m)} · ${d.h}<br>📍 ${esc(e.place)} · ${esc(e.city)}</p>${e.note ? `<p class="qnote">${esc(e.note)}</p>` : ''}
    ${e.url ? `<a class="evurl" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Web oficial e inscripción ↗</a>` : ''}
    ${e.status === 'pending' ? '<p class="qinfo">Lo estamos revisando. Cuando lo aprobemos lo verá toda tu ciudad.</p>' : ''}
    <h5 class="qct">Quién va${e.going ? ` · ${e.going}` : ''}</h5><div class="evppl" id="evPpl"><div class="spin"></div></div>`;
  $('evAct').innerHTML = (e.status === 'ok' ? `<button type="button" class="btn${e.i_go ? ' ghost' : ''}" id="evGo">${e.i_go ? 'Ya no voy' : '¡Voy!'}</button><button type="button" class="btn ghost" id="evQ">Crear quedada para ir juntas</button>` : '')
    + (e.mine || S.isAdmin ? '<button type="button" class="link danger" id="evDel">Borrar evento</button>' : '');
  openSheet('shEv');
  if ($('evGo')) $('evGo').onclick = async () => { await toggleGoing(e); closeSheets(); renderEvents(); };
  if ($('evQ')) $('evQ').onclick = () => { closeSheets(); setTimeout(() => openQNewFor(e), 250); };
  if ($('evDel')) $('evDel').onclick = async () => { if (!await confirmBox('¿Borrar el evento?', 'Desaparecerá para todo el mundo.', 'Borrar')) return;
    try { await api.deleteEvent(e.id); S.ev = S.ev.filter(x => x !== e); closeSheets(); renderEvents(); toast('Evento borrado'); } catch (err) { toast(errText(err)); } };
  let ppl = []; try { ppl = await api.eventPeople(e.id); } catch (err) {}
  if (S.evCur !== e) return;
  $('evPpl').innerHTML = ppl.length ? ppl.map(p => `<span class="qm"><span class="av" data-p="${esc(p.id)}"></span><small>${esc(p.name)}${p.verified ? VB : ''}</small></span>`).join('')
    : `<p class="qinfo">${e.i_go ? 'De momento solo vas tú. ¡Crea una quedada para que se una más gente!' : 'Aún no va nadie de Nexo.'}</p>`;
  $('evPpl').querySelectorAll('.av[data-p]').forEach(a => avatar(a, ppl.find(p => p.id === a.dataset.p)));
}
// crear una quedada ya rellena para ir juntas al evento
function openQNewFor(e) {
  openQNew();
  const mine = [...new Set([e.sport, ...Object.keys(S.me?.sports || {})])]; chips('qnSport', mine, [0]);
  const at = new Date(new Date(e.at_utc).getTime() - 45 * 60e3);
  $('qnDate').value = ymd(at); $('qnTime').value = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  $('qnWhen').querySelectorAll('.chip').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-pressed', false); });
  $('qnPlace').value = e.place.slice(0, 80); $('qnNote').value = `Para ir juntas a «${e.title}»`.slice(0, 300);
}
function openEvNew() {
  const mine = Object.keys(S.me?.sports || {}); S.evSports = [...new Set([...mine, ...SPORTS])];
  chips('enSport', S.evSports.slice(0, Math.max(mine.length, 10)), [0]);
  ['enTitle', 'enPlace', 'enUrl', 'enNote', 'enTime'].forEach(i => $(i).value = ''); $('enDate').min = ymd(new Date()); $('enDate').value = ''; $('enErr').textContent = '';
  $('enCity').textContent = S.me?.city || 'tu ciudad';
  $('enT').textContent = S.isAdmin ? 'Crear evento' : 'Sugerir evento';
  $('enInfo').textContent = S.isAdmin ? G('Como administradora, se publica al momento.', 'Como administrador, se publica al momento.', 'Tienes permisos de administración: se publica al momento.') : 'El equipo de Nexo lo revisa antes de publicarlo. Mientras, solo lo ves tú.';
  $('enSend').textContent = S.isAdmin ? 'Publicar evento' : 'Enviar sugerencia';
  openSheet('shEvNew');
}
$('enForm').onsubmit = async ev => {
  ev.preventDefault(); const err = t => { $('enErr').textContent = t; };
  const title = $('enTitle').value.trim(), place = $('enPlace').value.trim(), date = $('enDate').value, time = $('enTime').value || '10:00', url = $('enUrl').value.trim();
  const sport = S.evSports[picked('enSport')[0] ?? 0];
  if (title.length < 3) return err('Escribe el nombre del evento.');
  if (!date) return err('Elige el día.');
  if (!place) return err('Indica dónde es.');
  if (url && !/^https?:\/\/\S+\.\S+/.test(url)) return err('La web tiene que empezar por https://');
  const at = new Date(`${date}T${time}`); if (at < new Date()) return err('Elige una fecha futura.');
  $('enSend').disabled = true;
  try { await api.proposeEvent({ title, sport, city: S.me.city, place, at_utc: at.toISOString(), url, note: $('enNote').value.trim() });
    closeSheets(); toast(S.isAdmin ? 'Evento publicado' : 'Sugerencia enviada. La revisamos y, si encaja, saldrá en Eventos'); S.ev = null; renderEvents(); }
  catch (e) { err(errText(e)); }
  finally { $('enSend').disabled = false; }
};
// panel del equipo: eventos por revisar
async function loadAdmEv() {
  loadAdmTodo();
  let l = []; try { l = await api.adminEvents(); } catch (e) { $('admEv').innerHTML = ''; return; }
  $('admEv').innerHTML = l.length ? l.map(x => { const d = evDay(x.at_utc); return `<div class="adm admev" data-id="${esc(x.id)}"><p><b>${esc(x.title)}</b> · ${esc(x.sport)}<br><small>${d.d} ${esc(d.m)} · ${d.h} · ${esc(x.place)}, ${esc(x.city)} · propuesto por ${esc(x.by_name || '—')}</small>${x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.url)}</a>` : ''}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</p><div class="two"><button class="btn ghost" data-eok="0">Rechazar</button><button class="btn" data-eok="1">Publicar</button></div></div>`; }).join('') : '<p>No hay eventos por revisar.</p>';
  $('admEv').onclick = async e => { const b = e.target.closest('[data-eok]'); if (!b) return; const row = b.closest('.admev'); row.querySelectorAll('button').forEach(x => x.disabled = true);
    try { await api.adminEventReview(row.dataset.id, b.dataset.eok === '1'); toast(b.dataset.eok === '1' ? 'Evento publicado' : 'Evento rechazado'); loadAdmEv(); } catch (err) { toast(errText(err)); row.querySelectorAll('button').forEach(x => x.disabled = false); } };
}

// ---------- invitaciones con enlace (también para quien no tiene cuenta) ----------
const GKEY = 'nexo-guest', guests = () => { try { return JSON.parse(localStorage.getItem(GKEY) || '{}'); } catch (e) { return {}; } };
const setGuest = (code, v) => { const g = guests(); if (v) g[code] = v; else delete g[code]; localStorage.setItem(GKEY, JSON.stringify(g)); };
function leaveInvite() {
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (S.user) { show(S.me ? 'sQd' : 'sLoad'); if (S.me) { loadQd(); document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.t === 'sQd')); } } else show('sAuth');
}
// al entrar con cuenta después de abrir un enlace: si te habías apuntado sin cuenta, tu plaza pasa a tu cuenta
function pendingInvite() {
  const code = localStorage.getItem('nexo-inv'); if (!code || !S.me) return false;
  localStorage.removeItem('nexo-inv');
  const g = guests()[code];
  if (g?.token) {
    api.joinByCode(code, g.token).then(async id => { setGuest(code, null); toast('¡Listo! Tu plaza ya está en tu cuenta y puedes usar el chat del grupo'); await loadQd(); openQ(id); })
      .catch(e => { setGuest(code, null); toast(errText(e)); });
  } else setTimeout(() => openInvite(code), 0);
  return true;
}
async function openInvite(code) {
  show('sInv'); $('invAct').innerHTML = ''; $('invCard').innerHTML = '<div class="spin" style="margin:40px auto"></div>';
  let x = null; try { x = await api.inviteInfo(code); } catch (e) {}
  if (!x) { $('invCard').innerHTML = '<div class="invbad"><b>Este enlace ya no es válido</b><p>Puede que la quedada se haya borrado. Pide a quien te lo mandó uno nuevo.</p></div>'; $('invAct').innerHTML = '<button type="button" class="btn" id="invGo">Ir a Nexo</button>'; $('invGo').onclick = leaveInvite; return; }
  if (S.user && S.me) {   // con cuenta: si ya estás dentro, directo a la quedada
    if (!S.qd.some(q => q.id === x.id)) { try { S.qd = await api.quedadas(); } catch (e) {} }
    if (S.qd.find(q => q.id === x.id)?.mine) { try { history.replaceState(null, '', '#q=' + x.id); } catch (e) {} openQ(x.id); return; }
  }
  const t = toneOf(x.sport), past = new Date(x.at_utc) <= Date.now(), closed = x.status !== 'open' || past, full = x.taken >= x.slots;
  const hostP = { name: x.host_name, photo_path: x.host_photo };
  $('invCard').style.cssText = `--t1:${t[1]};--t2:${t[2]};--t3:${t[3]}`;
  $('invCard').innerHTML = `<span class="qs">${esc(x.sport)}</span><h3>${esc(x.when_label)}</h3>${x.duration_min ? `<p class="qdur">⏱ Dura ${durTxt(x.duration_min)}</p>` : ''}<p class="where">📍 ${esc(x.place)} · ${esc(x.city)}</p>
    <div class="invhost"><span class="av" id="invAv"></span><span><b>${esc(x.host_name)}</b> organiza</span></div>
    ${x.note ? `<p class="qnote">${esc(x.note)}</p>` : ''}
    <p class="invn">👥 ${x.taken} de ${x.slots} plazas${x.people?.length ? ': ' + x.people.slice(0, 8).map(esc).join(', ') + (x.people.length > 8 ? '…' : '') : ''}</p>`;
  avatar($('invAv'), hostP);
  const g = guests()[code];
  if (closed) { $('invAct').innerHTML = `<p class="qinfo no">${x.status === 'cancelled' ? 'Esta quedada se ha cancelado.' : 'Esta quedada ya ha pasado.'}</p><button type="button" class="btn ghost" id="invGo">Ir a Nexo</button>`; $('invGo').onclick = leaveInvite; return; }
  if (S.user && S.me) {
    $('invAct').innerHTML = full ? '<p class="qinfo no">Está completa.</p><button type="button" class="btn ghost" id="invGo">Ir a Nexo</button>' : '<button type="button" class="btn" id="invJoin">¡Me apunto!</button><button type="button" class="btn ghost" id="invGo">Ahora no</button>';
    $('invGo').onclick = leaveInvite;
    if ($('invJoin')) $('invJoin').onclick = async () => { $('invJoin').disabled = true;
      try { const id = await api.joinByCode(code, g?.token); setGuest(code, null); toast('¡Te has apuntado! Ya puedes hablar con el grupo'); await loadQd(); openQ(id); }
      catch (e) { toast(errText(e)); $('invJoin').disabled = false; } };
    return;
  }
  const toAccount = mode => { localStorage.setItem('nexo-inv', code); try { history.replaceState(null, '', location.pathname); } catch (e) {} setMode(mode); show('sAuth'); };
  if (g) {
    $('invAct').innerHTML = `<div class="invok"><b>¡Te has apuntado, ${esc(g.name)}! 🎉</b><p>Guarda este enlace para volver a verla. ${esc(x.host_name)} ya te ve en la lista.</p></div>
      <button type="button" class="btn" id="invUp">Crear cuenta para hablar con el grupo</button><button type="button" class="link" id="invIn">Ya tengo cuenta: entrar</button><button type="button" class="link danger" id="invOut">Ya no puedo ir</button>`;
    $('invUp').onclick = () => toAccount('up'); $('invIn').onclick = () => toAccount('in');
    $('invOut').onclick = async () => { if (!await confirmBox('¿Ya no puedes ir?', 'Dejarás libre tu plaza.', 'Desapuntarme')) return; try { await api.guestLeave(g.token); } catch (e) {} setGuest(code, null); toast('Te has desapuntado'); openInvite(code); };
    return;
  }
  $('invAct').innerHTML = full ? '<p class="qinfo no">Está completa.</p>' : `<label class="field"><span>Tu nombre</span><input class="in" id="invName" maxlength="40" autocomplete="given-name" placeholder="Para que sepan quién eres"></label>
      <div class="err" id="invErr" role="alert"></div><button type="button" class="btn" id="invGuest">Me apunto sin cuenta</button>
      <p class="invor"><span>o</span></p><button type="button" class="btn ghost" id="invUp">Crear cuenta y apuntarme</button><button type="button" class="link" id="invIn">Ya tengo cuenta: entrar</button>`;
  if ($('invUp')) { $('invUp').onclick = () => toAccount('up'); $('invIn').onclick = () => toAccount('in'); }
  if ($('invGuest')) $('invGuest').onclick = async () => {
    const name = $('invName').value.trim(); if (!name) { $('invErr').textContent = 'Escribe tu nombre.'; return; }
    $('invGuest').disabled = true;
    try { const token = await api.guestJoin(code, name); setGuest(code, { token, name }); toast('¡Apuntada!'); openInvite(code); }
    catch (e) { $('invErr').textContent = errText(e); $('invGuest').disabled = false; }
  };
}

// ---------- alertas de quedadas ----------
const AL_DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const AL_TIME = [['Cualquier hora', 0, 24], ['Mañanas', 6, 14], ['Tardes', 14, 20], ['Noches', 20, 24]];
S.alerts = [];
function alDesc(a) {
  const sp = a.sports?.length ? a.sports.join(', ') : 'Cualquier deporte';
  const d = a.days?.length ? (a.days.length === 5 && [1, 2, 3, 4, 5].every(x => a.days.includes(x)) ? 'Entre semana' : a.days.length === 2 && a.days.includes(6) && a.days.includes(7) ? 'Fines de semana' : [...a.days].sort().map(x => AL_DAYS[x - 1]).join(' ')) : 'Todos los días';
  const t = AL_TIME.find(x => x[1] === a.from_h && x[2] === a.to_h)?.[0] || `${a.from_h}:00–${a.to_h}:00`;
  return { sp, sub: [d, t, a.only_flash ? '⚡ Solo relámpago' : ''].filter(Boolean).join(' · ') };
}
function paintAlerts() {
  $('alDot').hidden = !S.alerts.some(a => a.active);
  $('alSub').innerHTML = `Te avisamos al móvil cuando alguien cree en <b>${esc(S.me?.city || 'tu ciudad')}</b> una quedada que encaje.`;
  $('alList').innerHTML = S.alerts.length ? S.alerts.map(a => { const d = alDesc(a); return `<div class="alrow${a.active ? '' : ' off'}" data-id="${esc(a.id)}"><div><b>${esc(d.sp)}</b><small>${esc(d.sub)}</small></div><label class="tg" aria-label="Activar alerta"><input type="checkbox" data-t="on"${a.active ? ' checked' : ''}><i></i></label><button type="button" class="alx" data-t="del" aria-label="Borrar alerta">✕</button></div>`; }).join('')
    : $('alForm').hidden ? '<p class="qinfo">Aún no tienes alertas. Crea una y elige deporte, días y horario.</p>' : '';
  $('alNew').hidden = S.alerts.length >= 5 || !$('alForm').hidden;
}
async function openAlerts() {
  $('alForm').hidden = true; $('alErr').textContent = '';
  try { S.alerts = await api.alerts(); } catch (e) { S.alerts = []; }
  paintAlerts(); openSheet('shAlerts');
}
$('qdAlerts').onclick = openAlerts;
$('alNew').onclick = () => {
  const mine = Object.keys(S.me?.sports || {}), list = mine.length ? [...mine, ...SPORTS.filter(x => !mine.includes(x))].slice(0, Math.max(mine.length, 8)) : SPORTS.slice(0, 12);
  S.alSports = list; chips('alSports', list, [], true); chips('alDays', AL_DAYS, [], true); chips('alTime', AL_TIME.map(x => x[0]), [0]);
  $('alFlash').checked = false; $('alErr').textContent = ''; $('alForm').hidden = false; paintAlerts();
  $('alForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
$('alCancel').onclick = () => { $('alForm').hidden = true; paintAlerts(); };
$('alForm').onsubmit = async e => {
  e.preventDefault(); $('alErr').textContent = '';
  if (!S.me?.city) return $('alErr').textContent = 'Pon tu ciudad en el perfil para crear alertas.';
  const t = AL_TIME[picked('alTime')[0] ?? 0];
  const a = { sports: picked('alSports').map(i => S.alSports[i]), days: picked('alDays').map(i => i + 1), from_h: t[1], to_h: t[2], only_flash: $('alFlash').checked, city: S.me.city };
  $('alSave').disabled = true;
  try {
    S.alerts.push(await api.addAlert(a)); $('alForm').hidden = true; paintAlerts();
    if (!S.pushOn && api.mode !== 'demo') { toast('Alerta guardada. Activa los avisos para recibirla en el móvil'); pushOn().then(refreshPush); }
    else toast('🔔 Alerta guardada. Te avisaremos cuando encaje una quedada');
  } catch (err) { $('alErr').textContent = errText(err); }
  finally { $('alSave').disabled = false; }
};
$('alList').onclick = async e => {
  const row = e.target.closest('.alrow'), t = e.target.closest('[data-t]'); if (!row || !t) return;
  const a = S.alerts.find(x => x.id === row.dataset.id); if (!a) return;
  try {
    if (t.dataset.t === 'del') { await api.delAlert(a.id); S.alerts = S.alerts.filter(x => x !== a); toast('Alerta borrada'); }
    else { a.active = t.checked; await api.setAlert(a.id, { active: a.active }); }
  } catch (err) { toast(errText(err)); }
  paintAlerts();
};
async function loadAlertDot() { try { S.alerts = await api.alerts(); $('alDot').hidden = !S.alerts.some(a => a.active); } catch (e) {} }

// ---------- mensajes sin leer en los chats de quedadas ----------
S.qun = [];
const qSeen = () => { let o = {}; try { o = JSON.parse(localStorage.getItem('nexo-qseen') || '{}'); } catch (e) {} if (!o._base) { o._base = new Date().toISOString(); localStorage.setItem('nexo-qseen', JSON.stringify(o)); } return o; };
const qAfter = (a, b) => Date.parse(a) > Date.parse(b);
const qUnreadOf = id => { const sn = qSeen(), t = sn[id] || sn._base; return S.qun.filter(m => m.quedada_id === id && qAfter(m.created_at, t)).length; };
function paintQUnread() {
  // solo cuentan las quedadas que ves en tu lista: las terminadas, canceladas o antiguas no se pueden abrir
  const sn = qSeen(), live = new Set(S.qd.filter(q => q.mine && !qOver(q)).map(q => q.id));
  const n = S.qun.filter(m => live.has(m.quedada_id) && qAfter(m.created_at, sn[m.quedada_id] || sn._base)).length;
  $('qdot').textContent = n ? (n > 99 ? '99+' : n) : '';
}
function markQSeen(id) {
  // «leído hasta»: lo más tarde entre la hora del móvil y el último mensaje visto (por si el reloj del móvil va atrasado)
  let t = Date.now();
  for (const m of [...(S.q && S.q.id === id ? S.qmsgs || [] : []), ...S.qun.filter(m => m.quedada_id === id)]) { const v = Date.parse(m.created_at); if (v > t) t = v; }
  const sn = qSeen(); sn[id] = new Date(t + 1).toISOString(); localStorage.setItem('nexo-qseen', JSON.stringify(sn));
  S.qun = S.qun.filter(m => m.quedada_id !== id); paintQUnread();
}
async function loadQUnread() {
  if (!S.user) return;
  const since = new Date(Date.now() - 30 * 864e5).toISOString(), base = qSeen()._base;
  if (!S.qd.length) { try { S.qd = await api.quedadas(); } catch (e) {} }
  try { S.qun = await api.qUnread(base > since ? base : since); } catch (e) { S.qun = []; }
  if (S.q && S.screen === 'sQ') S.qun = S.qun.filter(m => m.quedada_id !== S.q.id);
  paintQUnread(); if (S.screen === 'sQd') renderQd();
  checkAdmin();
}
function onQEvent(kind, x) {
  if (!x) return;
  if (kind === 'msg') {
    const here = S.q && x.quedada_id === S.q.id && S.screen === 'sQ';
    if (S.q && x.quedada_id === S.q.id) { if (!S.qmsgs.some(m => m.id === x.id)) { S.qmsgs.push(x); if (S.screen === 'sQ') renderQ(); } }
    if (here) markQSeen(x.quedada_id);
    else if (x.sender !== S.user?.id && !S.qun.some(m => m.id === x.id)) { S.qun.push({ id: x.id, quedada_id: x.quedada_id, created_at: x.created_at }); paintQUnread(); if (S.screen === 'sQd') renderQd(); }
    if (here) return;
    if (x.sender !== S.user?.id && !S.notified.has(x.id)) { S.notified.add(x.id); const q = S.qd.find(y => y.id === x.quedada_id); notify({ name: q?.sport || 'Q' }, q ? `Quedada de ${q.sport}` : 'Quedada', x.body, () => openQ(x.quedada_id)); }
  } else if (kind === 'member') {
    if (S.q && x.quedada_id === S.q.id) refreshQ();
    else if (S.screen === 'sQd') loadQd();
  }
}

// ---------- liga ----------
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const LG_IC = {
  pos: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  streak: '<svg viewBox="0 0 24 24"><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/></svg>',
  rel: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  done: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>'
};
async function loadLiga() {
  $('lgMe').innerHTML = '<div class="spin"></div>'; $('lgTab').innerHTML = ''; $('lgPod').innerHTML = ''; $('lgBadges').innerHTML = '';
  let me = null, tab = [];
  try { me = await api.myLeague(); tab = await api.leagueTable(me?.city || S.me?.city); }
  catch (e) { $('lgMe').innerHTML = `<p class="qinfo no">No se ha podido cargar la liga: ${esc(errText(e))}</p>`; return; }
  const d = new Date(), end = new Date(d.getFullYear(), d.getMonth() + 1, 1), start = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = Math.ceil((end - d) / 864e5), mes = MONTHS[d.getMonth()];
  $('lgCity').textContent = `Liga de ${me.city || S.me?.city || 'tu ciudad'}`;
  $('lgSub').innerHTML = `${mes[0].toUpperCase() + mes.slice(1)} · <b>${days === 1 ? 'último día' : `quedan ${days} días`}</b>`;
  $('lgBar').style.width = Math.round((d - start) / (end - start) * 100) + '%';
  const r = reliab(me), mine = tab.find(x => x.user_id === S.user.id), pos = me.pos || mine?.pos || null;
  const above = pos > 1 ? tab.find(x => x.pos === pos - 1) : null;
  const goal = !tab.length ? 'Haz tu primera quedada del mes y ponte primero' : !pos ? `Suma ${Math.max(10, (tab[Math.min(2, tab.length - 1)].pts || 0) + 1 - (me.month || 0))} puntos para entrar en el podio` : pos === 1 ? 'Vas primero. ¡Defiende el puesto!' : above ? `Te ${above.pts - me.month + 1 === 1 ? 'falta 1 punto' : `faltan ${above.pts - me.month + 1} puntos`} para adelantar a ${esc(above.name)}` : '';
  $('lgMe').innerHTML = `<div class="lgtop"><div><small>Tus puntos</small><b>${me.month}</b></div><div class="lgrank"><b>${pos ? pos + 'º' : '—'}</b><small>puesto</small></div></div>
    ${goal ? `<p class="lggoal">${goal}</p>` : ''}
    <div class="lgst"><span>${LG_IC.streak}<b>${me.streak || 0}</b><small>${me.streak === 1 ? 'semana seguida' : 'semanas seguidas'}</small></span><span>${LG_IC.rel}<b>${r === null ? '—' : r + '%'}</b><small>fiable</small></span><span>${LG_IC.done}<b>${me.done}</b><small>${me.done === 1 ? 'quedada' : 'quedadas'}</small></span></div>`;
  // podio (2º · 1º · 3º)
  const top = [2, 1, 3].map(n => tab.find(x => x.pos === n)).filter(Boolean);
  $('lgPod').innerHTML = top.length ? `<h5 class="lgh">Podio del mes</h5><div class="pod">${top.map(x => `<div class="pd p${x.pos}${x.user_id === S.user.id ? ' me' : ''}"><span class="av" data-u="${esc(x.user_id)}"></span><i>${x.pos}</i><b>${esc(x.user_id === S.user.id ? 'Tú' : x.name)}</b><small>${x.pts} pts</small><div class="step"></div></div>`).join('')}</div>` : '';
  const rest = tab.filter(x => x.pos > 3), maxp = Math.max(1, ...tab.map(x => x.pts));
  $('lgTab').innerHTML = rest.length ? '<h5 class="lgh">Clasificación</h5>' + rest.map(x => `<li class="${x.user_id === S.user.id ? 'me' : ''}"><span class="lp">${x.pos}</span><span class="av" data-u="${esc(x.user_id)}"></span><div class="ln"><b>${esc(x.name)}${x.user_id === S.user.id ? ' <em>tú</em>' : ''}</b><i><u style="width:${Math.max(4, Math.round(x.pts / maxp * 100))}%"></u></i></div><span class="lpts">${x.pts}<small>pts</small></span></li>`).join('')
    : !tab.length ? '<li class="lgempty">Aún nadie ha puntuado este mes en tu ciudad. ¡Haz una quedada y ponte primero!</li>' : '';
  document.querySelectorAll('#sLiga .av[data-u]').forEach(a => { const x = tab.find(t => t.user_id === a.dataset.u); avatar(a, x.user_id === S.user.id ? S.me : { name: x.name, photo_path: x.photo_path }); });
  $('lgBadges').innerHTML = (me.badges || []).length ? '<h5 class="lgh">Tus insignias</h5><div class="bdg">' + me.badges.map(b => { const m = new Date(b.month + 'T12:00'); return `<span class="m${b.place}"><i>${b.place}º</i><small>${MONTHS[m.getMonth()].slice(0, 3)} ${String(m.getFullYear()).slice(2)}</small></span>`; }).join('') + '</div>' : '';
}

// ---------- marca de verificado ----------
const VB = '<svg class="vb" viewBox="0 0 24 24" aria-label="Perfil verificado" role="img"><path d="M12 2l2.4 1.8 3-.2 1 2.8 2.6 1.6-.8 2.9.8 2.9-2.6 1.6-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8-2.6-1.6.8-2.9-.8-2.9 2.6-1.6 1-2.8 3 .2z"/><path d="M8.5 12.2l2.3 2.3 4.7-4.8" class="ck"/></svg>';
const vbadge = p => p?.verified || p?.host_verified ? VB : '';

// ---------- verificar perfil (selfie con gesto) ----------
const GESTURES = ['✌️ Haz el signo de la paz con una mano', '👍 Pon el pulgar hacia arriba', '🤚 Enseña la palma de la mano junto a la cara', '☝️ Señala hacia arriba con un dedo', '👌 Haz el gesto de OK'];
// administradoras: botón del panel y numerito con lo que hay por revisar
async function checkAdmin() {
  let a = false; try { a = await api.isAdmin(); } catch (e) {}
  S.isAdmin = a; $('meAdmin').hidden = !a;
  if (a) loadAdmTodo(); else paintAdmTodo(0);
}
async function loadAdmTodo() {
  if (!S.isAdmin) return;
  let t = null; try { t = await api.adminTodo(); } catch (e) {}
  paintAdmTodo(t ? (+t.events || 0) + (+t.verif || 0) + (+t.photos || 0) + (+t.coach || 0) : 0);
}
function paintAdmTodo(n) {
  $('meAdmin').textContent = n ? `Panel de verificación (${n})` : 'Panel de verificación';
  $('medot').textContent = n ? (n > 99 ? '99+' : n) : '';
  $('setdot').hidden = !n;
}
async function renderVerify() {
  const b = $('meVerify');
  checkAdmin();
  if (S.me?.verified) { b.innerHTML = `${VB} Perfil verificado`; b.disabled = true; return; }
  b.disabled = false; b.textContent = 'Verificar mi perfil';
  try { const v = await api.myVerification(); S.verif = v; if (v?.status === 'pending') { b.textContent = 'Verificación en revisión'; b.disabled = true; } else if (v?.status === 'rejected') b.textContent = 'Verificación no aprobada · reintentar'; else if (v?.status === 'approved') { b.innerHTML = `${VB} Perfil verificado`; b.disabled = true; } } catch (e) {}
}
$('meVerify').onclick = () => {
  S.gesture = GESTURES[Math.floor(Math.random() * GESTURES.length)];
  $('vfGesture').textContent = S.gesture; $('vfPrev').hidden = true; $('vfSend').disabled = true; $('vfErr').hidden = true; S.vfBlob = null;
  openSheet('shVerify');
};
$('vfShot').onclick = () => $('vfFile').click();
$('vfFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { S.vfBlob = await shrink(f, 1000, .85); $('vfPrev').src = URL.createObjectURL(S.vfBlob); $('vfPrev').hidden = false; $('vfSend').disabled = false; $('vfShot').textContent = '📷 Repetir'; }
  catch (err) { toast('No se ha podido leer la foto. Prueba otra vez.'); }
};
$('vfSend').onclick = async () => {
  if (!S.vfBlob) return; $('vfSend').disabled = true; $('vfSend').textContent = 'Enviando…';
  try { await api.requestVerification(S.vfBlob, S.gesture); closeSheets(); toast('¡Recibido! Te avisaremos cuando lo revisemos'); renderVerify(); }
  catch (e) { $('vfErr').textContent = errText(e); $('vfErr').hidden = false; $('vfSend').disabled = false; }
  finally { $('vfSend').textContent = 'Enviar'; }
};
async function openAdmin() {
  loadAdmTodo();
  $('admList').innerHTML = '<div class="spin"></div>'; openSheet('shAdmin');
  let list = []; try { list = await api.adminPending(); } catch (e) { $('admList').innerHTML = `<p>${esc(errText(e))}</p>`; return; }
  $('admList').innerHTML = list.length ? list.map(x => `<div class="adm" data-u="${esc(x.user_id)}"><div class="admimgs"><figure><img alt="" src="${esc(api.photoUrl(x.photo_path) || '')}"><figcaption>Perfil</figcaption></figure><figure><img alt="" src="${esc(x.selfie || '')}"><figcaption>Selfie</figcaption></figure></div>
    <p><b>${esc(x.name)}, ${esc(x.age)}</b> · ${esc(x.city)}<br><small>Gesto pedido: ${esc(x.gesture)}</small></p><div class="two"><button class="btn ghost" data-ok="0">Rechazar</button><button class="btn" data-ok="1">Aprobar</button></div></div>`).join('')
    : '<p>No hay verificaciones pendientes. 🎉</p>';
  $('admList').onclick = async e => {
    const b = e.target.closest('[data-ok]'); if (!b) return; const row = b.closest('.adm');
    row.querySelectorAll('button').forEach(x => x.disabled = true);
    try { await api.adminReview(row.dataset.u, b.dataset.ok === '1'); toast(b.dataset.ok === '1' ? 'Perfil verificado ✅' : 'Verificación rechazada'); if (row.dataset.u === S.user.id) { S.me = await api.getMyProfile(); renderMe(); } openAdmin(); }
    catch (err) { toast(errText(err)); row.querySelectorAll('button').forEach(x => x.disabled = false); }
  };
}
async function loadAdmPh() {
  loadAdmTodo();
  let l = []; try { l = await api.adminQReports(); } catch (e) { $('admPh').innerHTML = ''; return; }
  $('admPh').innerHTML = l.length ? l.map(x => `<div class="adm admph" data-id="${esc(x.id)}"><img alt="" src="${esc(api.photoUrl(x.path))}"><p><b>${esc(x.name)}</b> · ${esc(x.sport)}<br><small>${x.reports} denuncia${x.reports > 1 ? 's' : ''}${x.reason ? ' · «' + esc(x.reason) + '»' : ''}</small></p><div class="two"><button class="btn ghost" data-rm="0">Mantener</button><button class="btn danger" data-rm="1">Quitar foto</button></div></div>`).join('') : '<p>No hay fotos denunciadas. 🎉</p>';
  $('admPh').onclick = async e => { const b = e.target.closest('[data-rm]'); if (!b) return; const row = b.closest('.admph'); row.querySelectorAll('button').forEach(x => x.disabled = true);
    try { await api.adminQReportDone(row.dataset.id, b.dataset.rm === '1'); toast(b.dataset.rm === '1' ? 'Foto quitada' : 'Denuncia descartada'); loadAdmPh(); } catch (err) { toast(errText(err)); row.querySelectorAll('button').forEach(x => x.disabled = false); } };
}
$('meAdmin').onclick = () => { openAdmin(); loadAdmPh(); loadAdmEv(); loadAdmCo(); };

// ---------- valoraciones (solo etiquetas positivas) ----------
const KUDOS = { puntual: 'Puntual', nivel: 'Buen nivel', rollo: 'Buen rollo', motiva: 'Motiva un montón', repetiria: 'Repetiría', explica: 'Explica genial' };
const KKEYS = Object.keys(KUDOS);
function kudosLine(id) {
  const t = S.kst?.[id]; if (!t) return '';
  const top = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 3); if (!top.length) return '';
  return `<div class="kdl">${top.map(([k, n]) => `<span>${esc(KUDOS[k] || k)} <b>${n}</b></span>`).join('')}</div>`;
}
const kGiven = () => { try { return new Set(JSON.parse(localStorage.getItem('nexo-kudos') || '[]')); } catch (e) { return new Set(); } };
const kMark = key => { const s = kGiven(); s.add(key); localStorage.setItem('nexo-kudos', JSON.stringify([...s].slice(-500))); };
function openKudos(people, ref) {
  const given = kGiven(), todo = people.filter(p => !given.has(ref + ':' + p.id));
  if (!todo.length) { toast('Ya has valorado esta quedada. ¡Gracias!'); return; }
  S.kd = { ref, people: todo };
  $('kdTitle').textContent = todo.length === 1 ? `¿Qué tal con ${todo[0].name}?` : '¿Qué tal el grupo?';
  $('kdList').innerHTML = todo.map((p, i) => `<div class="kdrow"><b>${esc(p.name)}</b><div class="chips" id="kd${i}"></div></div>`).join('');
  todo.forEach((p, i) => {
    chips('kd' + i, KKEYS.map(k => KUDOS[k]), [], true);
    $('kd' + i).addEventListener('click', e => { const on = $('kd' + i).querySelectorAll('.chip.on'); if (on.length > 3) { e.target.closest('.chip')?.classList.remove('on'); toast('Como mucho 3 por persona'); } });
  });
  openSheet('shKudos');
}
$('kdSend').onclick = async () => {
  const { ref, people } = S.kd; let sent = 0;
  $('kdSend').disabled = true;
  for (let i = 0; i < people.length; i++) {
    const tags = picked('kd' + i).map(j => KKEYS[j]); if (!tags.length) continue;
    try { await api.giveKudos(people[i].id, ref, tags); sent++; kMark(ref + ':' + people[i].id); }
    catch (e) { if (/Ya has valorado/.test(e.message)) kMark(ref + ':' + people[i].id); else toast(errText(e)); }
  }
  $('kdSend').disabled = false;
  if (sent) { closeSheets(); toast('¡Gracias! Tu valoración aparecerá en su perfil ⭐'); if (S.screen === 'sChat') renderMsgs(true); if (S.screen === 'sQ') renderQ(); }
  else toast('Elige al menos una etiqueta');
};

// ---------- mapa de quedadas (Leaflet + mapa de CARTO/OpenStreetMap) ----------
let leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (!leafletP) leafletP = new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../vendor/leaflet/leaflet.css'; document.head.appendChild(l);
    const css = new Promise(r => { l.onload = r; l.onerror = r; setTimeout(r, 4000); });
    const s = document.createElement('script'); s.src = '../vendor/leaflet/leaflet.js'; s.onload = () => css.then(res); s.onerror = () => { leafletP = null; rej(new Error('No se ha podido cargar el mapa')); }; document.head.appendChild(s);
  });
  return leafletP;
}
function baseMap(el, center, zoom) {
  const m = L.map(el, { zoomControl: false, attributionControl: true }).setView(center, zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  L.control.zoom({ position: 'bottomright' }).addTo(m);
  return m;
}
async function cityCenter(city) {
  const k = (city || '').trim().toLowerCase(); if (!k) return null;
  if (!geoCache.has(k)) geoCache.set(k, fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(city.trim())}`).then(r => r.json()).then(j => j.results?.[0] || null).catch(() => null));
  const g = await geoCache.get(k); return g ? [g.latitude, g.longitude] : null;
}
S.qdMapOn = false;
$('qdMapBtn').onclick = () => { S.qdMapOn = !S.qdMapOn; renderQdView(); };
function renderQdView() {
  $('qdMap').hidden = !S.qdMapOn; $('qdScroll').hidden = S.qdMapOn;
  $('qdMapBtn').classList.toggle('on', S.qdMapOn); $('qdMapBtn').setAttribute('aria-label', S.qdMapOn ? 'Ver en lista' : 'Ver en el mapa');
  if (S.qdMapOn) drawQdMap();
}
async function drawQdMap() {
  const box = $('qdMap');
  try { await loadLeaflet(); } catch (e) { box.innerHTML = `<p class="qinfo no" style="padding:20px">${esc(e.message)}</p>`; return; }
  const list = qdVisible().filter(q => q.lat != null && q.lon != null);
  const center = list.find(q => sameCity(q.city, S.me?.city)) ? [list.find(q => sameCity(q.city, S.me?.city)).lat, list.find(q => sameCity(q.city, S.me?.city)).lon] : (await cityCenter(S.me?.city)) || [40.4168, -3.7038];
  if (!S.qmap) { box.innerHTML = '<div class="mapin" id="qdMapIn"></div><p class="mapnote" id="qdMapNote"></p>'; S.qmap = baseMap($('qdMapIn'), center, 12); S.qlayer = L.layerGroup().addTo(S.qmap); }
  else S.qmap.setView(center, S.qmap.getZoom());
  setTimeout(() => S.qmap.invalidateSize(), 60);
  S.qlayer.clearLayers();
  list.forEach(q => {
    const [, a1, a2] = qTone(q);
    const icon = L.divIcon({ className: 'qpin', html: `<span style="--t1:${a1};--t2:${a2}"><b>${esc(q.sport.slice(0, 14))}</b><i>${q.members}/${q.slots}</i></span>`, iconSize: null, iconAnchor: [0, 0] });
    L.marker([q.lat, q.lon], { icon, keyboard: true, title: `${q.sport} · ${q.when_label}` }).addTo(S.qlayer)
      .bindPopup(`<div class="qpop"><b>${esc(q.sport)}</b><br>${esc(q.when_label)}<br>📍 ${esc(q.place)}<br><button type="button" data-q="${esc(q.id)}">Ver quedada</button></div>`);
  });
  const miss = qdVisible().length - list.length;
  $('qdMapNote').textContent = list.length ? (miss ? `${miss} quedada${miss === 1 ? '' : 's'} sin punto en el mapa: míralas en la lista.` : '') : 'Aún no hay quedadas con punto en el mapa. Al crear una, marca dónde es.';
}
document.addEventListener('click', e => { const b = e.target.closest('.qpop [data-q]'); if (b) openQ(b.dataset.q); });
// elegir el punto al crear una quedada
$('qnPin').onclick = async () => {
  $('qnMap').hidden = false; $('qnPin').hidden = true; hideSug();
  try { await loadLeaflet(); } catch (e) { $('qnMap').innerHTML = `<p class="qinfo no">${esc(e.message)}</p>`; return; }
  const c = S.qnPos ? [S.qnPos.lat, S.qnPos.lon] : (await cityCenter(S.me?.city)) || [40.4168, -3.7038];
  if (!S.qnmap) {
    S.qnmap = baseMap($('qnMap'), c, 14);
    S.qnmap.on('click', ev => pickQnPos(ev.latlng.lat, ev.latlng.lng));
    if (navigator.geolocation) {
      const here = L.control({ position: 'topright' });
      here.onAdd = () => { const b = L.DomUtil.create('button', 'herebtn'); b.type = 'button'; b.textContent = '📍 Estoy aquí'; L.DomEvent.disableClickPropagation(b);
        b.onclick = () => navigator.geolocation.getCurrentPosition(g => { pickQnPos(g.coords.latitude, g.coords.longitude); S.qnmap.setView([g.coords.latitude, g.coords.longitude], 16); }, () => toast('No hemos podido saber dónde estás. Toca el mapa para marcarlo.'), { timeout: 8000 }); return b; };
      here.addTo(S.qnmap);
    }
  } else S.qnmap.setView(c, 14);
  setTimeout(() => S.qnmap.invalidateSize(), 80);
  if (S.qnPos) { setQnPos(S.qnPos.lat, S.qnPos.lon); S.qnmap.setView([S.qnPos.lat, S.qnPos.lon], 16); }
  else { $('qnPinTxt').textContent = 'Toca el mapa para marcar el punto de encuentro, o busca el sitio arriba.'; $('qnPinTxt').hidden = false; }
};
// buscador de sitios con sugerencias (OpenStreetMap, vía Photon)
let sugT = 0, sugN = 0;
$('qnPlace').addEventListener('input', () => { clearTimeout(sugT); const q = $('qnPlace').value.trim(); if (q.length < 3) { hideSug(); return; } sugT = setTimeout(() => findSug(q), 400); });
$('qnPlace').addEventListener('keydown', e => { if (e.key === 'Escape') hideSug(); });
document.addEventListener('click', e => { if (!e.target.closest('.sugw')) hideSug(); });
function hideSug() { $('qnSug').hidden = true; $('qnPlace').setAttribute('aria-expanded', 'false'); }
async function findSug(q) {
  const n = ++sugN, c = (await cityCenter(S.me?.city)) || [40.4168, -3.7038];
  let list = [];
  try {
    const j = await (await fetch(`https://photon.komoot.io/api/?limit=6&lat=${c[0]}&lon=${c[1]}&q=${encodeURIComponent(q)}`)).json();
    list = (j.features || []).map(f => { const p = f.properties || {}, [lon, lat] = f.geometry.coordinates;
      const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' '), sub = [p.name && p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '', p.district || p.locality, p.city || p.county].filter(Boolean).join(', ');
      return { name, sub, lat, lon }; }).filter(x => x.name);
  } catch (e) {
    try { const j = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=es&q=${encodeURIComponent(q + ', ' + (S.me?.city || ''))}`)).json();
      list = j.map(x => ({ name: x.display_name.split(',')[0], sub: x.display_name.split(',').slice(1, 3).join(',').trim(), lat: +x.lat, lon: +x.lon })); } catch (e2) {}
  }
  if (n !== sugN) return;
  S.sug = list;
  $('qnSug').innerHTML = list.length ? list.map((x, i) => `<button type="button" role="option" data-i="${i}"><b>${esc(x.name)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>`).join('') : '<p>No encontramos ese sitio. Escríbelo igual y marca el punto en el mapa.</p>';
  $('qnSug').hidden = false; $('qnPlace').setAttribute('aria-expanded', 'true');
}
$('qnSug').onclick = async e => {
  const b = e.target.closest('[data-i]'); if (!b) return; const x = S.sug[+b.dataset.i];
  $('qnPlace').value = (x.name + (x.sub && !x.sub.startsWith(x.name) ? ', ' + x.sub.split(',')[0] : '')).slice(0, 80); hideSug();
  S.qnPos = { lat: x.lat, lon: x.lon };
  if ($('qnMap').hidden) await $('qnPin').onclick(); else { setQnPos(x.lat, x.lon); S.qnmap.setView([x.lat, x.lon], 16); }
};
function setQnPos(lat, lon) {
  S.qnPos = { lat, lon };
  if (S.qnMarker) S.qnMarker.setLatLng([lat, lon]); else S.qnMarker = L.marker([lat, lon], { icon: L.divIcon({ className: 'qpin me', html: '<span><b>Aquí</b></span>', iconSize: null }) }).addTo(S.qnmap);
  $('qnPinTxt').textContent = '✓ Punto marcado. Puedes tocar otro sitio para cambiarlo.';
}
// al marcar un punto en el mapa, se escribe solo el nombre del sitio en «Dónde» (OpenStreetMap)
let revN = 0;
async function pickQnPos(lat, lon) {
  setQnPos(lat, lon); hideSug();
  const n = ++revN, box = $('qnPlace'), before = box.value, ph = box.dataset.ph || (box.dataset.ph = box.placeholder);
  box.value = ''; box.placeholder = 'Buscando la dirección…';
  const name = await placeName(lat, lon);
  if (n !== revN) return;
  box.placeholder = ph;
  box.value = name || before;
  if (!name) toast('No hemos encontrado el nombre de ese sitio. Escríbelo tú.');
}
async function placeName(lat, lon) {
  try {
    const j = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&addressdetails=1&accept-language=es&lat=${lat}&lon=${lon}`)).json();
    const a = j.address || {}, street = [a.road || a.pedestrian || a.footway || a.path, a.house_number].filter(Boolean).join(' ');
    const main = j.name || street || a.park || a.leisure, zone = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.village || a.town;
    if (main) return [main, zone && zone !== main ? zone : ''].filter(Boolean).join(', ').slice(0, 80);
  } catch (e) {}
  try {
    const f = (await (await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`)).json()).features?.[0]?.properties || {};
    const main = f.name || [f.street, f.housenumber].filter(Boolean).join(' '), zone = f.district || f.locality;
    if (main) return [main, zone && zone !== main ? zone : ''].filter(Boolean).join(', ').slice(0, 80);
  } catch (e) {}
  return '';
}
// si no se marca el punto, se intenta encontrar la dirección automáticamente (OpenStreetMap)
async function findPlace(place, city) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=es&q=${encodeURIComponent(place + ', ' + city)}`);
    const j = await r.json(); return j[0] ? { lat: +j[0].lat, lon: +j[0].lon } : null;
  } catch (e) { return null; }
}

// ---------- quedadas semanales ----------
async function seriesAction(kind) {
  const q = S.q;
  try {
    if (kind === 'join') { const n = await api.joinSeries(q.series_id); toast(n ? `${G('¡Apuntada fija!', '¡Apuntado fijo!', '¡Ya vas cada semana!')} Estás en ${n} semana${n === 1 ? '' : 's'}` : `${G('Apuntada fija', 'Apuntado fijo', 'Ya vas cada semana')}: entrarás en las próximas semanas con plaza`); }
    if (kind === 'leave') { if (!await confirmBox('¿Dejar de ir fijo?', `Te quitamos de las próximas semanas sin penalizar. Si alguna es en menos de 24 h, ${G('sigues apuntada a esa', 'sigues apuntado a esa', 'en esa sigues dentro')}.`, 'Dejar de ir fijo')) return; const n = await api.leaveSeries(q.series_id); toast(`Ya no vas fijo${n ? ` · te hemos quitado de ${n}` : ''}`); }
    if (kind === 'cancel') { if (!await confirmBox('¿Cancelar todas las semanas?', 'Se cancelan todas las próximas quedadas de esta serie. Si alguna es en menos de 24 h y hay gente, resta 15 puntos.', 'Cancelar la serie')) return; const n = await api.cancelSeries(q.series_id); toast(`Serie cancelada (${n} quedada${n === 1 ? '' : 's'})`); }
    await refreshQ();
  } catch (e) { toast(errText(e)); }
}

// ---------- buscar en los chats ----------
let lsT = 0;
$('lsQ').addEventListener('input', () => { clearTimeout(lsT); lsT = setTimeout(runSearch, 250); });
function filterList() {
  const nq = norm($('lsQ').value.trim());
  document.querySelectorAll('#list .li').forEach(b => { const m = S.matches.find(x => x.id === b.dataset.id); b.hidden = !!nq && !norm(m?.other?.name || '').includes(nq); });
}
async function runSearch() {
  const q = $('lsQ').value.trim(), nq = norm(q);
  filterList();
  if (q.length < 2) { $('lsRes').innerHTML = ''; return; }
  let res = []; try { res = await api.searchMessages(q); } catch (e) {}
  res = res.filter(m => S.matches.some(x => x.id === m.match_id));
  const hl = t => { const i = norm(t).indexOf(nq); if (i < 0) return esc(t.slice(0, 90)); const a = Math.max(0, i - 30); return (a ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, i + q.length + 50)); };
  $('lsRes').innerHTML = res.length ? `<h5 class="lgh">Mensajes</h5>${res.map(m => { const mt = S.matches.find(x => x.id === m.match_id); return `<button class="li sr" data-m="${esc(m.match_id)}" data-id="${esc(m.id)}"><div><b>${esc(m.sender === S.user.id ? 'Tú → ' + mt.other.name : mt.other.name)}</b><small>${hl(m.body || '')}</small></div><span class="lim"><time>${timeTxt(m.created_at)}</time></span></button>`; }).join('')}<h5 class="lgh">Chats</h5>` : '';
}
$('lsRes').onclick = e => { const b = e.target.closest('.sr'); if (!b) return; S.flashId = b.dataset.id; openChat(S.matches.find(m => m.id === b.dataset.m)); };

// ---------- modo oscuro ----------
function applyTheme() {
  const t = localStorage.getItem('nexo-theme') || 'light';
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelectorAll('#meTheme button').forEach(b => { b.classList.toggle('on', b.dataset.v === t); b.setAttribute('aria-pressed', b.dataset.v === t); });
}
$('meTheme').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  localStorage.setItem('nexo-theme', b.dataset.v); applyTheme(); setTheme(S.me);
  if (S.qmap) { S.qmap.remove(); S.qmap = null; } if (S.qnmap) { S.qnmap.remove(); S.qnmap = null; S.qnMarker = null; }
};
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { applyTheme(); setTheme(S.screen === 'sDisc' ? null : S.me); });
applyTheme();

// ---------- tu año en Nexo ----------
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
$('meYear').onclick = openYear;
async function openYear() {
  const y = new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear();
  let d; try { d = await api.myYear(y); } catch (e) { toast(errText(e)); return; }
  const n = S.me?.name || '', sp = d.sport;
  const slides = [
    { c: 'g1', h: `<small>${y}</small><h2>Tu año<br>en Nexo</h2><p>${esc(n)}, esto es lo que has movido este año.</p><span class="tap">Toca para seguir →</span>` },
    d.done ? { c: 'g2', h: `<p>Has hecho</p><div class="yn">${d.done}</div><h3>quedada${d.done === 1 ? '' : 's'}</h3><p>con <b>${d.people}</b> persona${d.people === 1 ? '' : 's'} distinta${d.people === 1 ? '' : 's'}.</p>` }
           : { c: 'g2', h: `<h3>Tu aventura empieza ahora</h3><p>Aún no tienes quedadas confirmadas este año. ¡Propón un plan y estrena tu ${y}!</p>` },
    sp ? { c: 'g3', h: `<p>Tu deporte del año</p><h2 class="ysp">${esc(sp)}</h2><p>${d.sports > 1 ? `y has probado <b>${d.sports}</b> deportes distintos` : 'fiel a tu deporte 💪'}</p>` } : null,
    d.streak || d.month ? { c: 'g4', h: `${d.streak ? `<p>Tu mejor racha</p><div class="yn">${d.streak}</div><h3>semana${d.streak === 1 ? '' : 's'} seguidas</h3>` : ''}${d.month ? `<p>Tu mes más activo fue <b>${MES[d.month - 1]}</b></p>` : ''}` } : null,
    { c: 'g5', h: `<p>En la liga sumaste</p><div class="yn">${d.pts}</div><h3>puntos</h3>${d.badges ? `<p>y ganaste <b>${d.badges}</b> insignia${d.badges === 1 ? '' : 's'} de podio 🏅</p>` : ''}${d.top_kudo ? `<p>Lo que más dicen de ti: <b>${esc(KUDOS[d.top_kudo] || d.top_kudo)}</b></p>` : ''}` },
    { c: 'g6', h: `<div class="ypost" id="yPost"><div class="yload">Preparando tu historia…</div></div><div class="ybtns"><button type="button" class="btn yshare" id="yShare">Compartir en historias</button><button type="button" class="ysave" id="ySave">Guardar imagen</button></div>` }
  ].filter(Boolean);
  S.yr = { i: 0, slides, d, y };
  $('yrBars').innerHTML = slides.map(() => '<i><b></b></i>').join('');
  $('yr').hidden = false; showYear();
}
function showYear() {
  const { i, slides } = S.yr, s = slides[i];
  $('yrSlide').className = 'yrs ' + s.c; $('yrSlide').innerHTML = s.h;
  $('yrBars').querySelectorAll('i').forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'now' : '');
  clearTimeout(S.yr.t); if (i < slides.length - 1) S.yr.t = setTimeout(() => { S.yr.i++; showYear(); }, 5000);
  if ($('yShare')) { $('yShare').onclick = e => { e.stopPropagation(); shareYear(); }; $('ySave').onclick = e => { e.stopPropagation(); saveYear(); }; yearPreview(); }
}
async function yearBlob() {
  const Y = S.yr; if (!Y.blob) Y.blob = drawYear(Y.d, Y.y).then(cv => new Promise(r => cv.toBlob(r, 'image/png')));
  return Y.blob;
}
async function yearPreview() {
  const Y = S.yr, blob = await yearBlob(); if (S.yr !== Y || !$('yPost')) return;
  Y.url = Y.url || URL.createObjectURL(blob);
  $('yPost').innerHTML = `<img alt="Tu año en Nexo, listo para compartir" src="${Y.url}">`;
}
function saveYear() {
  yearBlob().then(blob => { const a = document.createElement('a'); a.href = S.yr.url || URL.createObjectURL(blob); a.download = `nexo-${S.yr.y}.png`; a.click(); toast('Imagen guardada: súbela a tu historia de Instagram'); });
}
$('yrSlide').onclick = e => { if (!S.yr || e.target.closest('button')) return; const r = $('yr').getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) S.yr.i = Math.max(0, S.yr.i - 1); else if (S.yr.i < S.yr.slides.length - 1) S.yr.i++; else return; showYear(); };
$('yrX').onclick = () => { clearTimeout(S.yr?.t); $('yr').hidden = true; };
async function shareYear() {
  const { y } = S.yr, blob = await yearBlob(), file = new File([blob], `nexo-${y}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: `Mi ${y} en Nexo` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  saveYear();
}
// la historia (1080×1920): la misma imagen que se ve en pantalla es la que se comparte
async function drawYear(d, y) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  try { await Promise.all(['800 100px Manrope', '700 40px Manrope', 'italic 700 100px Fraunces'].map(f => document.fonts.load(f))); } catch (e) {}
  const t = ['#ebe4fb', '#a898c4', '#7f9cc0', '#5d6b94'], me = S.me || {};   // colores de Nexo, sin dorado
  const F = (w, z, fam = 'Manrope, system-ui, sans-serif') => `${w} ${z}px ${fam}`, SERIF = 'Fraunces, Georgia, serif';
  const fit = (txt, w, z, max, fam) => { g.font = F(w, z, fam); while (g.measureText(txt).width > max && z > 20) { z -= 4; g.font = F(w, z, fam); } return z; };
  const track = (txt, x, yy, sp, align = 'center') => { g.letterSpacing = sp + 'px'; g.textAlign = align; g.fillText(txt, x + (align === 'center' ? sp / 2 : 0), yy); g.letterSpacing = '0px'; };
  const pl = (n, a, b) => (n === 1 ? a : b);
  // fondo: noche profunda teñida con los colores de tu deporte
  const bg = g.createLinearGradient(0, 0, W * .5, H); bg.addColorStop(0, '#151833'); bg.addColorStop(.55, '#2a2d5c'); bg.addColorStop(1, t[3]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, yy, r, c) => { const rg = g.createRadialGradient(x, yy, 0, x, yy, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  g.globalAlpha = .55; glow(920, 380, 640, t[1]); g.globalAlpha = .4; glow(80, 1180, 700, t[2]); g.globalAlpha = .35; glow(1000, 1820, 560, '#a898c4'); g.globalAlpha = 1;
  // grano fino, como una foto
  for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .06})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // arco del logo gigante de fondo
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 64; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-80, 1000); g.quadraticCurveTo(540, 120, 1160, 1000); g.stroke();
  // cabecera: logo + NEXO
  g.font = F(800, 40); g.letterSpacing = '16px'; const nw = g.measureText('NEXO').width - 16; g.letterSpacing = '0px';
  const ms = 58, gap = 22, mx = (W - (ms + gap + nw)) / 2, my = 104, mg = g.createLinearGradient(mx, my, mx + ms, my + ms); mg.addColorStop(0, '#7f9cc0'); mg.addColorStop(1, '#a898c4');
  g.fillStyle = mg; g.beginPath(); g.roundRect(mx, my, ms, ms, 15); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(mx + 15, my + 36); g.quadraticCurveTo(mx + 29, my + 12, mx + 43, my + 36); g.stroke();
  g.fillStyle = '#fff'; [15, 43].forEach(dx => { g.beginPath(); g.arc(mx + dx, my + 37, 5.5, 0, 7); g.fill(); });
  g.font = F(800, 40); track('NEXO', mx + ms + gap, 148, 16, 'left');
  // foto de perfil con aro de historia
  const cx = W / 2, cy = 380, R = 118;
  const ring = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); ring.addColorStop(0, t[1]); ring.addColorStop(.5, t[2]); ring.addColorStop(1, '#a898c4');
  g.fillStyle = ring; g.beginPath(); g.arc(cx, cy, R + 14, 0, 7); g.fill();
  g.fillStyle = '#151833'; g.beginPath(); g.arc(cx, cy, R + 4, 0, 7); g.fill();
  const url = api.photoUrl(me.photo_path);
  const img = url ? await new Promise(r => { const im = new Image(); im.crossOrigin = 'anonymous'; const to = setTimeout(() => r(null), 4000); im.onload = () => { clearTimeout(to); r(im); }; im.onerror = () => { clearTimeout(to); r(null); }; im.src = url; }) : null;
  g.save(); g.beginPath(); g.arc(cx, cy, R - 4, 0, 7); g.clip();
  if (img) { const sc = Math.max((R * 2) / img.width, (R * 2) / img.height), iw = img.width * sc, ih = img.height * sc; g.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih); }
  else { g.fillStyle = t[0]; g.fillRect(cx - R, cy - R, R * 2, R * 2); g.fillStyle = '#17181c'; g.font = F(800, 110); g.textAlign = 'center'; g.fillText((me.name || '?').trim()[0]?.toUpperCase() || '?', cx, cy + 40); }
  g.restore();
  // nombre y año
  g.fillStyle = '#fff'; const nm = (me.name || '').trim(); fit(nm, 800, 64, 860); g.textAlign = 'center'; g.fillText(nm, cx, 590);
  g.fillStyle = 'rgba(255,255,255,.72)'; g.font = F(700, 32); track(`MI ${y} EN MOVIMIENTO`, cx, 646, 9);
  // dato estrella: quedadas
  const gold = g.createLinearGradient(0, 700, 0, 1000); gold.addColorStop(0, '#ffffff'); gold.addColorStop(1, '#d9d2ff'); g.fillStyle = gold;
  const big = String(d.done ?? 0); fit(big, 800, 330, 900); g.letterSpacing = '-12px'; g.textAlign = 'center'; g.fillText(big, cx - 6, 980); g.letterSpacing = '0px';
  g.fillStyle = '#fff'; g.font = F(800, 46); track(pl(d.done, 'QUEDADA', 'QUEDADAS'), cx, 1052, 16);
  // cuatro datos en tarjetas de cristal, rectas
  const stats = [[d.people, pl(d.people, 'persona nueva', 'personas nuevas')], [d.streak, pl(d.streak, 'semana de racha', 'semanas de racha')], [d.pts, pl(d.pts, 'punto en la liga', 'puntos en la liga')], d.kudos != null ? [d.kudos, pl(d.kudos, 'valoración', 'valoraciones')] : [d.sports, pl(d.sports, 'deporte', 'deportes')]];
  stats.forEach(([v, lab], k) => {
    const w = 435, h = 190, x = 90 + (k % 2) * 465, yy = 1130 + Math.floor(k / 2) * 215;
    g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect(x, yy, w, h, 32); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = t[1]; g.fillRect(x + 40, yy + 38, 36, 4);
    g.fillStyle = '#fff'; g.font = F(800, 92); g.textAlign = 'left'; g.letterSpacing = '-3px'; g.fillText(String(v ?? 0), x + 38, yy + 132); g.letterSpacing = '0px';
    g.fillStyle = 'rgba(255,255,255,.7)'; fit(lab.toUpperCase(), 700, 24, w - 80); g.letterSpacing = '3px'; g.fillText(lab.toUpperCase(), x + 40, yy + 168); g.letterSpacing = '0px';
  });
  // deporte del año, recto y sobrio
  if (d.sport) {
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = F(700, 28); track('DEPORTE DEL AÑO', cx, 1612, 9);
    const sp = d.sport.toUpperCase(), z = fit(sp, 800, 120, 860);
    g.fillStyle = '#fff'; g.font = F(800, z); track(sp, cx, 1700 + z * .8, Math.round(z * .12));
  } else { g.fillStyle = '#fff'; g.font = F(800, 72); track('¿QUEDAMOS?', cx, 1770, 10); }
  // pie
  g.fillStyle = 'rgba(255,255,255,.62)'; g.font = F(700, 28); track('nexobalance.github.io/nexo', cx, 1880, 2);
  return cv;
}

// ---------- Nexo Plus ----------
const isPlus = p => !!(p?.plus_until && new Date(p.plus_until) > Date.now());
const plusTag = p => isPlus(p) ? '<span class="plustag" title="Nexo Plus">PLUS</span>' : '';
S.plan = 'year';
function setPlan(k) { S.plan = k; $('plPlans').querySelectorAll('button').forEach(b => { const on = b.dataset.p === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); }
// se abre por encima de lo que haya abierto (por ejemplo, la hoja de crear quedada)
function openPlus(why) {
  $('plWhy').textContent = why || 'Más alcance, más quedadas y más nexos.';
  setPlan(S.plan); $('plGo').disabled = false; $('plGo').textContent = 'Hazte Plus';
  $('shPlus').classList.add('show'); $('shade').classList.add('show');
}
$('plPlans').onclick = e => { const b = e.target.closest('[data-p]'); if (b) setPlan(b.dataset.p); };
$('plNo').onclick = () => { $('shPlus').classList.remove('show'); if (!document.querySelector('.sheet.show')) $('shade').classList.remove('show'); };
$('plGo').onclick = async () => {
  $('plGo').disabled = true; $('plGo').textContent = 'Abriendo el pago seguro…';
  try { const url = await api.pay('checkout', S.plan); if (url.startsWith('#')) { location.hash = url; openFromHash(); } else location.href = url; }
  catch (e) { toast(errText(e)); $('plGo').disabled = false; $('plGo').textContent = 'Hazte Plus'; }
};
async function plusReturn(kind) {
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  closeSheets();
  if (kind === 'no') { toast('Pago cancelado: no se te ha cobrado nada'); return; }
  // Stripe tarda unos segundos en avisar: comprobamos varias veces
  for (let i = 0; i < 8; i++) {
    try { S.me = await api.getMyProfile(); } catch (e) {}
    if (kind === 'ok' ? isPlus(S.me) : !isPlus(S.me)) break;
    await new Promise(r => setTimeout(r, 2000));
  }
  renderMe();
  if (kind === 'fin') toast('Suscripción cancelada (demo)');
  else toast(isPlus(S.me) ? '¡Ya eres Nexo Plus! ⭐ Gracias por apoyar Nexo' : 'Pago recibido. Tu Plus se activará en unos minutos');
}
function renderPlusBtn() {
  const b = $('mePlus'), on = isPlus(S.me);
  b.classList.toggle('on', on);
  b.innerHTML = on ? `<b>Eres Nexo Plus</b><small>Activo hasta el ${new Date(S.me.plus_until).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} · Gestionar suscripción</small>`
    : '<b>Hazte Nexo Plus</b><small>Perfiles sin límite, súper nexos, deshacer y mucho más</small>';
}
$('mePlus').onclick = async () => {
  if (!isPlus(S.me)) { openPlus(); return; }
  try { const url = await api.pay('portal'); if (url.startsWith('#')) { location.hash = url; openFromHash(); } else location.href = url; }
  catch (e) { toast(errText(e)); }
};
// deshacer
$('dPlus').onclick = () => { renderMe(); show('sSet'); };
$('dUndo').onclick = async () => {
  if (!isPlus(S.me)) { openPlus('¿Has pasado a alguien sin querer? Con Plus puedes deshacerlo.'); return; }
  const p = S.lastSwiped; if (!p) { toast('No hay nada que deshacer'); return; }
  try { await api.undoSwipe(); S.lastSwiped = null; S.pool = [p, ...S.pool.filter(x => x.id !== p.id)]; S.pinTop = p.id; renderDeck(); toast(`${p.name} vuelve a estar aquí`); }
  catch (e) { toast(errText(e)); }
};
// quedadas semanales: solo Plus
$('qnWeekly').addEventListener('change', e => { if (e.target.checked && !isPlus(S.me)) { e.target.checked = false; openPlus('Crea el plan una vez y se repite cada semana: las quedadas semanales son de Nexo Plus.'); } });

// ---------- QR de asistencia en las quedadas ----------
const qrWindow = q => { const t = new Date(q.at_utc).getTime(), n = Date.now(); return q.status === 'open' && n >= t - 36e5 && n <= t + 6 * 36e5; };
function qrActions(q) {
  if (!q.mine || q.status !== 'open') return '';
  const me = S.qmem.find(m => m.user_id === S.user.id);
  if (!qrWindow(q)) return new Date(q.at_utc) > Date.now() ? '<p class="qinfo">📲 El día de la quedada, desde 1 hora antes, confirmaréis la asistencia con un QR.</p>' : '';
  if (q.hosting) return '<button class="btn" id="qQR">📲 Mostrar QR de asistencia</button>';
  if (me?.checked_in) return '<p class="qinfo ok">✅ Has confirmado que estás en la quedada</p>';
  return '<button class="btn" id="qScan">📷 Escanear QR</button>';
}
let qrLib = null;
const loadQR = () => window.qrcode ? Promise.resolve() : (qrLib = qrLib || new Promise((res, rej) => { const s = document.createElement('script'); s.src = '../vendor/qrcode/qrcode.js'; s.onload = res; s.onerror = () => { qrLib = null; rej(new Error('No se ha podido cargar el QR')); }; document.head.appendChild(s); }));
async function showQR() {
  const q = S.q; $('qrBox').innerHTML = '<div class="spin"></div>'; $('qrCount').textContent = ''; openSheet('shQR');
  let code; try { [code] = await Promise.all([api.qrCode(q.id), loadQR()]); } catch (e) { $('qrBox').innerHTML = `<p class="qinfo no">${esc(errText(e))}</p>`; return; }
  const url = location.origin + location.pathname + '#qr=' + q.id + '.' + code, qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  const tick = async () => {
    if (!$('shQR').classList.contains('show')) { clearInterval(S.qrT); return; }
    try { S.qmem = await api.qMembers(q.id); S.qd = await api.quedadas(); const q2 = S.qd.find(x => x.id === q.id); if (q2) S.q = q2; } catch (e) {}
    if (S.q.status === 'done') { qrDone(); return; }
    const n = S.qmem.filter(m => m.checked_in).length, miss = S.qmem.filter(m => !m.checked_in);
    $('qrCount').innerHTML = `<b>${n} de ${S.qmem.length}</b> ya ${n === 1 ? 'ha' : 'han'} llegado ✅<br><small>${miss.length ? 'Faltan: ' + esc(miss.map(m => m.profile.name).join(', ')) : '¡Estáis todos!'}</small>`
      + (n >= 2 && miss.length ? '<button type="button" class="btn" id="qrOk">Confirmar ya la quedada</button><small class="qrnote">Quien no ha escaneado contará como «no vino».</small>' : '');
    if ($('qrOk')) $('qrOk').onclick = async () => {
      if (!await confirmBox('¿Confirmar ya?', `${miss.map(m => m.profile.name).join(', ')} no ha${miss.length === 1 ? '' : 'n'} escaneado y contará${miss.length === 1 ? '' : 'n'} como «no vino» (−20 en la liga).`, 'Confirmar')) { openSheet('shQR'); return; }
      try { await api.qrConfirm(q.id); S.q = { ...S.q, status: 'done' }; openSheet('shQR'); qrDone(); } catch (e) { toast(errText(e)); openSheet('shQR'); }
    };
  };
  clearInterval(S.qrT); tick(); S.qrT = setInterval(tick, 4000);
}
function qrDone() {
  clearInterval(S.qrT);
  $('qrBox').innerHTML = '<div class="qrdone"><span>✅</span><b>¡Quedada confirmada!</b><small>Sumáis la quedada en la liga 🏆</small></div>';
  $('qrCount').innerHTML = '';
  toast('✅ ¡Quedada confirmada! Puntos sumados en la liga');
}
$('qrClose').onclick = () => { closeSheets(); clearInterval(S.qrT); if (S.screen === 'sQ') renderQ(); };
async function qrCheckIn(id, code) {
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  try {
    const sport = await api.checkIn(id, code); let done = false;
    try { S.qd = await api.quedadas(); done = S.qd.find(x => x.id === id)?.status === 'done'; } catch (e) {}
    toast(done ? '✅ ¡Quedada confirmada! Sumas la quedada en la liga 🏆' : `✅ ¡Asistencia confirmada! Disfruta del ${String(sport || '').toLowerCase() || 'plan'}`);
  }
  catch (e) { toast(errText(e)); }
  openQ(id);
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
    try { const r = await det.detect(v), raw = r[0]?.rawValue || '', c = raw.match(/cqr=([0-9a-z-]+)\.([0-9a-z]+)/i), m = !c && raw.match(/qr=([0-9a-z-]+)\.([0-9a-z]+)/i);
      if (c) { stopScan(); coCheckIn(c[1], c[2]); return; } if (m) { stopScan(); qrCheckIn(m[1], m[2]); return; } } catch (e) {}
    setTimeout(loop, 250);
  };
  loop();
}
function stopScan() { $('scanTxt').textContent = 'Apunta al QR de quien organiza'; $('scan').hidden = true; S.scanStream?.getTracks().forEach(t => t.stop()); S.scanStream = null; }
$('scanX').onclick = stopScan;
$('scanHelpOk').onclick = closeSheets;

// ---------- Coach suplente ----------
// Un box publica una clase que se ha quedado sin coach; Nexo avisa a coaches verificados de su ciudad.
// El primero que acepta se la queda, ficha con el QR del box al llegar y el box le valora.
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
$('coBack').onclick = () => { clearInterval(S.coT); renderMe(); show('sMe'); };
$('meCoach').onclick = () => openCoach();
function renderCoach() {
  clearInterval(S.coT);
  S.coT = setInterval(() => { if (S.screen !== 'sCoach') { clearInterval(S.coT); return; } if (!document.querySelector('.sheet.show')) S.co.mode === 'box' ? loadCoBox() : loadCoCoach(); }, 10000);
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
    <p>${rej ? 'Revisa los datos y vuelve a enviarlos. Si tienes dudas, escríbenos desde Ajustes.' : 'Lo revisamos a mano para que solo haya boxes y coaches de verdad. Te avisaremos al terminar.'}</p></div>`;
}

// ---- modo box ----
function boxForm(b) {
  return `<form class="coform" id="coBoxF"><label class="field"><span>Nombre del box o centro</span><input class="in" id="coBoxN" maxlength="60" required value="${esc(b?.name || '')}" placeholder="Ej.: Box Norte"></label>
    <label class="field"><span>Dirección <em class="opt">(la ve el coach que acepte)</em></span><input class="in" id="coBoxA" maxlength="120" value="${esc(b?.address || '')}" placeholder="Calle y número"></label>
    <p class="cosub">Ciudad: <b>${esc(S.me?.city || '')}</b>${S.me?.zone ? ' · ' + esc(S.me.zone) : ''}. Se cambia desde Editar perfil.</p>
    <p class="qinfo no" id="coBoxE" hidden></p><button class="btn" type="submit">${b ? 'Guardar' : 'Enviar para verificar'}</button></form>`;
}
function bindBoxForm() {
  $('coBoxF').onsubmit = async e => {
    e.preventDefault(); const n = $('coBoxN').value.trim(), btn = e.submitter || $('coBoxF').querySelector('button');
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
  const fiable = c.done + c.drops ? `${c.done}/${c.done + c.drops} sin fallar` : 'Nuevo en Coach suplente';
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
    if (a === 'scan') { $('scanTxt').textContent = 'Apunta al QR que te enseña el box'; return startScan(); }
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
  const d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, h = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  $('coSheet').innerHTML = `<h4>Cubrir una clase</h4><p>Avisamos al momento a coaches verificados de ${esc(S.co.me.box.city)}.</p>
    <form id="coNewF"><label class="l">Disciplina</label><div class="chips" id="coD"></div>
    <div class="two cotwo"><label class="field"><span>Día</span><input class="in" type="date" id="coDay" value="${d}" required></label><label class="field"><span>Hora</span><input class="in" type="time" id="coHour" value="${h}" required></label></div>
    <div class="two cotwo"><label class="field"><span>Duración</span><select class="in" id="coMin"><option value="45">45 min</option><option value="60" selected>60 min</option><option value="90">90 min</option><option value="120">2 horas</option></select></label>
    <label class="field"><span>Personas apuntadas</span><input class="in" type="number" id="coSize" min="1" max="60" value="12" required></label></div>
    <label class="l">Nivel del grupo</label><div class="chips" id="coL"></div>
    <label class="sw">Pedir CrossFit Level 1 o superior<input type="checkbox" id="coL1"></label>
    <label class="field"><span>Pago al coach (€)</span><input class="in" type="number" id="coPay" min="5" max="300" step="0.5" value="25" required></label>
    <label class="field"><span>Notas <em class="opt">(opcional)</em></span><textarea id="coNotes" rows="2" maxlength="300" placeholder="Ej.: el WOD está en la pizarra"></textarea></label>
    <p class="qinfo no" id="coNewE" hidden></p><button class="btn" type="submit">${CO_BOLT} Avisar a coaches ahora</button><button class="btn ghost" type="button" id="coNewX">Cancelar</button></form>`;
  chips('coD', CO_DISC, [0]); chips('coL', CO_LVL, [1]);
  openSheet('shCo');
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
    <label class="l">Lo mejor</label><div class="chips" id="coTg"></div>
    <label class="sw">Añadir a mi banquillo · recibirá tus avisos la primera<input type="checkbox" id="coBn" checked></label>
    <p class="copay">Págale <b>${eur(r.pay_eur)}</b> como lo hagáis siempre. Pronto se podrá pagar desde Nexo.</p>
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
  const on = c ? c.disciplines.map(d => CO_DISC.indexOf(d)).filter(i => i >= 0) : [0];
  return `<form class="coform" id="coCoF"><label class="l">¿Qué clases puedes dar?</label><div class="chips" id="coCoD"></div>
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

// ---- administración: boxes y coaches por verificar ----
async function loadAdmCo() {
  let d = { boxes: [], coaches: [] }; try { d = await api.adminCoachPending(); } catch (e) {}
  const rows = [...(d.boxes || []).map(b => `<div class="adm admco" data-k="box" data-id="${esc(b.id)}"><p><b>🏋️ ${esc(b.name)}</b> · ${esc(b.city)}${b.zone ? ' · ' + esc(b.zone) : ''}<br><small>${esc(b.address || 'Sin dirección')} · lo da de alta ${esc(b.owner_name)}</small></p><div class="two"><button class="btn ghost" data-ok="0">Rechazar</button><button class="btn" data-ok="1">Aprobar</button></div></div>`),
    ...(d.coaches || []).map(c => `<div class="adm admco" data-k="coach" data-id="${esc(c.id)}"><p><b>🧑‍🏫 ${esc(c.name)}</b> · ${esc(c.city)}<br><small>${esc((c.disciplines || []).join(', '))}${c.has_l1 ? ' · dice tener Level 1' : ''}</small><br><small>«${esc(c.certs)}»</small></p><div class="two"><button class="btn ghost" data-ok="0">Rechazar</button><button class="btn" data-ok="1">Aprobar</button></div></div>`)];
  $('admCo').innerHTML = rows.length ? rows.join('') : '<p>No hay boxes ni coaches por verificar.</p>';
  $('admCo').onclick = async e => {
    const b = e.target.closest('[data-ok]'); if (!b) return; const row = b.closest('.admco'); row.querySelectorAll('button').forEach(x => x.disabled = true);
    try { await api.adminCoachReview(row.dataset.k, row.dataset.id, b.dataset.ok === '1'); toast(b.dataset.ok === '1' ? 'Aprobado ✅' : 'Rechazado'); loadAdmCo(); loadAdmTodo(); }
    catch (err) { toast(errText(err)); row.querySelectorAll('button').forEach(x => x.disabled = false); }
  };
}

// ---------- barra inferior ----------
$('tabbar').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (S.screen === 'sQ' && S.q) markQSeen(S.q.id);
  const t = b.dataset.t; if (t === 'sMe') renderMe(); if (t === 'sList') loadMatches(); if (t === 'sDisc') renderDeck(); if (t === 'sQd') { loadQd().then(loadQUnread); loadAlertDot(); } if (t === 'sLiga') loadLiga();
  show(t);
};

boot();
}

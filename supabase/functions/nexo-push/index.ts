// =============================================================
//  NEXO · función de avisos (Supabase Edge Function "nexo-push")
//
//  - GET  → devuelve la clave pública de avisos (la crea la primera vez).
//  - POST → la llama la base de datos cuando hay un mensaje, un nexo o
//           una quedada relámpago, un evento sugerido o una clase de
//           Coach suplente ({ table, id }) y envía el aviso al
//           móvil de quien corresponda.
//
//  No hace falta configurar ninguna clave: las claves de avisos se
//  generan solas y se guardan en la tabla privada push_config.
//  Cada mensaje/nexo solo se avisa una vez (tabla push_sent), así que
//  aunque alguien llamase a la función a mano no podría repetir avisos.
// =============================================================
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const APP = 'https://nexobalance.github.io/nexo/';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

let cached: { public_key: string; private_key: string } | null = null;
async function vapid() {
  if (cached) return cached;
  let { data } = await sb.from('push_config').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await sb.from('push_config').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
    ({ data } = await sb.from('push_config').select('public_key, private_key').eq('id', 1).single());
  }
  cached = data!;
  webpush.setVapidDetails(APP, cached.public_key, cached.private_key);
  return cached;
}

const cut = (t: string, n = 120) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
type Note = { user: string; title: string; body: string; tag: string; url: string };

async function notesFor(table: string, id: string): Promise<Note[]> {
  if (table === 'messages') {
    const { data: msg } = await sb.from('messages').select('*').eq('id', id).maybeSingle();
    if (!msg) return [];
    const { data: m } = await sb.from('matches').select('*').eq('id', msg.match_id).maybeSingle();
    if (!m) return [];
    const to = m.user_a === msg.sender ? m.user_b : m.user_a;
    const { data: from } = await sb.from('profiles').select('name').eq('id', msg.sender).maybeSingle();
    const name = from?.name || 'Tu nexo';
    let body = msg.body || '';
    if (msg.plan) body = `Te propone un plan: ${msg.plan.sport} · ${msg.plan.when}`;
    else if (msg.media?.type === 'audio') body = '🎤 Te ha enviado un audio';
    else if (msg.media?.type === 'image') body = msg.media.once ? '📷 Te ha enviado una foto de ver una vez' : '📷 Te ha enviado una foto';
    return [{ user: to, title: name, body: cut(body), tag: 'chat-' + m.id, url: `${APP}#chat=${m.id}` }];
  }
  if (table === 'matches') {
    const { data: m } = await sb.from('matches').select('*').eq('id', id).maybeSingle();
    if (!m) return [];
    const { data: ps } = await sb.from('profiles').select('id, name').in('id', [m.user_a, m.user_b]);
    const nameOf = (u: string) => ps?.find(p => p.id === u)?.name || 'alguien';
    return [m.user_a, m.user_b].map(u => ({
      user: u, title: '¡Nuevo nexo! 🎉', body: `${nameOf(u === m.user_a ? m.user_b : m.user_a)} también quiere hacer deporte contigo. ¡Escríbele!`,
      tag: 'match-' + m.id, url: `${APP}#chat=${m.id}`
    }));
  }
  if (table === 'quedada_messages') {
    const { data: msg } = await sb.from('quedada_messages').select('*').eq('id', id).maybeSingle();
    if (!msg) return [];
    const { data: q } = await sb.from('quedadas').select('*').eq('id', msg.quedada_id).maybeSingle();
    const { data: mem } = await sb.from('quedada_members').select('user_id').eq('quedada_id', msg.quedada_id);
    const { data: from } = await sb.from('profiles').select('name').eq('id', msg.sender).maybeSingle();
    if (!q) return [];
    return (mem || []).filter(x => x.user_id !== msg.sender).map(x => ({
      user: x.user_id, title: `${q.sport} · ${q.when_label}`, body: cut(`${from?.name || 'Alguien'}: ${msg.body}`), tag: 'q-' + q.id, url: `${APP}#q=${q.id}`
    }));
  }
  return [];
}

// alguien se apunta a una quedada → aviso a quien organiza
async function joinNote(qid: string, user: string): Promise<Note[]> {
  const { data: q } = await sb.from('quedadas').select('*').eq('id', qid).maybeSingle();
  if (!q || q.host === user) return [];
  const { data: mem } = await sb.from('quedada_members').select('user_id').eq('quedada_id', qid);
  if (!mem?.some(x => x.user_id === user)) return [];
  const { data: p } = await sb.from('profiles').select('name').eq('id', user).maybeSingle();
  return [{ user: q.host, title: '¡Alguien se apunta! 🙌', body: `${p?.name || 'Alguien'} se ha apuntado a tu quedada de ${q.sport} (${mem.length}/${q.slots})`, tag: 'q-' + q.id, url: `${APP}#q=${q.id}` }];
}

// quedada relámpago → aviso a la gente de la ciudad que hace ese deporte (primero quien quiere entrenar hoy)
async function flashNotes(qid: string): Promise<Note[]> {
  const { data: q } = await sb.from('quedadas').select('*').eq('id', qid).maybeSingle();
  if (!q || !q.flash || q.private || q.status !== 'open' || new Date(q.at_utc) < new Date()) return [];
  const { data: host } = await sb.from('profiles').select('name').eq('id', q.host).maybeSingle();
  const { data: mem } = await sb.from('quedada_members').select('user_id').eq('quedada_id', qid);
  const { data: bl } = await sb.from('blocks').select('blocker, blocked').or(`blocker.eq.${q.host},blocked.eq.${q.host}`);
  const skip = new Set<string>([q.host, ...(mem || []).map(x => x.user_id), ...(bl || []).flatMap(b => [b.blocker, b.blocked])]);
  const { data: ps } = await sb.from('profiles').select('id, sports, available_until').ilike('city', q.city.trim()).limit(1000);
  const now = Date.now(), free = q.slots - (mem || []).length;
  const who = (ps || []).filter(p => !skip.has(p.id) && p.sports && Object.prototype.hasOwnProperty.call(p.sports, q.sport))
    .sort((a, b) => +(new Date(b.available_until || 0).getTime() > now) - +(new Date(a.available_until || 0).getTime() > now)).slice(0, 80);
  const hora = new Date(q.at_utc).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  return who.map(p => ({ user: p.id, title: `⚡ ${q.sport} hoy a las ${hora}`,
    body: cut(`${host?.name || 'Alguien'} busca gente en ${q.place}. ${free === 1 ? 'Queda 1 plaza' : `Quedan ${free} plazas`}: ¡apúntate!`),
    tag: 'q-' + q.id, url: `${APP}#q=${q.id}` }));
}

// alertas a medida: deporte, días, franja horaria y «solo relámpago»
async function alertNotes(qid: string, isFlash: boolean): Promise<Note[]> {
  const { data: q } = await sb.from('quedadas').select('*').eq('id', qid).maybeSingle();
  if (!q || q.private || q.status !== 'open' || new Date(q.at_utc) < new Date()) return [];
  const { data: al } = await sb.from('quedada_alerts').select('*').eq('active', true).ilike('city', q.city.trim()).limit(2000);
  if (!al?.length) return [];
  const { data: host } = await sb.from('profiles').select('name').eq('id', q.host).maybeSingle();
  const { data: mem } = await sb.from('quedada_members').select('user_id').eq('quedada_id', qid);
  const { data: bl } = await sb.from('blocks').select('blocker, blocked').or(`blocker.eq.${q.host},blocked.eq.${q.host}`);
  const skip = new Set<string>([q.host, ...(mem || []).map(x => x.user_id), ...(bl || []).flatMap(b => [b.blocker, b.blocked])]);
  const at = new Date(q.at_utc), tz = 'Europe/Madrid';
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(at.toLocaleDateString('en-US', { weekday: 'short', timeZone: tz })) + 1;
  const h = +at.toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: tz }).slice(0, 2);
  const fits = (a: any) => !skip.has(a.user_id) && (!a.only_flash || isFlash)
    && (!a.sports?.length || a.sports.includes(q.sport)) && (!a.days?.length || a.days.includes(wd)) && h >= a.from_h && h < a.to_h;
  const users = [...new Set(al.filter(fits).map(a => a.user_id as string))].slice(0, 200);
  const cuando = at.toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: tz });
  return users.map(u => ({ user: u, title: `${isFlash ? '⚡' : '🔔'} ${q.sport} · ${cuando}`,
    body: cut(`${host?.name || 'Alguien'} ${isFlash ? 'busca gente ya' : 'ha creado una quedada'} en ${q.place}. Encaja con tu alerta.`),
    tag: 'q-' + q.id, url: `${APP}#q=${q.id}` }));
}
// eventos: sugerencia nueva → administradoras; publicado → quien lo sugirió
async function eventNotes(id: string): Promise<{ kind: string; notes: Note[] }> {
  const { data: e } = await sb.from('events').select('*').eq('id', id).maybeSingle();
  if (!e) return { kind: '', notes: [] };
  const cuando = new Date(e.at_utc).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  if (e.status === 'pending') {
    const { data: ad } = await sb.from('admins').select('user_id');
    const { data: by } = await sb.from('profiles').select('name').eq('id', e.created_by).maybeSingle();
    return { kind: 'evnew', notes: (ad || []).filter(a => a.user_id !== e.created_by).map(a => ({ user: a.user_id, title: '📝 Evento por revisar',
      body: cut(`${by?.name || 'Alguien'} sugiere «${e.title}» (${e.sport}) · ${cuando} · ${e.city}`), tag: 'adm-ev', url: `${APP}#admin` })) };
  }
  if (e.status === 'ok' && e.created_by) {
    const { data: isAd } = await sb.from('admins').select('user_id').eq('user_id', e.created_by).maybeSingle();
    if (isAd) return { kind: '', notes: [] };   // lo creó una administradora: ya está publicado
    return { kind: 'evok', notes: [{ user: e.created_by, title: '🎉 Tu evento ya está publicado',
      body: cut(`«${e.title}» ya sale en Eventos de ${e.city}. ¡Comparte y a ver quién se apunta!`), tag: 'ev-' + e.id, url: `${APP}#eventos` }] };
  }
  return { kind: '', notes: [] };
}

// Coach suplente: clase urgente → coaches que encajan; aceptada / fichaje → el box; cancelada / valorada → el coach
async function coverNotes(id: string): Promise<{ kind: string; notes: Note[] }> {
  const none = { kind: '', notes: [] as Note[] };
  const { data: r } = await sb.from('cover_requests').select('*').eq('id', id).maybeSingle();
  if (!r) return none;
  const { data: b } = await sb.from('boxes').select('*').eq('id', r.box_id).maybeSingle();
  if (!b) return none;
  const cuando = new Date(r.starts_at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  const url = `${APP}#coach`;
  const coachName = async () => (r.coach_id ? (await sb.from('profiles').select('name').eq('id', r.coach_id).maybeSingle()).data?.name : '') || 'El coach';
  if (r.status === 'open' && !r.coach_id) {
    if (new Date(r.starts_at).getTime() < Date.now()) return none;
    const { data: el } = await sb.rpc('cover_eligible', { p_req: id });
    const list = ((el || []) as Array<{ user_id: string; bench: boolean }>).sort((x, y) => Number(y.bench) - Number(x.bench));
    return { kind: 'cvopen' + (r.reopened || 0), notes: list.map(e => ({ user: e.user_id, title: `⚡ Clase urgente: ${r.discipline} · ${cuando}`,
      body: cut(`${b.name}${b.zone ? ' · ' + b.zone : ''} · ${Number(r.pay_eur)} €. ${e.bench ? 'Estás en su banquillo. ' : ''}La primera persona que acepte se la queda.`), tag: 'cv-' + id, url })) };
  }
  if (r.status === 'filled' && r.coach_id && !r.checkin_at)
    return { kind: 'cvacc:' + r.coach_id, notes: [{ user: b.owner, title: '✅ Clase cubierta', body: cut(`${await coachName()} cubre tu clase de ${r.discipline} (${cuando}).`), tag: 'cv-' + id, url }] };
  if (r.status === 'filled' && r.checkin_at)
    return { kind: 'cvin', notes: [{ user: b.owner, title: '📍 Ya ha llegado', body: cut(`${await coachName()} ha fichado en ${b.name} para la clase de ${r.discipline}.`), tag: 'cv-' + id, url }] };
  if (r.status === 'cancelled' && r.coach_id) {
    const { data: d } = await sb.from('cover_drops').select('kind').eq('request_id', id).eq('coach_id', r.coach_id).maybeSingle();
    return { kind: 'cvcan', notes: [{ user: r.coach_id, title: d?.kind === 'noshow' ? '⚠️ Clase marcada como «no viniste»' : '❌ Clase cancelada',
      body: cut(`${b.name} · ${r.discipline} · ${cuando}`), tag: 'cv-' + id, url }] };
  }
  if (r.status === 'done' && r.coach_id)
    return { kind: 'cvdone', notes: [{ user: r.coach_id, title: `⭐ ${b.name} te ha valorado con ${r.rating}`, body: cut(`${r.discipline} · ${cuando} · ${Number(r.pay_eur)} €`), tag: 'cv-' + id, url }] };
  return none;
}

// una sola notificación por persona y quedada (aunque encaje por varios motivos)
async function onceEach(qid: string, notes: Note[]) {
  let sent = 0; const done = new Set<string>();
  for (const n of notes) { if (done.has(n.user)) continue; done.add(n.user); if (await once('qn:' + n.user, qid)) sent += await deliver(n); }
  return sent;
}

// recordatorios 2 horas antes (los llama el reloj automático cada 10 minutos)
async function reminders(): Promise<Array<{ kind: string; id: string; notes: Note[] }>> {
  const now = new Date(), soon = new Date(now.getTime() + 2 * 3600e3), out: Array<{ kind: string; id: string; notes: Note[] }> = [];
  const { data: plans } = await sb.from('messages').select('*').eq('plan->>status', 'accepted')
    .gt('plan->>at_utc', now.toISOString()).lte('plan->>at_utc', soon.toISOString()).limit(500);
  for (const msg of plans || []) {
    const { data: m } = await sb.from('matches').select('*').eq('id', msg.match_id).maybeSingle();
    if (!m) continue;
    const { data: ps } = await sb.from('profiles').select('id, name').in('id', [m.user_a, m.user_b]);
    const nameOf = (u: string) => ps?.find(p => p.id === u)?.name || 'tu nexo';
    out.push({ kind: 'reminder', id: msg.id, notes: [m.user_a, m.user_b].map(u => ({
      user: u, title: `⏰ Hoy: ${msg.plan.sport} con ${nameOf(u === m.user_a ? m.user_b : m.user_a)}`,
      body: `${msg.plan.when}${msg.plan.place ? ' · ' + msg.plan.place : ''}. ¡No faltes!`, tag: 'rem-' + msg.id, url: `${APP}#chat=${m.id}` })) });
  }
  const { data: qs } = await sb.from('quedadas').select('*').eq('status', 'open').gt('at_utc', now.toISOString()).lte('at_utc', soon.toISOString()).limit(500);
  for (const q of qs || []) {
    const { data: mem } = await sb.from('quedada_members').select('user_id').eq('quedada_id', q.id);
    out.push({ kind: 'qreminder', id: q.id, notes: (mem || []).map(x => ({
      user: x.user_id, title: `⏰ Hoy: quedada de ${q.sport}`, body: `${q.when_label} · ${q.place}. ¡Te esperan!`, tag: 'q-' + q.id, url: `${APP}#q=${q.id}` })) });
  }
  return out;
}

async function deliver(n: Note) {
  let sent = 0;
  const { data: subs } = await sb.from('push_subs').select('endpoint, p256dh, auth').eq('user_id', n.user);
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: n.title, body: n.body, tag: n.tag, url: n.url }), { TTL: 6 * 3600, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint); // el móvil ya no acepta avisos
      else console.error('push', code, (e as Error).message);
    }
  }
  return sent;
}
const once = async (kind: string, id: string) => !(await sb.from('push_sent').insert({ kind, id })).error;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const k = await vapid();
    if (req.method === 'GET') return json({ publicKey: k.public_key });
    if (req.method !== 'POST') return json({ error: 'método no permitido' }, 405);

    const { table, id, user } = await req.json().catch(() => ({}));
    const uuid = (x: unknown) => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x);
    let sent = 0;

    if (table === 'reminders') {
      for (const r of await reminders()) if (await once(r.kind, r.id)) for (const n of r.notes) sent += await deliver(n);
      return json({ sent });
    }
    if (table === 'flash') {
      if (!uuid(id)) return json({ error: 'petición no válida' }, 400);
      if (!(await once('flash', id))) return json({ sent: 0, reason: 'ya avisado' });
      sent = await onceEach(id, [...await flashNotes(id), ...await alertNotes(id, true)]);
      return json({ sent });
    }
    if (table === 'quedadas') {
      if (!uuid(id)) return json({ error: 'petición no válida' }, 400);
      if (!(await once('qnew', id))) return json({ sent: 0, reason: 'ya avisado' });
      sent = await onceEach(id, await alertNotes(id, false));
      return json({ sent });
    }
    if (table === 'events') {
      if (!uuid(id)) return json({ error: 'petición no válida' }, 400);
      const r = await eventNotes(id);
      if (!r.kind || !(await once(r.kind, id))) return json({ sent: 0 });
      for (const n of r.notes) sent += await deliver(n);
      return json({ sent });
    }
    if (table === 'cover_requests') {
      if (!uuid(id)) return json({ error: 'petición no válida' }, 400);
      const r = await coverNotes(id);
      if (!r.kind || !(await once(r.kind, id))) return json({ sent: 0 });
      for (const n of r.notes) sent += await deliver(n);
      return json({ sent });
    }
    if (table === 'quedada_members') {
      if (!uuid(id) || !uuid(user)) return json({ error: 'petición no válida' }, 400);
      if (!(await once('qjoin:' + user, id))) return json({ sent: 0, reason: 'ya avisado' });
      for (const n of await joinNote(id, user)) sent += await deliver(n);
      return json({ sent });
    }
    if (!['messages', 'matches', 'quedada_messages'].includes(table) || !uuid(id)) return json({ error: 'petición no válida' }, 400);
    // solo una vez por mensaje / nexo
    if (!(await once(table, id))) return json({ sent: 0, reason: 'ya avisado' });
    for (const n of await notesFor(table, id)) sent += await deliver(n);
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

// =============================================================
//  NEXO · función de avisos (Supabase Edge Function "nexo-push")
//
//  - GET  → devuelve la clave pública de avisos (la crea la primera vez).
//  - POST → la llama la base de datos cuando hay un mensaje o un nexo
//           nuevo ({ table, id }) y envía el aviso al móvil de quien
//           corresponda.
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
  return [];
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const k = await vapid();
    if (req.method === 'GET') return json({ publicKey: k.public_key });
    if (req.method !== 'POST') return json({ error: 'método no permitido' }, 405);

    const { table, id } = await req.json().catch(() => ({}));
    if (!['messages', 'matches'].includes(table) || typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'petición no válida' }, 400);

    // solo una vez por mensaje / nexo
    const { error: dup } = await sb.from('push_sent').insert({ kind: table, id });
    if (dup) return json({ sent: 0, reason: dup.code === '23505' ? 'ya avisado' : dup.message });

    let sent = 0;
    for (const n of await notesFor(table, id)) {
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
    }
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

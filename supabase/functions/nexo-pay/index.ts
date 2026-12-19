// =============================================================
//  NEXO · función de pagos (Supabase Edge Function "nexo-pay")
//
//  - POST { action: 'checkout', plan: 'month' | 'year' }  (con sesión)
//      → crea la página de pago de Stripe y devuelve su dirección.
//  - POST { action: 'portal' }  (con sesión)
//      → abre el portal de Stripe para cambiar la tarjeta o cancelar.
//  - POST desde Stripe (cabecera stripe-signature)
//      → Stripe avisa de pagos, renovaciones y cancelaciones y aquí se
//        activa o se quita el Plus (profiles.plus_until).
//
//  Claves (se guardan en Supabase → Edge Functions → Secrets, NUNCA en GitHub):
//    STRIPE_SECRET_KEY      sk_test_... (modo prueba) o sk_live_...
//    STRIPE_WEBHOOK_SECRET  whsec_...
//    STRIPE_PRICE_MONTH     price_...  (4,99 €/mes)
//    STRIPE_PRICE_YEAR      price_...  (29,99 €/año)
// =============================================================
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const SK = Deno.env.get('STRIPE_SECRET_KEY') || '';
const WH = Deno.env.get('STRIPE_WEBHOOK_SECRET') || '';
const PRICES: Record<string, string | undefined> = { month: Deno.env.get('STRIPE_PRICE_MONTH'), year: Deno.env.get('STRIPE_PRICE_YEAR') };
const APP = 'https://nexobalance.github.io/nexo/';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function stripe(path: string, params?: Record<string, string>) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: params ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + SK, ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: params ? new URLSearchParams(params) : undefined
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || 'Error de Stripe');
  return d;
}

// ---- comprobar que el aviso viene de verdad de Stripe ----
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function verify(raw: string, header: string) {
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=') as [string, string]).filter(p => p[0] === 't'));
  const t = parts.t, sigs = header.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(WH), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mine = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${raw}`)));
  return sigs.some(s => s.length === mine.length && [...s].reduce((a, c, i) => a | (c.charCodeAt(0) ^ mine.charCodeAt(i)), 0) === 0);
}

// ---- guardar el estado de una suscripción y activar/quitar el Plus ----
async function saveSub(sub: any, userId?: string) {
  const uid = userId || sub.metadata?.user_id;
  if (!uid) return;
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const periodEnd = end ? new Date(end * 1000).toISOString() : null;
  const live = ['active', 'trialing', 'past_due'].includes(sub.status);
  const plan = sub.items?.data?.[0]?.price?.recurring?.interval === 'year' ? 'year' : 'month';
  await sb.from('subscriptions').upsert({ user_id: uid, customer_id: sub.customer, subscription_id: sub.id, status: sub.status, plan, period_end: periodEnd, updated_at: new Date().toISOString() });
  // un día de margen por si la renovación tarda un poco en llegar
  const until = live && periodEnd ? new Date(new Date(periodEnd).getTime() + 864e5).toISOString() : null;
  await sb.from('profiles').update({ plus_until: until }).eq('id', uid);
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  if (!SK) return json({ error: 'Los pagos aún no están configurados' }, 503);

  // ---------- avisos de Stripe ----------
  const sig = req.headers.get('stripe-signature');
  if (sig) {
    const raw = await req.text();
    if (!WH || !(await verify(raw, sig))) return json({ error: 'Firma no válida' }, 400);
    const ev = JSON.parse(raw);
    const { error: dup } = await sb.from('pay_events').insert({ id: ev.id });
    if (dup) return json({ ok: true, repetido: true });   // ya procesado
    try {
      const o = ev.data?.object;
      if (ev.type === 'checkout.session.completed' && o?.subscription) {
        await saveSub(await stripe('subscriptions/' + o.subscription), o.client_reference_id || o.metadata?.user_id);
      } else if (ev.type?.startsWith('customer.subscription.')) {
        await saveSub(o);
      } else if (ev.type === 'invoice.paid' && o?.subscription) {
        await saveSub(await stripe('subscriptions/' + o.subscription));
      }
    } catch (e) {
      await sb.from('pay_events').delete().eq('id', ev.id);   // que Stripe lo reintente
      return json({ error: String(e) }, 500);
    }
    return json({ ok: true });
  }

  // ---------- peticiones de la app (con sesión) ----------
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const { data: u } = await sb.auth.getUser(token);
  const user = u?.user;
  if (!user) return json({ error: 'Inicia sesión para continuar' }, 401);
  let body: any = {};
  try { body = await req.json(); } catch (_) { /* vacío */ }
  const { data: cur } = await sb.from('subscriptions').select('customer_id').eq('user_id', user.id).maybeSingle();

  try {
    if (body.action === 'checkout') {
      const price = PRICES[body.plan === 'year' ? 'year' : 'month'];
      if (!price) return json({ error: 'Falta configurar el precio' }, 503);
      const p: Record<string, string> = {
        mode: 'subscription',
        'line_items[0][price]': price, 'line_items[0][quantity]': '1',
        client_reference_id: user.id,
        'metadata[user_id]': user.id, 'subscription_data[metadata][user_id]': user.id,
        success_url: APP + '#plus=ok', cancel_url: APP + '#plus=no',
        locale: 'es', allow_promotion_codes: 'true'
      };
      if (cur?.customer_id) p.customer = cur.customer_id; else if (user.email) p.customer_email = user.email;
      const s = await stripe('checkout/sessions', p);
      return json({ url: s.url });
    }
    if (body.action === 'portal') {
      if (!cur?.customer_id) return json({ error: 'No tienes ninguna suscripción' }, 404);
      const s = await stripe('billing_portal/sessions', { customer: cur.customer_id, return_url: APP });
      return json({ url: s.url });
    }
    return json({ error: 'Acción no válida' }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});

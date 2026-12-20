// =============================================================
//  NEXO · service worker
//  - Permite instalar Nexo como app en el móvil.
//  - Recibe los avisos (notificaciones push) y abre el chat al tocarlos.
//  No guarda la app en caché (así nunca se queda una versión vieja);
//  solo guarda una página de "sin conexión".
// =============================================================
const OFFLINE = 'nexo-offline-v2';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(OFFLINE).then(c => c.put('offline', new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nexo Coach</title>' +
    '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f3fb;font-family:system-ui;color:#16143a;text-align:center;padding:24px">' +
    '<div><h1 style="letter-spacing:.3em">NEXO COACH</h1><p>No hay conexión a internet.<br>Vuelve a intentarlo en un momento.</p>' +
    '<button onclick="location.reload()" style="font:inherit;font-weight:700;padding:12px 22px;border:0;border-radius:14px;background:#3b32a6;color:#fff">Reintentar</button></div>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;   // todo lo demás va directo a internet
  // pide siempre la página nueva al servidor (así los cambios se ven al momento)
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'include' }).catch(() => fetch(e.request)).catch(() => caches.match('offline')));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = wins.some(w => w.visibilityState === 'visible' && w.focused);
    // Siempre hay que mostrar el aviso: si no, el iPhone (y Chrome) dejan de enviar avisos a Nexo.
    // Con Nexo abierto y a la vista, el aviso sale dentro de la app y este se quita al momento.
    await self.registration.showNotification(d.title || 'Nexo Coach', {
      body: d.body || 'Tienes novedades en Nexo Coach', tag: d.tag, renotify: !!d.tag, data: { url: d.url || './' },
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'es',
      vibrate: [180, 80, 180], silent: open, timestamp: Date.now()
    });
    if (open) (await self.registration.getNotifications({ tag: d.tag })).forEach(n => n.close());
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find(x => x.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); w.postMessage({ type: 'open', url }); return; }
    await self.clients.openWindow(url);
  })());
});

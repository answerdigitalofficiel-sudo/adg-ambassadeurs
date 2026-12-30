// Service worker : l'application s'ouvre aussi sans connexion (coque, scripts et bibliothèques en cache).
// Les données (Supabase) ne sont jamais mises en cache.
const CACHE = 'adg-v7';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo-mark.svg'];
// Bibliothèques externes indispensables au démarrage (sans elles la page reste blanche hors connexion)
const CDN = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'
];
const SLOW_MS = 5000; // réseau trop lent : on affiche la copie en cache, la mise à jour continue en arrière-plan
const PAGE_SLOW_MS = 45000; // la page elle-même : on attend la version à jour, sinon le téléphone reste bloqué sur une ancienne

// Adresses absolues, résolues depuis la racine du site (là où se trouve ce fichier)
const BASE = (self.registration && self.registration.scope) || (location.origin + '/');
const abs = u => new URL(u, BASE).href;

const store = (req, res) => caches.open(CACHE).then(c => c.put(req, res)).catch(() => {});

// Garde aussi tous les scripts listés dans index.html (versions comprises), même si le réseau tombe juste après
async function precache() {
  const c = await caches.open(CACHE);
  const add = async (url, cross) => {
    try {
      const r = await fetch(cross ? new Request(url, { mode: 'no-cors' }) : new Request(abs(url), { cache: 'no-cache' }));
      if (r.ok || r.type === 'opaque') await c.put(cross ? url : abs(url), r);
    } catch (e) { /* on réessaiera à la prochaine ouverture */ }
  };
  await Promise.all(SHELL.map(u => add(u, false)));
  await Promise.all(CDN.map(u => add(u, true)));
  try {
    const html = await (await fetch(abs('index.html'), { cache: 'no-cache' })).text();
    const srcs = [];
    html.replace(/<script[^>]+src=["']([^"']+)["']/g, (m, s) => { if (!/^https?:/.test(s)) srcs.push(s); return m; });
    await Promise.all(srcs.map(u => add(u, false)));
  } catch (e) { /* ignore */ }
}

self.addEventListener('install', e => { e.waitUntil(precache().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});

function offlinePage(req) {
  if (req.mode === 'navigate') return caches.match(abs('index.html')).then(r => r || caches.match(abs('./'))).then(r => r || Response.error());
  return Response.error();
}

function networkFirst(e) {
  const req = e.request;
  const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok && r.status === 200) store(req, r.clone()); return r; });
  return caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(hit => {
    if (!hit) return net.catch(() => offlinePage(req));
    e.waitUntil(net.catch(() => {})); // laisse le téléchargement se terminer et remplacer l'ancienne copie
    return Promise.race([net.catch(() => hit), new Promise(res => setTimeout(() => res(hit), req.mode === 'navigate' ? PAGE_SLOW_MS : SLOW_MS))]);
  });
}

// Bibliothèques externes : copie en cache tout de suite, mise à jour en arrière-plan
function cdnCached(e) {
  const req = e.request;
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') store(req, r.clone()); return r; });
  return caches.match(req).then(hit => {
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (CDN.includes(req.url)) return e.respondWith(cdnCached(e));
  if (u.origin !== location.origin) return;
  if (u.pathname.indexOf('/downloads/') === 0) return; // l'APK n'est pas mis en cache
  e.respondWith(networkFirst(e));
});

/* ---------- Notifications push (comme WhatsApp : écran éteint, application fermée) ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'ADG', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = cl.find(c => c.visibilityState === 'visible');
    if (open) { open.postMessage({ type: 'adg-push', d }); return; }
    await self.registration.showNotification(d.title || 'ADG', {
      body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      tag: d.tag || 'adg', renotify: true, silent: false,
      vibrate: Array.isArray(d.vibrate) ? d.vibrate : [200, 100, 200], data: { url: d.url || './' }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cl) { if ('focus' in c) { await c.focus(); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});

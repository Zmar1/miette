/* Service worker minimal : l'application reste consultable avec une connexion instable.
   Stratégie « réseau d'abord » : on sert toujours la version en ligne si possible,
   sinon la dernière version en cache (y compris les dernières données /api/public/data).
   Les tuiles de carte, l'API privée et les espaces /admin et /pro ne passent pas par le cache.
   Incrémenter VERSION à chaque mise en ligne. */
const VERSION = 'miette-v5';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'i18n.js', 'illustrations.svg', 'icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== VERSION).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && (/^\/(admin|pro|backoffice)(\/|$)/.test(url.pathname) || (url.pathname.startsWith('/api/') && url.pathname !== '/api/public/data'))) return;
  const cacheable = sameOrigin || url.hostname === 'unpkg.com' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (!cacheable) return; // tuiles OSM, liens externes : comportement normal du navigateur

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: sameOrigin && !url.pathname.startsWith('/api/') }))
  );
});

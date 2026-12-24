/* Service worker minimal : l'application reste consultable avec une connexion instable.
   Stratégie « réseau d'abord » : on sert toujours la version en ligne si possible,
   sinon la dernière version en cache. Les tuiles de carte ne sont pas mises en cache
   (règles d'utilisation d'OpenStreetMap). Incrémenter VERSION à chaque mise en ligne. */
const VERSION = 'miette-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'i18n.js', 'illustrations.svg', 'icon.svg', 'manifest.webmanifest'];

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
  const cacheable = url.origin === self.location.origin || url.hostname === 'unpkg.com' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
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
      .catch(() => caches.match(request, { ignoreSearch: url.origin === self.location.origin }))
  );
});



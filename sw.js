// Service worker « cache-first ». Change VERSION à chaque déploiement pour forcer la mise à jour.
const VERSION = 'papilles-v4';

const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/data.js',
  'js/minuteur.js',
  'js/programme.js',
  'js/store.js',
  'js/ui.js',
  'js/wakelock.js',
  'js/views/astuces.js',
  'js/views/composants.js',
  'js/views/courses.js',
  'js/views/cuisine.js',
  'js/views/equivalences.js',
  'js/views/favoris.js',
  'js/views/frigo.js',
  'js/views/idees.js',
  'js/views/recette.js',
  'js/views/recettes.js',
  'js/views/semaine.js',
  'data/programme.json',
  'data/recettes.json',
  'data/astuces.json',
  'data/aliments.json',
  'data/reperes.json',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' contourne le cache HTTP du navigateur pour avoir les vrais fichiers de cette version.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// La page demande d'activer la nouvelle version (bouton « Mettre à jour »).
self.addEventListener('message', (e) => {
  if (e.data === 'activer') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const enCache = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (enCache) return enCache;
    try {
      const rep = await fetch(req);
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    } catch (err) {
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      throw err;
    }
  })());
});

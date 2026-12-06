// BSC KU — Service Worker
const CACHE = 'bscku-v21';
const STATIC = [
  '/',
  '/index.html',
  '/majors.html',
  '/notes.html',
  '/explain.html',
  '/events.html',
  '/advisors.html',
  '/services.html',
  '/team.html',
  '/about.html',
  '/ask.html',
  '/join.html',
  '/major.html',
  '/games.html',
  '/navbar.css',
  '/navbar.css?v=21',
  '/aurora.css',
  '/theme.js',
  '/splash.js',
  '/notify.js',
  '/account.js',
  '/logo.png',
  '/favicon.png',
  '/favicon-192.png',
  '/manifest.json',
  // Virtual Biology Labs (hub, shell, engine, 10 lab modules, 3D bench + three.js)
  '/lab.html',
  '/labs.html',
  '/logo-light.png',
  '/labs/css/labs.css',
  '/labs/js/bench3d.js',
  '/labs/js/charts.js',
  '/labs/js/engine.js',
  '/labs/js/hub.js',
  '/labs/js/models3d.js',
  '/labs/js/progress.js',
  '/labs/js/registry.js',
  '/labs/js/labs/lab01-streak.js',
  '/labs/js/labs/lab02-growth.js',
  '/labs/js/labs/lab03-dna.js',
  '/labs/js/labs/lab04-pcr.js',
  '/labs/js/labs/lab05-gel.js',
  '/labs/js/labs/lab06-photosynthesis.js',
  '/labs/js/labs/lab07-transpiration.js',
  '/labs/js/labs/lab08-microscopy.js',
  '/labs/js/labs/lab09-histology.js',
  '/labs/js/labs/lab10-osmosis.js',
  '/virtual-lab/vendor/three.module.min.js',
  '/virtual-lab/vendor/three.core.min.js',
  '/virtual-lab/vendor/addons/environments/RoomEnvironment.js',
  '/virtual-lab/vendor/addons/geometries/RoundedBoxGeometry.js',
  '/virtual-lab/js/models.js',
  '/virtual-lab/js/textures.js',
  '/virtual-lab/js/data.js'
];

// Install — cache static assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(STATIC)).then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch — network first, fallback to cache
self.addEventListener('fetch', e => {
  // Skip non-GET and Firebase requests
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('firestore') || e.request.url.includes('firebase')) return;
  if (e.request.url.includes('gstatic') || e.request.url.includes('googleapis')) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Cache fresh responses
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('/index.html')))
  );
});

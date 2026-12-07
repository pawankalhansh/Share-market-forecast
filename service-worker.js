// Offline support for the Share Market Forecast PWA.
// Pages and the site's own files: network first (so updates show up at once), cache as the offline fallback.
// Market data (Worker API, proxies, Yahoo, TradingView…) is never cached here: the page keeps its own last
// snapshot in localStorage and labels it as cached when it is shown offline.
const CACHE_NAME = 'market-forecast-v14';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/app.js',
  './js/forecast-engine.js',
  './ipo-parser.js',
  './nse-indices.js',
  './news-feeds.js',
  './data/calendar.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-32.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const NETWORK_TIMEOUT_MS = 6000;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // one missing file must not stop the install
      .then(cache => Promise.all(CORE.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(request) {
  return new Promise(resolve => {
    let settled = false;
    const fromCache = () => caches.match(request, { ignoreSearch: request.mode === 'navigate' })
      .then(hit => hit || (request.mode === 'navigate' ? caches.match('./index.html') : undefined));
    // Slow network: answer from cache after a timeout if we have a copy, keep the fetch going to refresh it
    const timer = setTimeout(() => {
      fromCache().then(hit => { if (hit && !settled) { settled = true; resolve(hit); } });
    }, NETWORK_TIMEOUT_MS);
    fetch(request)
      .then(response => {
        clearTimeout(timer);
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        if (!settled) { settled = true; resolve(response); }
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then(hit => {
          if (settled) return;
          settled = true;
          resolve(hit || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }));
        });
      });
  });
}

function cacheFirst(request) {
  return caches.match(request).then(hit => hit || fetch(request).then(response => {
    if (response && (response.ok || response.type === 'opaque')) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }));
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req));
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(req)); // fonts never change for a given URL
  }
  // everything else (market data, TradingView, proxies): straight to the network, not cached
});

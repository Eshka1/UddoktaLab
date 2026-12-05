// Member 2 – Service Worker
// Cache static assets for offline use. API calls always go to the network.
const CACHE = 'uddoktalab-v6';

const STATIC = [
  '/',
  '/index.html',
  '/dashboard.html',
  '/css/style.css',
  '/js/i18n.js',
  '/js/api.js',
  '/js/store.js',
  '/js/app.js',
  '/js/plan.js',
  '/js/price.js',
  '/js/market.js',
  '/js/grow.js',
  '/lang/bn.json',
  '/lang/en.json',
  '/grow/strings.json',
  '/vendor/bootstrap.min.css',
  '/plan/idea.html',
  '/plan/builder.html',
  '/plan/market.html',
  '/plan/costs.html',
  '/plan/export.html',
  '/plan/demo-plan.json',
  '/price/cost.html',
  '/price/price.html',
  '/price/breakeven.html',
  '/price/market.html',
  '/market/guide.html',
  '/market/captions.html',
  '/market/listing.html',
  '/market/planner.html',
  '/grow/learn.html',
  '/grow/assistant.html',
  '/grow/sales.html',
  '/data/demo-business.json',
  '/lessons/profit.json',
  '/lessons/pricing.json',
  '/lessons/costs.json',
  '/lessons/break-even.json',
  '/lessons/photos.json',
  '/lessons/facebook.json',
  '/lessons/whatsapp.json',
  '/lessons/bkash.json',
  '/lessons/records.json',
  '/lessons/feedback.json',
  'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(STATIC)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // Never intercept API calls – they must hit the network (or fail and trigger offline fallback in JS)
  if (url.pathname.startsWith('/api/')) return;

  // For navigation requests and static assets: cache-first
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        // Cache successful GET responses for static-looking paths
        if (e.request.method === 'GET' && res.ok && !url.pathname.startsWith('/api/')) {
          const clone = res.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
        }
        return res;
      }).catch(() => {
        // Offline and not in cache: return index.html for navigation
        if (e.request.mode === 'navigate') return caches.match('/index.html');
      });
    })
  );
});
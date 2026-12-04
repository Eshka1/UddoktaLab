const CACHE = 'uddoktalab-v2';
const BASE = new URL(self.registration.scope);
const FILES = [
  'index.html', 'dashboard.html',
  ...['idea', 'builder', 'market', 'costs', 'export'].map(name => 'plan/' + name + '.html'),
  ...['cost', 'price', 'breakeven', 'compare'].map(name => 'price/' + name + '.html'),
  ...['guide', 'captions', 'listing', 'planner'].map(name => 'market/' + name + '.html'),
  'plan/demo-plan.json', 'lang/bn.json', 'lang/en.json',
  ...['api', 'i18n', 'store', 'app', 'plan', 'price', 'market'].map(name => 'js/' + name + '.js'),
  'data/marketing-templates.json',
  'css/style.css', 'vendor/bootstrap.min.css', 'vendor/chart.umd.js',
  'vendor/hind-siliguri-regular.ttf', 'vendor/hind-siliguri-bold.ttf',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(path => new Request(new URL(path, BASE), { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith('uddoktalab-') && name !== CACHE)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(BASE.href) ||
      url.pathname.startsWith(new URL('api/', BASE).pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const path = url.pathname === BASE.pathname ? new URL('index.html', BASE) : url;
    try {
      const response = await fetch(event.request);
      if (response.ok && (event.request.mode === 'navigate' || FILES.some(file => new URL(file, BASE).pathname === url.pathname))) {
        await cache.put(path, response.clone());
      }
      return response;
    } catch {
      return await cache.match(path, { ignoreSearch: true }) || Response.error();
    }
  })());
});

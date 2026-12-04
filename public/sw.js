const CACHE = 'uddoktalab-v4';
const BASE = new URL(self.registration.scope);
const FILES = [
  'index.html', 'dashboard.html',
  ...['idea', 'builder', 'market', 'costs', 'export'].map(name => 'plan/' + name + '.html'),
  ...['cost', 'price', 'breakeven', 'compare'].map(name => 'price/' + name + '.html'),
  ...['guide', 'captions', 'listing', 'planner'].map(name => 'market/' + name + '.html'),
  ...['learn', 'assistant', 'sales'].map(name => 'grow/' + name + '.html'),
  ...['profit', 'pricing', 'costs', 'break-even', 'photos', 'facebook', 'whatsapp',
    'bkash', 'records', 'feedback'].map(name => 'lessons/' + name + '.json'),
  'plan/demo-plan.json', 'plan/demo-plan-bn.json', 'lang/bn.json', 'lang/en.json',
  ...['api', 'i18n', 'store', 'app', 'plan', 'price', 'market', 'grow', 'demo'].map(name => 'js/' + name + '.js'),
  'data/marketing-templates.json', 'data/demo-business.json',
  'css/style.css', 'favicon.ico', 'vendor/bootstrap.min.css', 'vendor/chart.umd.js', 'vendor/qrcode.js',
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

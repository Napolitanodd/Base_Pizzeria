/* App installabile: prima la rete (così gli aggiornamenti arrivano subito),
   la copia salvata solo se manca la connessione. Ordini e dati non si salvano mai. */
const CACHE = 'nexora-v2';
const BASE = ['./', 'index.html', 'css/style.css', 'privacy.html', 'font/caveat-latin-600-normal.woff2', 'font/caveat-latin-700-normal.woff2', 'img/marchio-nexora.jpg', 'img/logo-nexora.jpg', 'img/copertina.jpg',
  ...['data', 'orders', 'pizza3d', 'pageflip', 'app', 'account', 'chatbot', 'effetti', 'barra'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copia = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});

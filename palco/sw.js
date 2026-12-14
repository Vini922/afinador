// Service worker do endereço antigo do Palco Offline (/afinador/palco/).
// O app mudou para /afinador/CifraPalcoOffline/. Aqui só guardamos a página que leva até lá
// (o ícone antigo continua abrindo, até sem internet) e apagamos a cópia antiga do app.
const CACHE = 'palco-v4';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([new Request('./index.html', { cache: 'reload' })])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^palco-/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(fetch(new Request('./index.html', { cache: 'no-cache' })).then(res => {
    if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
    return res;
  }).catch(() => caches.match('./index.html')));
});

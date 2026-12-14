// Service worker do endereço antigo do afinador (/afinador/).
// O afinador mudou para /afinador/CifraPalcoOffline/afinador.html. Aqui só guardamos a página que leva até lá,
// para que o ícone antigo também funcione sem internet. Endereços de outras pastas não são tocados.
const CACHE = 'afinador-v11';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([new Request('./index.html', { cache: 'reload' })])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^afinador-/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== location.origin) return;
  if (url.pathname !== scopePath && url.pathname !== scopePath + 'index.html') return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
    return res;
  }).catch(() => caches.match('./index.html')));
});

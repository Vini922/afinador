// Service worker do Palco Offline · Assado & Música
// Página e arquivos: cache primeiro (abre na hora, com ou sem sinal) e atualiza em segundo plano.
// Fontes do Google: guardadas no primeiro uso.
const CACHE = 'palco-v3';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png',
  './afinador.html', './afinador.css', './afinador-mark.svg'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^palco-/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function refresh(req, key) {
  return fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key || req, copy)); }
    return res;
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // O afinador abre dentro do app (quadro na mesma página): serve o próprio arquivo, não a tela principal.
  const scopePath = new URL(self.registration.scope).pathname;
  const isTuner = url.origin === location.origin && url.pathname === scopePath + 'afinador.html';
  if (req.mode === 'navigate' && url.origin === location.origin && !isTuner) {
    e.respondWith(caches.match('./index.html').then(hit => {
      const net = refresh(req, './index.html').catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return net.then(r => r || new Response('Sem internet e o app ainda não foi guardado neste aparelho. Abra uma vez com internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    }));
    return;
  }
  if (url.origin === location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname)) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = refresh(req).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return net.then(r => r || Response.error());
    }));
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});

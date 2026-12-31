// Service worker da pasta CifraPalcoOffline (atalho do Assado & Música + Afinador)
// Afinador: tudo em cache primeiro (abre na hora, com ou sem sinal) e atualiza em segundo plano.
// Atalho (index.html): sempre busca a versão nova na rede; a cópia guardada só serve sem internet.
// v29 (31/12/2026): tema roxo "A&M Teste" no atalho para não confundir com o app de sempre.
// v28 (31/12/2026): o Palco Offline deu lugar à página de atalho; o antigo está no Git (commit 26d8224).
// Prefixo "cpo-": os service workers antigos (afinador-*, palco-*) não apagam este cache.
const CACHE = 'cpo-v29';
const FILES = ['./', './index.html', './manifest.webmanifest', './am-180.png', './am-192.png', './am-512.png', './am-mark.svg', './teste-180.png', './teste-192.png', './teste-512.png', './teste-mark.svg', './icon-180.png', './icon-192.png', './icon-512.png',
  './afinador-palco.html', './afinador-palco.css', './afinador-palco-mark.svg',
  './afinador.html', './afinador.webmanifest', './brand.css', './afinador-mark.svg', './favicon.svg',
  './logo-32.png', './logo-192.png', './logo-512.png', './apple-touch-icon.png', './pronuncia-en.txt'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => /^cpo-/.test(k) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function refresh(req, key) {
  return fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key || req, copy)); }
    return res;
  });
}
const OFFLINE = 'Sem internet e esta página ainda não foi guardada neste aparelho. Abra uma vez com internet.';
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== location.origin) {
    if (FONT_HOSTS.includes(url.hostname)) {
      e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })));
    }
    return;
  }
  if (!url.pathname.startsWith(scopePath)) return;
  let key = null;
  if (req.mode === 'navigate') {
    const rest = url.pathname.slice(scopePath.length);
    // Páginas da pasta: o afinador e o afinador do Palco abrem a si mesmos; qualquer outro endereço abre o atalho.
    key = /^[\w-]+\.html$/.test(rest) && rest !== 'index.html' && FILES.includes('./' + rest) ? './' + rest : './index.html';
    if (key === './index.html') {
      // Atalho: rede primeiro, para nunca mostrar a página antiga guardada.
      e.respondWith(refresh(new Request(key), key).catch(() => null).then(r => r || caches.match(key)).then(r => r ||
        new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
      return;
    }
  }
  e.respondWith(caches.match(key || req, { ignoreSearch: true }).then(hit => {
    const net = refresh(key ? new Request(key) : req, key).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return net.then(r => r || (req.mode === 'navigate'
      ? new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      : Response.error()));
  }));
});

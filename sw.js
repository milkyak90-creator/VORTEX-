// VORTEX 사커 서비스워커: 인터넷이 되면 항상 새 파일을 받고(업데이트 바로 반영), 안 되면 저장해 둔 파일로 열어요.
const CACHE = 'vortex-v173';
const CORE = ['./', 'index.html', 'game.html', 'player.js', 'vxecon.js', 'vxnet.js', 'logo.png', 'vx-192.png', 'vx-512.png', 'manifest.webmanifest', 'privacy.html', 'gk.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 내 사이트 파일 + three.js(CDN)만 저장. Supabase 통신은 건드리지 않음
  const mine = url.origin === location.origin;
  const lib = url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com';
  if (!mine && !lib) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});

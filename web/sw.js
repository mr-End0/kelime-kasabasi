'use strict';
// Yalnızca sunucu sürümünde: önce ağ, bağlantı yoksa son açılan dosyalar
const NAME = 'kasaba-1', FILES = ['/', '/style.css', '/content.json', ...['qrcode', 'art', 'sfx', 'api', 'game', 'town', 'play', 'app'].map(f => `/${f}.js`), ...['ince', 'kalin'].flatMap(w => [`/yazi-${w}-latin.woff2`, `/yazi-${w}-latin-ext.woff2`])];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(u.pathname, c)); } return r; }).catch(() => caches.match(u.pathname).then(r => r || Response.error())));
});

/* NEO Copilot service worker — bump VERSION on every deploy so installed apps update. */
const VERSION = 'neo-copilot-v2-20261209';
const SHELL = ['./', 'index.html', 'app.html', 'manifest.webmanifest',
  'assets/style.css', 'assets/app.css', 'assets/app.js', 'assets/demo.js', 'assets/theme.js', 'assets/pwa.js', 'assets/favicon.svg',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/maskable-192.png', 'assets/icons/maskable-512.png', 'assets/icons/apple-touch-icon.png'];
// AI provider calls are never cached (network only).
const NETWORK_ONLY_HOSTS = ['api.openai.com', 'generativelanguage.googleapis.com'];
const RUNTIME_HOSTS = ['cdn.jsdelivr.net'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.indexOf('neo-copilot-') === 0 && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (NETWORK_ONLY_HOSTS.indexOf(url.hostname) >= 0) return;
  if (url.origin === self.location.origin) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      }).catch(() => req.mode === 'navigate' ? c.match('app.html') : Response.error());
    })));
    return;
  }
  if (RUNTIME_HOSTS.indexOf(url.hostname) >= 0) {
    e.respondWith(caches.open(VERSION + '-rt').then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
});

// Caches the app shell only. API calls and uploads always go to the network so data is never stale or shared between users.
const CACHE = 'mlms-shell-v2';
const SHELL = ['/', '/logo.png', '/icon-192.png', '/offline.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('push', (e) => {
  let payload = {};
  try {
    payload = e.data?.json() ?? {};
  } catch {
    payload = { body: e.data?.text() ?? '' };
  }
  e.waitUntil(self.registration.showNotification(payload.title || 'MODARA LMS', {
    body: payload.body || 'Open the LMS to view the update.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: '/notifications' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL('/notifications', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    const client = clients.find((candidate) => new URL(candidate.url).origin === self.location.origin);
    if (client) {
      const focused = await client.navigate(target);
      return (focused ?? client).focus();
    }
    return self.clients.openWindow(target);
  }));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // Built assets are content-hashed, so cache-first is safe.
  if (url.pathname.startsWith('/assets/') || /\.(png|svg|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});

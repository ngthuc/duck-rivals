/* Service worker: cho phép cài đặt PWA và mở lại game khi offline.
 * Chỉ xử lý request GET cùng origin và nằm trong scope của game; mọi request tới server game
 * (khác origin, hoặc ngoài scope như /ping, /sync) đi thẳng ra mạng – không bao giờ bị cache. */
const CACHE = 'duck-rivals-v1';
const SCOPE_PATH = new URL(self.registration.scope).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'manifest.webmanifest', 'poster.webp', 'icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;
  if (req.mode === 'navigate') {
    // Mở trang: ưu tiên mạng (luôn nhận bản mới sau khi deploy), mất mạng thì dùng bản đã lưu.
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); void caches.open(CACHE).then((c) => c.put('./', copy)); return r; }).catch(() => caches.match('./')));
    return;
  }
  // File tĩnh (JS/CSS có hash trong tên, ảnh): dùng cache trước, cập nhật nền.
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); void caches.open(CACHE).then((c) => c.put(req, copy)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

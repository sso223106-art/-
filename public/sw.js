/* Ghazal Montage Service Worker - Network-first updates + Offline-ready shell (excludes /api/*) */
const CACHE_NAME = 'ghazal-montage-v3';
const RUNTIME_CACHE = 'ghazal-montage-runtime-v3';

const APP_SHELL = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/952d964bb06b47c12138192c6914cdbc__1__ece28cb4.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => {
              // Ignore individual precache failures in dev
            })
          )
        )
      )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Skip Vite dev internals / HMR / non-HTTP schemes
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.pathname.startsWith('/@') || url.pathname.includes('__vite')) return;

  // NEVER cache API calls (AI Arabic captions and Auto-Montage require live server)
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Navigation requests: Network first with offline fallback to cached app shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>مونتاج غزال</title><body style="background:#150e0f;color:#faf2ec;font-family:sans-serif;text-align:center;padding:48px"><h2>لا يوجد اتصال بالإنترنت</h2><p>افتح التطبيق مرة واحدة مع اتصال بالإنترنت لتخزين ملفات التشغيل دون إنترنت.</p></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // Google Fonts: CacheFirst (with opaque response support)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && (res.status === 200 || res.type === 'opaque')) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Same-origin static assets (JS, CSS, manifest, icons, background): Network-First with cache fallback
  // Always fetches the latest update when online while keeping full offline support.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          if (res && res.status === 200) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          const cached = (await cache.match(req)) || (await caches.match(req));
          return cached || new Response('', { status: 504 });
        }
      })
    );
  }
});

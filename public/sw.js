// Service Worker for PTIT EduSync PWA
const CACHE_VERSION = 'ptit-edusync-v1.0.2';
const STATIC_CACHE_NAME = `static-${CACHE_VERSION}`;
const DYNAMIC_CACHE_NAME = `dynamic-${CACHE_VERSION}`;

// Critical static assets to precache on install (never precache auth-dependent pages or APIs)
const PRECACHE_ASSETS = [
  '/offline.html',
  '/site.webmanifest',
  '/favicon.ico',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
];

// URLs/Patterns to ignore
const EXCLUDE_URL_PATTERNS = [
  /\/api\/auth\//,
  /\/api\/cron\//,
  /\/api\/init-db/,
];

// Install Event - Precache critical static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then(async (cache) => {
      // Use Promise.allSettled to avoid entire install failing if a single resource 404s
      const cachePromises = PRECACHE_ASSETS.map(async (url) => {
        try {
          const response = await fetch(url, { cache: 'no-cache' });
          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (err) {
          console.warn(`[SW] Precache failed for ${url}:`, err);
        }
      });
      await Promise.allSettled(cachePromises);
    })
  );
  self.skipWaiting();
});

// Activate Event - Clean up obsolete caches (including legacy API caches) and claim clients
self.addEventListener('activate', (event) => {
  const currentCaches = [STATIC_CACHE_NAME, DYNAMIC_CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (!currentCaches.includes(cacheName)) {
            console.log(`[SW] Deleting obsolete cache: ${cacheName}`);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Message Event - Handle skipWaiting and full cache purge on auth/role changes
self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'CLEAR_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then((cacheNames) =>
        Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)))
      )
    );
  }
});

// Fetch Event - Dynamic caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle http/https requests
  if (!url.protocol.startsWith('http')) return;

  // 1. Non-GET requests (mutations) -> Always Network Only
  if (request.method !== 'GET') {
    return;
  }

  // 2. Check if URL matches excluded pattern
  if (EXCLUDE_URL_PATTERNS.some((pattern) => pattern.test(url.pathname))) {
    return;
  }

  // 3. API Requests Strategy -> Strictly Network-Only (never cache authenticated/role-scoped APIs)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => {
        return new Response(
          JSON.stringify({
            error: 'Offline mode active',
            message: 'Bạn đang ngoại tuyến. Vui lòng kiểm tra kết nối mạng để tải dữ liệu mới nhất.',
            offline: true,
          }),
          {
            status: 503,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          }
        );
      })
    );
    return;
  }

  // 4. Static Assets Strategy (Cache-First / Stale-While-Revalidate)
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.match(/\.(js|css|woff2|woff|ttf|png|jpg|jpeg|gif|svg|ico|webp)$/i);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          // Revalidate in background
          fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                caches.open(STATIC_CACHE_NAME).then((cache) => {
                  cache.put(request, networkResponse);
                });
              }
            })
            .catch((err) => console.warn("[sw] Non-fatal async error:", err));
          return cachedResponse;
        }

        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 5. HTML Navigation Strategy (Network-First with Offline Fallback; never replay stale HTML shells)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(async () => {
        const offlinePage = await caches.match('/offline.html');
        if (offlinePage) {
          return offlinePage;
        }
        return new Response(
          '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline</title></head><body><h1>Bạn đang ngoại tuyến</h1><p>Vui lòng kiểm tra kết nối mạng.</p></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
    return;
  }

  // Default: Network-First for other dynamic requests
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

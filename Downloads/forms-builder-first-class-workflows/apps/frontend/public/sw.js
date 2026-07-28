const CACHE_NAME = 'quokka-forms-v2';
const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/images/logo.png',
  '/images/favicon.png',
  '/modern-theme.css'
];

// Install Event
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate Event
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch Event - Network First Strategy for API, Cache First for Assets
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // For API calls, try network first
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request).catch(async (error) => {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) return cachedResponse;
        
        // Return a valid JSON error response instead of undefined
        return new Response(JSON.stringify({
          success: false,
          error: 'Network error or backend unreachable',
          details: error.message
        }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Build assets (JS/CSS chunks) and page navigations change frequently during
  // development and across deploys - always prefer the network so fixes reach
  // the browser immediately, only falling back to cache if offline.
  const isBuildAssetOrPage = url.pathname.startsWith('/_next/') || request.mode === 'navigate';
  if (isBuildAssetOrPage) {
    event.respondWith(
      fetch(request).then((networkResponse) => {
        if (request.method === 'GET' && networkResponse.status === 200) {
          caches.open(CACHE_NAME).then((cache) => cache.put(request, networkResponse.clone()));
        }
        return networkResponse;
      }).catch(async () => {
        const cachedResponse = await caches.match(request);
        return cachedResponse || Response.error();
      })
    );
    return;
  }

  // For truly static assets (images, fonts, manifest), cache first is safe.
  event.respondWith(
    caches.match(request).then((response) => {
      return response || fetch(request).then((networkResponse) => {
        return caches.open(CACHE_NAME).then((cache) => {
          // Cache the new asset if it's a valid response
          if (request.method === 'GET' && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        });
      });
    })
  );
});

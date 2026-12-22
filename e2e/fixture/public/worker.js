// Isolated Playwright origin. This worker is never in the production build.
const revision = new URL(self.location.href).searchParams.get('revision');
const cacheName = 'area-' + revision;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const page = await fetch('./');
      if (!page.ok) throw new Error('Area unavailable');
      const html = await page.clone().text();
      const files = [...html.matchAll(/src="([^"]+)"/g)].map((match) => match[1]);
      if (revision === 'incomplete') files.push('./missing.js');
      await cache.put('./', page);
      for (const file of files) {
        const response = await fetch(file);
        // A static host can return the app HTML for a missing module.
        if (!response.ok || !response.headers.get('content-type')?.includes('javascript')) {
          throw new Error('Script unavailable');
        }
        await cache.put(file, response);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      // This test origin only serves public static files with a single variant.
      const cached = await cache.match(event.request, { ignoreVary: true });
      if (cached) return cached;
      if (new URL(event.request.url).pathname.endsWith('/other-area')) {
        return new Response('Area not downloaded', { status: 503 });
      }
      return fetch(event.request);
    })(),
  );
});

const VERSION = 'dev'; // @build:version
const PRECACHE = ['/', '/manifest.webmanifest']; // @build:precache
const CACHE = `chat-wrapped-${VERSION}`;
const NAVIGATION_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Activation deletes every cache except the current one, so a leftover 'chat-wrapped-share' from a test build goes too.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function store(req, res) {
  if (res.ok && res.type === 'basic') {
    const cache = await caches.open(CACHE);
    await cache.put(req, res.clone());
  }
  return res;
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (!hit) return store(req, await fetch(req));
  // A cached response carries its own URL, which would replace the worker's address and drop the
  // "#params=" part its startup code reads. A copy has no URL, so the browser keeps the requested one.
  if (req.destination === 'worker') return new Response(hit.body, { status: hit.status, headers: hit.headers });
  return hit;
}

async function networkFirst(req) {
  const fromNetwork = fetch(req).then((res) => store(req, res));
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT_MS));
  try {
    return await Promise.race([fromNetwork, timeout]);
  } catch {
    fromNetwork.catch(() => {});
    return (await caches.match(req)) || (await caches.match('/')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
    return;
  }
  event.respondWith(cacheFirst(req).catch(() => Response.error()));
});

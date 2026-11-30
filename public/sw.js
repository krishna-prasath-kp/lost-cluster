// Network first, cache as backup. Online responses pass through untouched,
// so missing routes keep the server's real 404 status.
const CACHE = "lost-cluster-v1";
const FILES = [
  "/", "/about/", "/log/", "/404.html",
  "/assets/styles.css", "/assets/404.js", "/assets/lib.js", "/assets/platter.js",
  "/assets/sound.js", "/assets/i18n.js", "/assets/store.js", "/assets/offline.js",
  "/assets/favicon.svg", "/assets/fonts/lc-display.woff", "/assets/fonts/lc-mono.woff",
  "/assets/fonts/lc-mono-bold.woff",
];

/** Copy a response so redirect flags are dropped before it is cached. */
async function clean(response, status = response.status) {
  return new Response(await response.blob(), { status, headers: response.headers });
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async (file) => {
      const response = await fetch(file, { cache: "reload" });
      // Some hosts answer /404.html itself with status 404; that is still our page.
      if (response.ok || file === "/404.html") await cache.put(file, await clean(response, 200));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch (error) {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(request, { ignoreSearch: true });
      if (saved) return saved;
      if (request.mode === "navigate") {
        const missing = await cache.match("/404.html");
        if (missing) return clean(missing, 404);
      }
      throw error;
    }
  })());
});

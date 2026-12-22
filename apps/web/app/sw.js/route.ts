export const dynamic = "force-static";

// Written out as sw.js at build time. The build time in the cache name makes every release replace the last one.
const worker = `
const cacheName = "graphsmart-${Date.now()}";
const home = self.registration.scope;
const assets = home + "_next/static/";

self.addEventListener("install", (event) => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  const page = await fetch(home, { cache: "reload" });
  if (!page.ok) throw new Error("The page could not be fetched");
  await cache.put(home, page.clone());
  const files = (await page.text()).match(/\\/_next\\/static\\/[^"'\\\\\\s)?]+/g) || [];
  await cache.addAll([...new Set(files)].map((file) => home + file.slice(1)));
  await self.skipWaiting();
})()));

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  // Other caches here belong to the Companion's model, which must survive an update
  for (const name of await caches.keys()) if (name.startsWith("graphsmart-") && name !== cacheName) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    // The newest page when there is a connection, the saved one when there isn't
    event.respondWith(fetch(request).catch(async () => (await caches.match(home)) || Response.error()));
  } else if (request.url.startsWith(assets)) {
    // These file names change whenever their contents do, so a saved copy is always right
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const saved = await cache.match(request);
      if (saved) return saved;
      const fresh = await fetch(request);
      if (fresh.ok) event.waitUntil(cache.put(request, fresh.clone()));
      return fresh;
    })());
  }
});
`;

export const GET = () => new Response(worker, { headers: { "Content-Type": "text/javascript" } });

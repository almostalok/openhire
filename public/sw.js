const cacheName = "open-hire-public-v2";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll(["/icon.svg", "/manifest.webmanifest", "/offline.html"]),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    Promise.all([caches.delete("open-hire-public-v1"), self.clients.claim()]),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== self.location.origin ||
    u.pathname.startsWith("/api/")
  )
    return;
  if (r.mode === "navigate")
    event.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
  else if (["/icon.svg", "/manifest.webmanifest"].includes(u.pathname))
    event.respondWith(caches.match(r).then((v) => v || fetch(r)));
});

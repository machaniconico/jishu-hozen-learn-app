/* 自主保全士 学習アプリ — minimal offline service worker.
 * Strategy:
 *  - /_next/static/* (content-hashed, immutable): cache-first.
 *  - same-origin GET (HTML pages, JSON, the manifest, icons): network-first,
 *    falling back to cache (then to "/") when offline.
 *  - everything else / cross-origin: passthrough.
 */
const CACHE = "jh-learn-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => // 同一オリジンの他アプリのキャッシュは消さない
        Promise.all(keys.filter((k) => /^jh-learn-v\d+$/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Immutable static assets → cache-first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          (hit && hit.ok ? hit : null) ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
      )
    );
    return;
  }

  // Everything else (pages, json, icons, manifest) → network-first, cache fallback.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("/") : undefined))
      )
  );
});

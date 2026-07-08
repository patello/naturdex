/*
 * NaturDex service worker — app-shell precache + stale-while-revalidate.
 *
 * Strategy:
 *   - Precache a small set of stable URLs on install (app shell).
 *   - NEVER precache hashed Next.js chunks (their names change per build).
 *   - Runtime SWR for navigations + static assets.
 *   - Network-only for /api/* and POST/PUT/DELETE.
 */

const VERSION = "v3";
const APP_SHELL_CACHE = `naturdex-shell-${VERSION}`;
const RUNTIME_CACHE = `naturdex-runtime-${VERSION}`;

const APP_SHELL_URLS = [
  "/",
  "/manifest.json",
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !k.endsWith(VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== "GET") return;

  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(handleNavigation(req));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  if (req.destination === "image") {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }
});

async function handleNavigation(req) {
  const cache = await caches.open(APP_SHELL_CACHE);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  } catch {
    const cached = await cache.match(req);
    if (cached) return cached;
    const offline = await cache.match("/offline.html");
    if (offline) return offline;
    throw new Error("offline and no fallback");
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(req);
  const network = fetch(req)
    .then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => cached);
  return cached || network;
}

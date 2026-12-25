const CACHE_NAME = "bayaner-v21";
// Core files are cached individually so one missing optional file cannot break installation.
const APP_SHELL = [
  "./index.html", "./quran.html", "./surah.html", "./Style.css", "./pages.css",
  "./quran-data.js", "./quran-text.js", "./register-sw.js", "./auth.js", "./surah-sync.js",
  "./manifest.webmanifest", "./islamic-world-icon.svg", "./bayaner.jpg", "./quran.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return Promise.all(APP_SHELL.map(function (url) {
          return cache.add(url).catch(function () { /* optional file missing: ignore */ });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          .filter(function (key) { return /^(islamic-world-quran-|bayaner-)/.test(key) && key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0) return;           // never cache API responses

  // Pages: network first (fresh content), fall back to cache when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(function (c) { c.put(request, copy); }); }
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (hit) { return hit || caches.match("./index.html"); });
      })
    );
    return;
  }

  // Static assets: cache first, then network.
  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response.ok && request.destination !== "video" && request.destination !== "audio") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(request, copy); });
        }
        return response;
      });
    })
  );
});

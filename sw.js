// =========================================
// Kalam Portfolio - Service Worker
// =========================================

// Bump CACHE_VERSION whenever static assets or pages change.
const CACHE_VERSION = "v3";
const CACHE_NAME = "kalam-portfolio-" + CACHE_VERSION;

const APP_SHELL = [
  "./",
  "./index.html",
  "./projects.html",
  "./case-study-nanotech.html",
  "./hire.html",
  "./css/style.css",
  "./js/config.js",
  "./js/data.js",
  "./js/script.js",
  "./manifest.json",
  "./images/icon.svg",
  "./images/icon-192.png",
  "./images/icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") {
    return;
  }

  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  var isPageRequest =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  if (isPageRequest) {
    // Network-first for HTML so updates appear immediately, with offline fallback.
    event.respondWith(
      fetch(event.request)
        .then(function (networkResponse) {
          if (networkResponse && networkResponse.ok) {
            var copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, copy);
            });
          }
          return networkResponse;
        })
        .catch(function () {
          return caches.match(event.request).then(function (cached) {
            return cached || caches.match("./index.html");
          });
        })
    );
    return;
  }

  // Cache-first with background refresh for static assets.
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      var fetchPromise = fetch(event.request)
        .then(function (networkResponse) {
          if (networkResponse && networkResponse.ok) {
            var copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, copy);
            });
          }
          return networkResponse;
        })
        .catch(function () {
          return cached;
        });

      return cached || fetchPromise;
    })
  );
});


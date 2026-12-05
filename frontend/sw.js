// =========================================
// Kalam Portfolio - Service Worker
// =========================================

// Bump CACHE_VERSION whenever static assets or pages change.
const CACHE_VERSION = "v25";
const CACHE_NAME = "kalam-portfolio-" + CACHE_VERSION;

const APP_SHELL = [
  "/",
  "/index.html",
  "/css/style.css",
  "/css/responsive.css",
  "/js/main.js",
  "/js/api.js",
  "/js/default-content.js",
  "/js/components/modals.js",
  "/js/components/notes.js",
  "/js/components/cards.js",
  "/js/components/navigation.js",
  "/js/components/utils.js",
  "/manifest.json",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/images/kalam.jpg",
  "/offline.html"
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
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        );
      })
      .then(function () {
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
  // Never cache the API, the admin panel, or student portal data pages: always fresh from server.
  if (url.pathname.indexOf("/api/") === 0 || url.pathname.indexOf("admin") !== -1 || url.pathname.indexOf("learn") !== -1) {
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
            if (cached) return cached;
            // a page that was never opened before: the Home page if saved, else the offline page
            return caches.match("/index.html").then(function (home) {
              return home || caches.match("/offline.html");
            });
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

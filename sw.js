/* ONE.A Workflow service worker.
   Strategy: NETWORK-FIRST for everything same-origin so users always get the
   newest app.js/styles when online (cache is only an offline fallback —
   never serve stale code when the network works).
   Push + notificationclick handlers are ready for future Web Push
   (sent from a Supabase Edge Function once the database is connected). */
"use strict";
const CACHE = "onea-workflow-v20261218-0533";
const CORE = ["./", "./index.html", "./styles.css", "./app.js", "./games.js",
              "./i18n.js", "./config.js", "./manifest.webmanifest",
              "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE).catch(() => {}))
      .catch(() => {})
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // fonts/CDN/Supabase: network only
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === "navigate") {
          const shell = await caches.match("./index.html", { ignoreSearch: true });
          if (shell) return shell;
        }
        throw new Error("offline and not cached");
      })
  );
});

/* Future Web Push: payload JSON {title, body, url, tag} (or plain text). */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch (e) { data = { body: event.data ? event.data.text() : "" }; }
  const title = data.title || "ONE.A Workflow";
  const options = {
    body: data.body || "",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: data.tag || undefined,
    data: { url: data.url || "./" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ("focus" in client) {
          if ("navigate" in client && target !== "./") {
            return client.navigate(target).then(c => (c || client).focus()).catch(() => client.focus());
          }
          client.postMessage({ type: "notification-click", url: target });
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

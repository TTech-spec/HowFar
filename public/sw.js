// Zora service worker: makes the app installable and shows an offline page.
// Data always comes live from the network; only static files are cached.
const CACHE = "zora-v4";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/images/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }))
    );
  }
});

// Phone alerts (web push).
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: e.data ? e.data.text() : "Zora" };
  }
  // A call that has started rings: it stays on screen, vibrates, and offers Join.
  const calling = d.kind === "calling";
  e.waitUntil(
    self.registration.showNotification(d.title || "Zora", {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: d.tag,
      renotify: calling,
      requireInteraction: calling,
      vibrate: calling ? [600, 300, 600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
      actions: calling ? [{ action: "join", title: "Join" }, { action: "dismiss", title: "Not now" }] : [],
      data: { href: d.href || "/notifications" },
    })
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "dismiss") return;
  const href = (e.notification.data && e.notification.data.href) || "/notifications";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.navigate(href).then((w) => (w || c).focus());
      return self.clients.openWindow(href);
    })
  );
});

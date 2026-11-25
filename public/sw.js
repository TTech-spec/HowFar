// Zora service worker: makes the app installable and shows an offline page.
// Data always comes live from the network; only static files are cached.
const CACHE = "zora-v5";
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
  // The lock-screen card follows the design: app name, a short bold title, one line under it,
  // and up to two buttons that work without opening Zora.
  const calling = d.kind === "calling";
  const href = d.href || "/notifications";
  const ACTIONS = {
    calling: [{ action: "join", title: "Join" }, { action: "dismiss", title: "Not now" }],
    starting: [{ action: "join", title: "Join" }, { action: "dismiss", title: "Not now" }],
    invite: [{ action: "accept", title: "Accept" }, { action: "open", title: "See details" }],
    request: href.indexOf("request=") > -1 ? [{ action: "accept", title: "Accept" }, { action: "decline", title: "Not now" }] : [],
    item: [{ action: "done", title: "Mark done" }, { action: "tomorrow", title: "Tomorrow" }],
  };
  e.waitUntil(
    self.registration.showNotification(d.title || "Zora", {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: d.tag,
      renotify: calling,
      requireInteraction: calling,
      vibrate: calling ? [600, 300, 600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
      actions: ACTIONS[d.kind] || [],
      timestamp: Date.now(),
      data: { href: href, kind: d.kind || null },
    })
  );
});
const openApp = (href) =>
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) return c.navigate(href).then((w) => (w || c).focus());
    return self.clients.openWindow(href);
  });

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  const href = data.href || "/notifications";
  if (e.action === "dismiss") return;
  // Buttons that finish the job right here, without opening Zora.
  if (e.action === "accept" || e.action === "decline" || e.action === "done" || e.action === "tomorrow") {
    const said = { accept: "Accepted", decline: "Declined", done: "Marked done", tomorrow: "Moved to tomorrow" }[e.action];
    e.waitUntil(
      fetch("/api/push/action", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: data.kind, action: e.action, href: href }) })
        .then((r) => {
          if (!r.ok) throw new Error("failed");
          return self.registration.showNotification(said, { body: e.notification.title, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: "zora-done", silent: true });
        })
        .then(() => new Promise((ok) => setTimeout(ok, 2500)))
        .then(() => self.registration.getNotifications({ tag: "zora-done" }))
        .then((list) => list.forEach((n) => n.close()))
        .catch(() => openApp(href)) // signed out or offline: open Zora so they can do it there
    );
    return;
  }
  e.waitUntil(openApp(href));
});

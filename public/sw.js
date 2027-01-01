// Service worker mínimo: cache de arquivos estáticos e página offline.
// Nunca guarda dados (agenda/financeiro) nem confirma ações offline.
const CACHE = "sz-v2";
const OFFLINE = "/offline.html";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/brand/logo.jpg", "/icons/icon-192-v2.png"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/video/"))) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => { if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })));
    return;
  }
  if (req.mode === "navigate") e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
});
// Push: exibe notificações enviadas pelo servidor.
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || "Sara Zorzi Pilates", { body: d.body || "", icon: "/icons/icon-192-v2.png", badge: "/icons/icon-192-v2.png", data: { url: d.url || "/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", location.origin);
  const target = url.origin === location.origin ? url.href : location.origin;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => (ws[0] ? ws[0].focus().then((w) => w.navigate(target)) : clients.openWindow(target)).catch(() => clients.openWindow(target))));
});

const CACHE_NAME = "sole-market-ph-v2";
const APP_SHELL = ["/", "/manifest.webmanifest", "/sole-market-app-icon-v2.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;

  // Always try the current network response first. Do not let an old cached
  // homepage stand in for another route (for example, /bulk-orders).
  event.respondWith(
    fetch(new Request(event.request, { cache: "no-store" })).catch(async () => {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      if (event.request.mode === "navigate") {
        return new Response("You are offline. Reconnect to load the latest SOLE MARKET PH page.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
      return Response.error();
    })
  );
});


self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : "" }; }
  const title = data.title || "SOLE MARKET PH";
  const options = {
    body: data.body || "You have a new marketplace announcement.",
    icon: "/sole-market-app-icon-v2.svg",
    badge: "/sole-market-app-icon-v2.svg",
    data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/announcements" },
    tag: data.tag || "sole-market-announcement",
    renotify: true,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || "/announcements", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

// Dedicated service worker for the SOLE MARKET PH admin PWA.
// Intentionally network-only: never cache authenticated admin pages or API responses.
self.addEventListener("install", () => {
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

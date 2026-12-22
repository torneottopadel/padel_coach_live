import { setCacheNameDetails } from "workbox-core";
import {
  cleanupOutdatedCaches,
  precacheAndRoute,
  matchPrecache,
} from "workbox-precaching";
import { registerRoute } from "workbox-routing";

setCacheNameDetails({ prefix: "padel-live-v3" });
cleanupOutdatedCaches();
self.skipWaiting();
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
// Handle navigations before Workbox matches "/" to its cached index.html.
registerRoute(
  ({ request, url }) =>
    request.mode === "navigate" &&
    url.origin === self.location.origin &&
    ["/", "/index.html"].includes(url.pathname),
  async ({ request }) => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 4500);
    try {
      const response = await fetch(request, {
        cache: "no-store",
        signal: abort.signal,
      });
      if (
        response.ok &&
        response.headers.get("content-type")?.includes("text/html")
      )
        return response;
    } catch {
    } finally {
      clearTimeout(timer);
    }
    return (await matchPrecache("/index.html")) || Response.error();
  },
);
precacheAndRoute(self.__WB_MANIFEST);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("padel-live-v2"))
          .map((k) => caches.delete(k)),
      );
      const existing = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      await self.clients.claim();
      await Promise.allSettled(
        existing.map(async (win) => {
          if (!["/", "/index.html"].includes(new URL(win.url).pathname)) return;
          const channel = new MessageChannel();
          const acknowledged = await new Promise((resolve) => {
            const timer = setTimeout(() => resolve(false), 1300);
            channel.port1.onmessage = () => {
              clearTimeout(timer);
              resolve(true);
            };
            win.postMessage("padel-upgrade", [channel.port2]);
          });
          channel.port1.close();
          // Old releases cannot respond. Navigate without waiting on our own activation.
          if (!acknowledged) win.navigate(win.url).catch(() => {});
        }),
      );
    })(),
  ),
);

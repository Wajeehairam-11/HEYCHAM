const CACHE_NAME = "heycham-v2";

// Install service worker
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

// Activate service worker
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter((key) => key.startsWith("heycham-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// Receive push notifications
self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: "HEYCHAM",
      body: "You have a new notification.",
    };
  }

  const title = data.title || "HEYCHAM";

  const options = {
    body: data.body || "You have a new notification.",

    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",

    image: data.image || undefined,

    data: {
      url: data.url || "/",
    },

    vibrate: [200, 100, 200],

    tag: data.tag || `heycham-${Date.now()}`,

    renotify: true,
    silent: false,
    requireInteraction: true,

    timestamp: Date.now(),
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification click
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  );

  if (target.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clients) {
        if (client.url.startsWith(self.location.origin)) {
          await client.navigate(target.href);
          return client.focus();
        }
      }

      return self.clients.openWindow(target.href);
    })()
  );
});
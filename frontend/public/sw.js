const CACHE_NAME = "heycham-v1";

// Install service worker
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

// Activate service worker
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Receive push notification
self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = {
      title: "HEYCHAM",
      body: "You have a new notification.",
    };
  }

  const title = data.title || "HEYCHAM";

  const options = {
  body: data.body || "You have a new notification.",

  icon: data.icon || "/favicon.svg",

  badge: data.badge || "/favicon.svg",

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

// Open the correct conversation when notification is clicked
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  );

  // Prevent navigation to an external website
  if (target.origin !== self.location.origin) return;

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
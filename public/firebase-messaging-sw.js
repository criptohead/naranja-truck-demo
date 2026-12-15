importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
const messaging = firebase.messaging();

messaging.onBackgroundMessage(async (payload) => {
  const title =
    payload?.notification?.title ||
    payload?.data?.title ||
    "Naranja Truck";
  const body =
    payload?.notification?.body ||
    payload?.data?.body ||
    "Tienes una nueva actualización";
  const targetUrl =
    payload?.fcmOptions?.link ||
    payload?.data?.url ||
    "/";

  await self.registration.showNotification(title, {
    body,
    icon: "https://naranja-truck.vercel.app/icon-192.png",
    badge: "https://naranja-truck.vercel.app/icon-192.png",
    vibrate: [200, 100, 200],
    tag: `naranja-truck-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    data: { url: targetUrl },
  });

  if ("setAppBadge" in self.navigator) {
    const active = await self.registration.getNotifications();
    self.navigator.setAppBadge(active.length).catch(() => {});
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/";

  event.waitUntil(
    (async () => {
      if ("setAppBadge" in self.navigator) {
        const remaining = await self.registration.getNotifications();
        if (remaining.length > 0) {
          await self.navigator.setAppBadge(remaining.length).catch(() => {});
        } else if ("clearAppBadge" in self.navigator) {
          await self.navigator.clearAppBadge().catch(() => {});
        }
      }

      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          await client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })()
  );
});

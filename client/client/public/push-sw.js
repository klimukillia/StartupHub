/* Обробка push-сповіщень у service worker (підключається до sw.js через workbox.importScripts) */

self.addEventListener("push", (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch {
        data = { title: "StartupHub", body: event.data ? event.data.text() : "" };
    }

    event.waitUntil(
        self.registration.showNotification(data.title || "StartupHub", {
            body: data.body || "",
            tag: data.tag,
            renotify: Boolean(data.tag),
            icon: "/pwa-192x192.png",
            badge: "/pwa-64x64.png",
            data: { url: data.url || "/" }
        })
    );
});

// Натискання на сповіщення — відкриваємо потрібну сторінку (або фокусуємо вже відкрите вікно)
self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const target = new URL(event.notification.data?.url || "/", self.location.origin).href;

    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
            const existing = windows.find((w) => w.url.startsWith(self.location.origin));
            if (existing) {
                return existing.focus().then((w) => (w && "navigate" in w ? w.navigate(target) : w));
            }
            return self.clients.openWindow(target);
        })
    );
});

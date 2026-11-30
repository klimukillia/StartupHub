// Підписка на Web Push (системні сповіщення, навіть коли застосунок закритий)
import api from "./api";

export const pushSupported = () =>
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;

function urlBase64ToUint8Array(base64) {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// Активний service worker (у режимі розробки його немає — тоді null через 2 с)
function registration() {
    return Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(() => resolve(null), 2000))]);
}

export async function getPushState() {
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    const reg = await registration();
    if (!reg) return "unsupported";
    const sub = await reg.pushManager.getSubscription();
    return sub ? "on" : "off";
}

export async function enablePush() {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return permission === "denied" ? "denied" : "off";

    const { data } = await api.get("/push/key");
    const reg = await registration();
    if (!reg) return "unsupported";
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
        sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(data.publicKey)
        });
    }
    await api.post("/push/subscribe", { subscription: sub.toJSON() });
    return "on";
}

export async function disablePush() {
    if (!pushSupported()) return "unsupported";
    const reg = await registration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) {
        await api.post("/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
    }
    return "off";
}

// Системне сповіщення, коли вкладка у фоні (сайт відкритий, але користувач в іншій програмі)
export async function showLocalNotification({ title, body, url, tag }) {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const reg = await registration();
    if (!reg) return;
    reg.showNotification(title, {
        body,
        tag,
        icon: "/pwa-192x192.png",
        badge: "/pwa-64x64.png",
        data: { url }
    });
}

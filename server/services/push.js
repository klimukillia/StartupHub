// Web Push — системні сповіщення на телефоні / комп'ютері, навіть коли застосунок закритий.
// Працює, якщо в .env задано VAPID_PUBLIC_KEY і VAPID_PRIVATE_KEY (згенерувати: npm run vapid).
const webpush = require("web-push");
const User = require("../models/User");

const enabled = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
let configured = false;

function configure() {
    if (configured || !enabled()) return enabled();
    webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || "mailto:admin@startuphub.local",
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY
    );
    configured = true;
    return true;
}

async function sendPush(userId, payload) {
    if (!configure()) return;
    const user = await User.findById(userId).select("pushSubscriptions");
    if (!user || user.pushSubscriptions.length === 0) return;

    const expired = [];
    await Promise.all(
        user.pushSubscriptions.map((sub) =>
            webpush
                .sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload), { TTL: 3600 })
                .catch((err) => {
                    // 404/410 — підписка більше не дійсна (застосунок видалено або дозвіл відкликано)
                    if (err.statusCode === 404 || err.statusCode === 410) expired.push(sub.endpoint);
                })
        )
    );
    if (expired.length) {
        await User.updateOne({ _id: userId }, { $pull: { pushSubscriptions: { endpoint: { $in: expired } } } });
    }
}

module.exports = { sendPush, enabled };

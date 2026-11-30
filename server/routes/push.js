const express = require("express");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");
const { enabled } = require("../services/push");

const router = express.Router();

// GET /api/push/key — публічний VAPID-ключ для підписки в браузері
router.get("/key", (req, res) => {
    if (!enabled()) return res.status(404).json({ message: "Push is not configured", code: "push_disabled" });
    res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

const validSubscription = (sub) =>
    sub &&
    typeof sub.endpoint === "string" &&
    sub.endpoint.startsWith("https://") &&
    typeof sub.keys?.p256dh === "string" &&
    typeof sub.keys?.auth === "string";

// POST /api/push/subscribe { subscription } — зберегти підписку цього пристрою
router.post("/subscribe", requireAuth, async (req, res) => {
    const sub = req.body.subscription;
    if (!validSubscription(sub)) {
        return res.status(400).json({ message: "Invalid subscription", code: "invalid_data" });
    }
    // Один пристрій — одна підписка: якщо раніше на ньому був інший акаунт, забираємо підписку в нього
    await User.updateMany(
        { "pushSubscriptions.endpoint": sub.endpoint },
        { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } }
    );
    await User.updateOne(
        { _id: req.user._id },
        { $push: { pushSubscriptions: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } } }
    );
    res.status(201).json({ ok: true });
});

// POST /api/push/unsubscribe { endpoint } — вимкнути push на цьому пристрої
router.post("/unsubscribe", requireAuth, async (req, res) => {
    await User.updateOne(
        { _id: req.user._id },
        { $pull: { pushSubscriptions: { endpoint: String(req.body.endpoint || "") } } }
    );
    res.json({ ok: true });
});

module.exports = router;

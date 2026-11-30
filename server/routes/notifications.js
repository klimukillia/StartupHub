const express = require("express");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/auth");
const validateId = require("../middleware/validateId");
const { serialize } = require("../services/notifications");

const router = express.Router();
router.use(requireAuth);

// GET /api/notifications — останні 50 сповіщень + кількість непрочитаних
router.get("/", async (req, res) => {
    const [items, unread] = await Promise.all([
        Notification.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50),
        Notification.countDocuments({ user: req.user._id, read: false })
    ]);
    res.json({ items: await Promise.all(items.map(serialize)), unread });
});

// POST /api/notifications/read-all — позначити всі прочитаними
router.post("/read-all", async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ unread: 0 });
});

// POST /api/notifications/:id/read
router.post("/:id/read", validateId(), async (req, res) => {
    const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true });
    if (!n) return res.status(404).json({ message: "Not found" });
    res.json({ ok: true });
});

module.exports = router;

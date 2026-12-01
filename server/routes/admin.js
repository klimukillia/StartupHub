const express = require("express");
const User = require("../models/User");
const Idea = require("../models/Idea");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const Offer = require("../models/Offer");
const Review = require("../models/Review");
const Report = require("../models/Report");
const Image = require("../models/Image");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const validateId = require("../middleware/validateId");

const router = express.Router();
router.use(requireAuth, requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const WEEK = 7 * 24 * 60 * 60 * 1000;

// GET /api/admin/stats — розширена статистика платформи
router.get("/stats", async (req, res) => {
    const weekAgo = new Date(Date.now() - WEEK);

    const [users, blocked, admins, newUsers, ideas, newIdeas, conversations, messages, interests, byCategory, openReports, offers, dealsAccepted] =
        await Promise.all([
            User.countDocuments(),
            User.countDocuments({ blocked: true }),
            User.countDocuments({ isAdmin: true }),
            User.countDocuments({ createdAt: { $gte: weekAgo } }),
            Idea.countDocuments(),
            Idea.countDocuments({ createdAt: { $gte: weekAgo } }),
            Conversation.countDocuments(),
            Message.countDocuments(),
            Idea.aggregate([
                { $unwind: "$interests" },
                { $group: { _id: "$interests.type", count: { $sum: 1 } } }
            ]),
            // старі ідеї без категорії рахуємо як "other"
            Idea.aggregate([
                { $group: { _id: { $ifNull: ["$category", "other"] }, count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            Report.countDocuments({ status: "open" }),
            Offer.countDocuments(),
            Offer.countDocuments({ status: "accepted" })
        ]);

    const interestCount = (type) => interests.find((i) => i._id === type)?.count || 0;

    res.json({
        users,
        blocked,
        admins,
        newUsers,
        ideas,
        newIdeas,
        conversations,
        messages,
        interests: { invest: interestCount("invest"), buy: interestCount("buy") },
        openReports,
        offers,
        dealsAccepted,
        byCategory: byCategory.map((c) => ({ category: c._id || "other", count: c.count }))
    });
});

// GET /api/admin/users?search= — усі користувачі з кількістю їхніх ідей
router.get("/users", async (req, res) => {
    const filter = {};
    if (req.query.search) {
        const re = new RegExp(escapeRegex(String(req.query.search)), "i");
        filter.$or = [{ name: re }, { email: re }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });
    const counts = await Idea.aggregate([{ $group: { _id: "$owner", count: { $sum: 1 } } }]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    res.json(
        users.map((u) => ({
            ...u.toPrivate(),
            blocked: Boolean(u.blocked),
            ideasCount: countMap.get(String(u._id)) || 0
        }))
    );
});

// PATCH /api/admin/users/:id { blocked?, isAdmin? } — блокування / права адміна
router.patch("/users/:id", validateId(), async (req, res) => {
    if (req.user._id.equals(req.params.id)) {
        return res.status(400).json({ message: "You cannot change your own account here", code: "self_action" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Not found" });

    if (typeof req.body.blocked === "boolean") user.blocked = req.body.blocked;
    if (typeof req.body.isAdmin === "boolean") user.isAdmin = req.body.isAdmin;
    await user.save();

    res.json({ ...user.toPrivate(), blocked: user.blocked });
});

// DELETE /api/admin/users/:id — видалити користувача разом з його ідеями, інтересами та чатами
router.delete("/users/:id", validateId(), async (req, res) => {
    if (req.user._id.equals(req.params.id)) {
        return res.status(400).json({ message: "You cannot delete yourself", code: "self_action" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Not found" });

    const conversationIds = await Conversation.find({ participants: user._id }).distinct("_id");

    await Promise.all([
        Idea.deleteMany({ owner: user._id }),
        Idea.updateMany({ "interests.user": user._id }, { $pull: { interests: { user: user._id } } }),
        Message.deleteMany({ conversation: { $in: conversationIds } }),
        Conversation.deleteMany({ _id: { $in: conversationIds } }),
        Notification.deleteMany({ $or: [{ user: user._id }, { actor: user._id }] }),
        Offer.deleteMany({ $or: [{ from: user._id }, { to: user._id }] }),
        Review.deleteMany({ $or: [{ author: user._id }, { target: user._id }] }),
        Report.deleteMany({ $or: [{ reporter: user._id }, { user: user._id }] }),
        Image.deleteMany({ owner: user._id })
    ]);
    await user.deleteOne();

    res.json({ message: "User deleted" });
});

// GET /api/admin/ideas?search= — усі ідеї з автором і кількістю інтересу
router.get("/ideas", async (req, res) => {
    const filter = {};
    if (req.query.search) {
        const re = new RegExp(escapeRegex(String(req.query.search)), "i");
        filter.$or = [{ title: re }, { description: re }, { author: re }];
    }

    const ideas = await Idea.find(filter).sort({ createdAt: -1 }).populate("owner", "name email");

    res.json(
        ideas.map((i) => ({
            _id: i._id,
            title: i.title,
            category: i.category,
            price: i.price,
            owner: i.owner,
            author: i.author,
            createdAt: i.createdAt,
            interestCounts: {
                invest: i.interests.filter((x) => x.type === "invest").length,
                buy: i.interests.filter((x) => x.type === "buy").length
            }
        }))
    );
});

// DELETE /api/admin/ideas/:id
router.delete("/ideas/:id", validateId(), async (req, res) => {
    const idea = await Idea.findByIdAndDelete(req.params.id);
    if (!idea) return res.status(404).json({ message: "Not found" });
    await Promise.all([
        Notification.deleteMany({ idea: idea._id, type: { $ne: "message" } }),
        Offer.deleteMany({ idea: idea._id }),
        Report.updateMany({ idea: idea._id, status: "open" }, { status: "resolved", resolvedBy: req.user._id, resolvedAt: new Date() }),
        idea.image ? Image.deleteOne({ _id: idea.image }) : null,
        User.updateMany({ favorites: idea._id }, { $pull: { favorites: idea._id } })
    ]);
    res.json({ message: "Idea deleted" });
});

// ===== Скарги =====

// GET /api/admin/reports?status=open|resolved|dismissed|all
router.get("/reports", async (req, res) => {
    const status = ["open", "resolved", "dismissed"].includes(req.query.status) ? req.query.status : null;
    const filter = status ? { status } : req.query.status === "all" ? {} : { status: "open" };

    const reports = await Report.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate("reporter", "name email")
        .populate("idea", "title")
        .populate("user", "name email blocked")
        .populate("resolvedBy", "name");
    res.json(reports);
});

// PATCH /api/admin/reports/:id { status: "resolved" | "dismissed" | "open" }
router.patch("/reports/:id", validateId(), async (req, res) => {
    if (!["open", "resolved", "dismissed"].includes(req.body.status)) {
        return res.status(400).json({ message: "Invalid status", code: "invalid_data" });
    }
    const open = req.body.status === "open";
    const report = await Report.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status, resolvedBy: open ? null : req.user._id, resolvedAt: open ? null : new Date() },
        { new: true }
    );
    if (!report) return res.status(404).json({ message: "Not found" });
    res.json(report);
});

module.exports = router;

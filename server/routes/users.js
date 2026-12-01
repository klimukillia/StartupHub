const express = require("express");
const User = require("../models/User");
const mongoose = require("mongoose");
const Idea = require("../models/Idea");
const Image = require("../models/Image");
const Review = require("../models/Review");
const Offer = require("../models/Offer");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { requireAuth, requireVerified, optionalAuth } = require("../middleware/auth");
const notifications = require("../services/notifications");
const validateId = require("../middleware/validateId");

const router = express.Router();

// PUT /api/users/me — редагування профілю
router.put("/me", requireAuth, async (req, res) => {
    const { name, bio, role, language } = req.body;

    if (typeof name === "string") {
        if (!name.trim()) return res.status(400).json({ message: "Name is required", code: "invalid_data" });
        req.user.name = name.trim();
    }
    if (typeof bio === "string") req.user.bio = bio.slice(0, 1000);
    if (["founder", "investor", "both"].includes(role)) req.user.role = role;
    if (["uk", "pl", "en"].includes(language)) req.user.language = language;

    // Підписка на категорії: сповіщення про нові ідеї в них
    if (Array.isArray(req.body.subscribedCategories)) {
        req.user.subscribedCategories = [...new Set(req.body.subscribedCategories)].filter((c) => Idea.CATEGORIES.includes(c));
    }

    // Аватар: id власного завантаженого зображення або null, щоб прибрати
    if (req.body.avatar !== undefined) {
        const oldAvatar = req.user.avatar;
        if (req.body.avatar === null || req.body.avatar === "") {
            req.user.avatar = null;
        } else {
            const id = String(req.body.avatar).replace(/^\/api\/images\//, "");
            if (!mongoose.isValidObjectId(id) || !(await Image.exists({ _id: id, owner: req.user._id }))) {
                return res.status(400).json({ message: "Invalid image", code: "invalid_image" });
            }
            req.user.avatar = id;
        }
        if (oldAvatar && String(oldAvatar) !== String(req.user.avatar)) await Image.deleteOne({ _id: oldAvatar });
    }

    await req.user.save();
    res.json(req.user.toPrivate());
});

// GET /api/users/me/interests — ідеї, якими цікавиться поточний користувач
router.get("/me/interests", requireAuth, async (req, res) => {
    const ideas = await Idea.find({ "interests.user": req.user._id })
        .select("title category interests createdAt")
        .sort({ createdAt: -1 });

    res.json(
        ideas.map((idea) => ({
            _id: idea._id,
            title: idea.title,
            category: idea.category,
            types: idea.interests.filter((i) => i.user.equals(req.user._id)).map((i) => i.type)
        }))
    );
});

// GET /api/users/me/stats — статистика автора: перегляди, інтерес, обране, динаміка за 14 днів
router.get("/me/stats", requireAuth, async (req, res) => {
    const ideas = await Idea.find({ owner: req.user._id }).select("title views viewsByDay interests favoritesCount createdAt");

    const DAYS = 14;
    const days = [];
    for (let i = DAYS - 1; i >= 0; i--) {
        days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    }
    const daily = days.map((day) => ({ day, views: 0, interests: 0 }));
    const byDay = new Map(daily.map((d) => [d.day, d]));

    for (const idea of ideas) {
        for (const v of idea.viewsByDay) byDay.get(v.day) && (byDay.get(v.day).views += v.count);
        for (const i of idea.interests) {
            const d = byDay.get(new Date(i.createdAt).toISOString().slice(0, 10));
            if (d) d.interests += 1;
        }
    }

    const perIdea = ideas
        .map((i) => ({
            _id: i._id,
            title: i.title,
            views: i.views || 0,
            invest: i.interests.filter((x) => x.type === "invest").length,
            buy: i.interests.filter((x) => x.type === "buy").length,
            favorites: i.favoritesCount || 0
        }))
        .sort((a, b) => b.views - a.views);

    const sum = (key) => perIdea.reduce((acc, i) => acc + i[key], 0);
    res.json({
        totals: { ideas: ideas.length, views: sum("views"), invest: sum("invest"), buy: sum("buy"), favorites: sum("favorites") },
        daily,
        perIdea
    });
});

// GET /api/users/:id — публічний профіль + ідеї користувача
router.get("/:id", validateId(), optionalAuth, async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "Not found" });

    const ideas = await Idea.find({ owner: user._id }).sort({ createdAt: -1 });

    res.json({
        user: user.toPublic(),
        ideas: ideas.map((i) => ({
            _id: i._id,
            title: i.title,
            description: i.description,
            category: i.category,
            price: i.price,
            image: i.image ? `/api/images/${i.image}` : null,
            views: i.views || 0,
            favoritesCount: i.favoritesCount || 0,
            sold: Boolean(i.sold),
            isFavorite: Boolean(req.user && req.user.favorites.some((f) => f.equals(i._id))),
            createdAt: i.createdAt,
            interestCounts: {
                invest: i.interests.filter((x) => x.type === "invest").length,
                buy: i.interests.filter((x) => x.type === "buy").length
            }
        }))
    });
});

// ===== Відгуки та рейтинг =====

// Залишити відгук можна лише тому, з ким було спілкування (є ваше повідомлення в спільному діалозі)
// або угода (пропозиція між вами)
async function canReview(authorId, targetId) {
    if (authorId.equals(targetId)) return false;
    const conversationIds = await Conversation.find({ participants: { $all: [authorId, targetId] } }).distinct("_id");
    if (conversationIds.length && (await Message.exists({ conversation: { $in: conversationIds }, sender: authorId }))) {
        return true;
    }
    return Boolean(
        await Offer.exists({
            $or: [
                { from: authorId, to: targetId },
                { from: targetId, to: authorId }
            ]
        })
    );
}

async function ratingOf(userId) {
    const [agg] = await Review.aggregate([
        { $match: { target: new mongoose.Types.ObjectId(String(userId)) } },
        { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }
    ]);
    return { avg: agg ? Math.round(agg.avg * 10) / 10 : 0, count: agg ? agg.count : 0 };
}

// GET /api/users/:id/reviews — відгуки, середня оцінка і чи може поточний користувач залишити відгук
router.get("/:id/reviews", validateId(), optionalAuth, async (req, res) => {
    if (!(await User.exists({ _id: req.params.id }))) return res.status(404).json({ message: "Not found" });

    const reviews = await Review.find({ target: req.params.id })
        .sort({ updatedAt: -1 })
        .limit(100)
        .populate("author", "name avatar");

    const mine = req.user ? reviews.find((r) => r.author && r.author._id.equals(req.user._id)) : null;
    res.json({
        rating: await ratingOf(req.params.id),
        canReview: req.user ? await canReview(req.user._id, new mongoose.Types.ObjectId(req.params.id)) : false,
        myReview: mine ? { rating: mine.rating, text: mine.text } : null,
        items: reviews.map((r) => ({
            _id: r._id,
            rating: r.rating,
            text: r.text,
            updatedAt: r.updatedAt,
            author: r.author
                ? { _id: r.author._id, name: r.author.name, avatar: r.author.avatar ? `/api/images/${r.author.avatar}` : null }
                : null
        }))
    });
});

// POST /api/users/:id/reviews { rating: 1..5, text? } — створити або оновити свій відгук
router.post("/:id/reviews", validateId(), requireAuth, requireVerified, async (req, res) => {
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Rating must be 1-5", code: "invalid_data" });
    }
    const target = await User.findById(req.params.id).select("language");
    if (!target) return res.status(404).json({ message: "Not found" });
    if (!(await canReview(req.user._id, target._id))) {
        return res.status(403).json({ message: "No interaction with this user", code: "review_not_allowed" });
    }

    const text = typeof req.body.text === "string" ? req.body.text.trim().slice(0, 1000) : "";
    const existing = await Review.findOne({ author: req.user._id, target: target._id });
    if (existing) {
        Object.assign(existing, { rating, text });
        await existing.save();
    } else {
        await Review.create({ author: req.user._id, target: target._id, rating, text });
        await notifications.reviewAdded({ recipient: target, actor: req.user, text });
    }
    res.status(existing ? 200 : 201).json({ rating: await ratingOf(target._id) });
});

// DELETE /api/users/:id/reviews — видалити свій відгук
router.delete("/:id/reviews", validateId(), requireAuth, async (req, res) => {
    await Review.deleteOne({ author: req.user._id, target: req.params.id });
    res.json({ rating: await ratingOf(req.params.id) });
});

module.exports = router;

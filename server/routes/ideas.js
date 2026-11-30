const express = require("express");
const Idea = require("../models/Idea");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { requireAuth, optionalAuth } = require("../middleware/auth");
const validateId = require("../middleware/validateId");
const notifications = require("../services/notifications");

const router = express.Router();

const OWNER_FIELDS = "name email role";

// Формує відповідь: лічильники інтересу + чи зацікавлений поточний користувач
function serialize(idea, currentUser, { withInterestedUsers = false } = {}) {
    const obj = idea.toObject();
    const interests = obj.interests || [];
    const me = currentUser ? currentUser._id.toString() : null;
    const userId = (i) => (i.user && i.user._id ? i.user._id : i.user).toString();

    obj.interestCounts = {
        invest: interests.filter((i) => i.type === "invest").length,
        buy: interests.filter((i) => i.type === "buy").length
    };
    obj.myInterests = me ? interests.filter((i) => userId(i) === me).map((i) => i.type) : [];

    if (withInterestedUsers) {
        obj.interestedUsers = interests
            .filter((i) => i.user && i.user._id)
            .map((i) => ({
                _id: i.user._id,
                name: i.user.name,
                role: i.user.role,
                type: i.type,
                createdAt: i.createdAt
            }));
    }
    delete obj.interests;
    return obj;
}

function pickIdeaFields(body) {
    const data = {};
    if (typeof body.title === "string") data.title = body.title.trim();
    if (typeof body.description === "string") data.description = body.description.trim();
    if (Idea.CATEGORIES.includes(body.category)) data.category = body.category;
    if (body.price === null || body.price === "") data.price = null;
    else if (body.price !== undefined && !Number.isNaN(Number(body.price)) && Number(body.price) >= 0) {
        data.price = Number(body.price);
    }
    return data;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/ideas?search=&category=&owner=&sort=new|popular
router.get("/", optionalAuth, async (req, res) => {
    const filter = {};
    const { search, category, owner, sort } = req.query;

    if (search) {
        const re = new RegExp(escapeRegex(String(search)), "i");
        filter.$or = [{ title: re }, { description: re }];
    }
    if (category && Idea.CATEGORIES.includes(category)) filter.category = category;
    if (owner) filter.owner = owner;

    const ideas = await Idea.find(filter).sort({ createdAt: -1 }).populate("owner", OWNER_FIELDS);
    const result = ideas.map((i) => serialize(i, req.user));

    if (sort === "popular") {
        const total = (i) => i.interestCounts.invest + i.interestCounts.buy;
        result.sort((a, b) => total(b) - total(a));
    }

    res.json(result);
});

// GET /api/ideas/categories
router.get("/categories", (req, res) => res.json(Idea.CATEGORIES));

// GET /api/ideas/:id
router.get("/:id", validateId(), optionalAuth, async (req, res) => {
    const idea = await Idea.findById(req.params.id)
        .populate("owner", OWNER_FIELDS)
        .populate("interests.user", "name role");

    if (!idea) return res.status(404).json({ message: "Not found" });

    res.json(serialize(idea, req.user, { withInterestedUsers: true }));
});

// POST /api/ideas
router.post("/", requireAuth, async (req, res) => {
    const data = pickIdeaFields(req.body);
    if (!data.title || !data.description) {
        return res.status(400).json({ message: "Title and description are required", code: "invalid_data" });
    }

    const idea = await Idea.create({ ...data, owner: req.user._id, author: req.user.email });
    await idea.populate("owner", OWNER_FIELDS);
    res.status(201).json(serialize(idea, req.user));
});

// Перевірка, що ідея існує і належить поточному користувачу (адміну дозволено все)
async function loadOwnIdea(req, res) {
    const idea = await Idea.findById(req.params.id);
    if (!idea) {
        res.status(404).json({ message: "Not found" });
        return null;
    }
    const isOwner = idea.owner && idea.owner.equals(req.user._id);
    if (!isOwner && !req.user.isAdmin) {
        res.status(403).json({ message: "Forbidden", code: "forbidden" });
        return null;
    }
    return idea;
}

// PUT /api/ideas/:id
router.put("/:id", validateId(), requireAuth, async (req, res) => {
    const idea = await loadOwnIdea(req, res);
    if (!idea) return;

    const data = pickIdeaFields(req.body);
    if (data.title === "" || data.description === "") {
        return res.status(400).json({ message: "Title and description are required", code: "invalid_data" });
    }
    Object.assign(idea, data, { updatedAt: new Date() });
    await idea.save();
    await idea.populate("owner", OWNER_FIELDS);
    res.json(serialize(idea, req.user));
});

// DELETE /api/ideas/:id
router.delete("/:id", validateId(), requireAuth, async (req, res) => {
    const idea = await loadOwnIdea(req, res);
    if (!idea) return;

    await Promise.all([idea.deleteOne(), Notification.deleteMany({ idea: idea._id, type: { $ne: "message" } })]);
    res.json({ message: "Idea deleted" });
});

// POST /api/ideas/:id/interest  { type: "invest" | "buy" } — перемикач (додати / прибрати)
router.post("/:id/interest", validateId(), requireAuth, async (req, res) => {
    const { type } = req.body;
    if (!["invest", "buy"].includes(type)) {
        return res.status(400).json({ message: "Invalid type", code: "invalid_data" });
    }

    const idea = await Idea.findById(req.params.id);
    if (!idea) return res.status(404).json({ message: "Not found" });

    if (idea.owner && idea.owner.equals(req.user._id)) {
        return res.status(400).json({ message: "You cannot react to your own idea", code: "own_idea" });
    }

    const index = idea.interests.findIndex((i) => i.user.equals(req.user._id) && i.type === type);
    const added = index < 0;
    if (added) idea.interests.push({ user: req.user._id, type });
    else idea.interests.splice(index, 1);

    await idea.save();

    // Сповіщаємо автора ідеї (у реальному часі та push-сповіщенням)
    if (idea.owner) {
        const owner = await User.findById(idea.owner).select("language");
        if (owner) {
            const args = { owner, actor: req.user, idea, kind: type };
            if (added) await notifications.interestAdded(args);
            else await notifications.interestRemoved(args);
        }
    }
    await idea.populate([
        { path: "owner", select: OWNER_FIELDS },
        { path: "interests.user", select: "name role" }
    ]);
    res.json(serialize(idea, req.user, { withInterestedUsers: true }));
});

module.exports = router;

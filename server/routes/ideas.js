const express = require("express");
const mongoose = require("mongoose");
const Idea = require("../models/Idea");
const User = require("../models/User");
const Image = require("../models/Image");
const Notification = require("../models/Notification");
const { requireAuth, requireVerified, optionalAuth } = require("../middleware/auth");
const validateId = require("../middleware/validateId");
const notifications = require("../services/notifications");

const router = express.Router();

const OWNER_FIELDS = "name role avatar";
const imageUrl = (id) => (id ? `/api/images/${id._id || id}` : null);

// Формує відповідь: лічильники інтересу, чи зацікавлений / чи в обраному в поточного користувача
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
    obj.isFavorite = Boolean(currentUser && (currentUser.favorites || []).some((f) => f.equals(idea._id)));
    obj.image = imageUrl(obj.image);
    if (obj.owner && obj.owner._id) obj.owner.avatar = imageUrl(obj.owner.avatar);

    if (withInterestedUsers) {
        obj.interestedUsers = interests
            .filter((i) => i.user && i.user._id)
            .map((i) => ({
                _id: i.user._id,
                name: i.user.name,
                role: i.user.role,
                avatar: imageUrl(i.user.avatar),
                type: i.type,
                createdAt: i.createdAt
            }));
    }
    delete obj.interests;
    delete obj.viewsByDay;
    delete obj.author; // email автора не розкриваємо
    return obj;
}

// Обкладинкою може бути лише зображення, завантажене автором ідеї (або адміном, що редагує)
async function pickImage(body, ownerIds) {
    if (body.image === null || body.image === "") return { ok: true, value: null };
    if (body.image === undefined) return { ok: true, value: undefined };
    const id = String(body.image).replace(/^\/api\/images\//, "");
    if (!mongoose.isValidObjectId(id)) return { ok: false };
    const exists = await Image.exists({ _id: id, owner: { $in: ownerIds } });
    return exists ? { ok: true, value: id } : { ok: false };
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
    // Деталі для інвесторів
    if (Idea.STAGES.includes(body.stage)) data.stage = body.stage;
    if (body.fundingGoal === null || body.fundingGoal === "") data.fundingGoal = null;
    else if (body.fundingGoal !== undefined && Number(body.fundingGoal) >= 0) data.fundingGoal = Number(body.fundingGoal);
    if (typeof body.team === "string") data.team = body.team.trim().slice(0, 1000);
    if (typeof body.website === "string") {
        const url = body.website.trim();
        // лише http(s)-посилання, щоб не можна було підставити javascript: тощо
        data.website = /^https?:\/\/[^\s]+$/i.test(url) ? url.slice(0, 300) : "";
    }
    return data;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const num = (v) => (v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

const SORTS = {
    new: { createdAt: -1 },
    popular: { interestTotal: -1, createdAt: -1 },
    views: { views: -1, createdAt: -1 },
    price_asc: { hasPrice: -1, price: 1, createdAt: -1 },
    price_desc: { price: -1, createdAt: -1 },
    relevance: { relevance: -1, interestTotal: -1, createdAt: -1 }
};

// GET /api/ideas?search=&category=&owner=&sort=&minPrice=&maxPrice=&forSale=1&favorites=1&page=&limit=
// Без параметра page повертає масив (сумісність), з page — { items, total, page, pages }
router.get("/", optionalAuth, async (req, res) => {
    const filter = {};
    const { category, owner, forSale, favorites } = req.query;
    const search = String(req.query.search || "").trim().slice(0, 100);
    // з пошуковим запитом за замовчуванням сортуємо за релевантністю
    const sort = SORTS[req.query.sort] ? req.query.sort : search ? "relevance" : "new";

    // Пошук: повнотекстовий індекс MongoDB (цілі слова в будь-якому порядку)
    // + регулярний вираз для частини слова («fin» знайде «fintech»)
    let textIds = [];
    let searchRe = null;
    if (search) {
        searchRe = new RegExp(escapeRegex(search), "i");
        textIds = await Idea.find({ $text: { $search: search } })
            .select("_id")
            .limit(500)
            .then((docs) => docs.map((d) => d._id))
            .catch(() => {
                // індексу ще немає (нова база) — створюємо у фоні, а поки шукаємо лише за частиною слова
                Idea.syncIndexes().catch(() => {});
                return [];
            });
        filter.$or = [{ title: searchRe }, { description: searchRe }, { _id: { $in: textIds } }];
    }
    if (category && Idea.CATEGORIES.includes(category)) filter.category = category;
    if (owner && mongoose.isValidObjectId(owner)) filter.owner = new mongoose.Types.ObjectId(String(owner));

    const minPrice = num(req.query.minPrice);
    const maxPrice = num(req.query.maxPrice);
    if (forSale === "1" || minPrice !== null || maxPrice !== null) {
        filter.price = { $ne: null };
        if (minPrice !== null) filter.price.$gte = minPrice;
        if (maxPrice !== null) filter.price.$lte = maxPrice;
        filter.sold = { $ne: true };
    }
    if (favorites === "1") {
        if (!req.user) return res.status(401).json({ message: "Authorization required" });
        filter._id = { $in: req.user.favorites || [] };
    }

    const paged = req.query.page !== undefined;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const pipeline = [
        { $match: filter },
        {
            $addFields: {
                interestTotal: { $size: { $ifNull: ["$interests", []] } },
                hasPrice: { $cond: [{ $eq: [{ $ifNull: ["$price", null] }, null] }, 0, 1] },
                // релевантність: збіг у назві важливіший за збіг в описі
                relevance: searchRe
                    ? {
                          $add: [
                              { $cond: [{ $regexMatch: { input: "$title", regex: searchRe } }, 10, 0] },
                              {
                                  $cond: [
                                      { $regexMatch: { input: "$title", regex: new RegExp(`^${escapeRegex(search)}`, "i") } },
                                      5,
                                      0
                                  ]
                              },
                              { $cond: [{ $regexMatch: { input: "$description", regex: searchRe } }, 2, 0] },
                              { $cond: [{ $in: ["$_id", textIds] }, 3, 0] }
                          ]
                      }
                    : 0
            }
        },
        { $sort: SORTS[sort] },
        ...(paged ? [{ $skip: (page - 1) * limit }, { $limit: limit }] : []),
        { $project: { _id: 1 } }
    ];

    const [ids, total] = await Promise.all([
        Idea.aggregate(pipeline),
        paged ? Idea.countDocuments(filter) : Promise.resolve(0)
    ]);
    const order = ids.map((d) => String(d._id));
    const docs = await Idea.find({ _id: { $in: order } }).populate("owner", OWNER_FIELDS);
    docs.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
    const items = docs.map((i) => serialize(i, req.user));

    if (!paged) return res.json(items);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/ideas/categories
router.get("/categories", (req, res) => res.json(Idea.CATEGORIES));

// GET /api/ideas/suggest?q= — підказки під час введення пошуку (до 6 назв)
router.get("/suggest", async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q.length < 2) return res.json([]);
    const re = new RegExp(escapeRegex(q), "i");
    const starts = new RegExp(`^${escapeRegex(q)}`, "i");
    const ideas = await Idea.find({ title: re }).select("title category").sort({ views: -1 }).limit(20);
    // спочатку ті, що починаються з введеного тексту
    ideas.sort((a, b) => Number(starts.test(b.title)) - Number(starts.test(a.title)));
    res.json(ideas.slice(0, 6).map((i) => ({ _id: i._id, title: i.title, category: i.category })));
});

// Популярність для рекомендацій: інтерес важить більше за перегляди
const POPULARITY = {
    $add: [{ $multiply: [{ $size: { $ifNull: ["$interests", []] } }, 5] }, { $ifNull: ["$favoritesCount", 0] }, { $multiply: [{ $ifNull: ["$views", 0] }, 0.1] }]
};

async function topIdeas(match, limit, user) {
    const ids = await Idea.aggregate([
        { $match: match },
        { $addFields: { score: POPULARITY } },
        { $sort: { score: -1, createdAt: -1 } },
        { $limit: limit },
        { $project: { _id: 1 } }
    ]);
    const order = ids.map((d) => String(d._id));
    const docs = await Idea.find({ _id: { $in: order } }).populate("owner", OWNER_FIELDS);
    docs.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
    return docs.map((i) => serialize(i, user));
}

// GET /api/ideas/recommended — «Може вас зацікавити»: категорії з обраного та інтересів користувача
router.get("/recommended", requireAuth, async (req, res) => {
    const seen = await Idea.find({
        $or: [{ _id: { $in: req.user.favorites } }, { "interests.user": req.user._id }]
    }).select("category");
    const categories = [...new Set([...seen.map((i) => i.category), ...(req.user.subscribedCategories || [])])];
    const exclude = [...req.user.favorites, ...seen.map((i) => i._id)];

    const base = { owner: { $ne: req.user._id }, _id: { $nin: exclude }, sold: { $ne: true } };
    let items = categories.length ? await topIdeas({ ...base, category: { $in: categories } }, 6, req.user) : [];
    // мало збігів — доповнюємо просто популярними ідеями
    if (items.length < 6) {
        const more = await topIdeas(
            { ...base, _id: { $nin: [...exclude, ...items.map((i) => i._id)] } },
            6 - items.length,
            req.user
        );
        items = [...items, ...more];
    }
    res.json({ categories, items });
});

// GET /api/ideas/:id/similar — схожі ідеї (та сама категорія, найпопулярніші)
router.get("/:id/similar", validateId(), optionalAuth, async (req, res) => {
    const idea = await Idea.findById(req.params.id).select("category");
    if (!idea) return res.status(404).json({ message: "Not found" });
    res.json(await topIdeas({ _id: { $ne: idea._id }, category: idea.category }, 4, req.user));
});

// GET /api/ideas/:id
router.get("/:id", validateId(), optionalAuth, async (req, res) => {
    const idea = await Idea.findById(req.params.id)
        .populate("owner", OWNER_FIELDS)
        .populate("interests.user", "name role avatar");

    if (!idea) return res.status(404).json({ message: "Not found" });

    res.json(serialize(idea, req.user, { withInterestedUsers: true }));
});

// POST /api/ideas
router.post("/", requireAuth, requireVerified, async (req, res) => {
    const data = pickIdeaFields(req.body);
    if (!data.title || !data.description) {
        return res.status(400).json({ message: "Title and description are required", code: "invalid_data" });
    }

    const image = await pickImage(req.body, [req.user._id]);
    if (!image.ok) return res.status(400).json({ message: "Invalid image", code: "invalid_image" });

    const idea = await Idea.create({
        ...data,
        image: image.value || null,
        owner: req.user._id,
        author: req.user.email
    });
    await idea.populate("owner", OWNER_FIELDS);
    res.status(201).json(serialize(idea, req.user));

    // Підписникам категорії — сповіщення про нову ідею (після відповіді, щоб не затримувати автора)
    notifications.newIdeaInCategory({ idea, actor: req.user }).catch((err) => console.error("notify error:", err.message));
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
    const image = await pickImage(req.body, [req.user._id, idea.owner].filter(Boolean));
    if (!image.ok) return res.status(400).json({ message: "Invalid image", code: "invalid_image" });
    const oldImage = idea.image;
    if (image.value !== undefined) data.image = image.value;

    Object.assign(idea, data, { updatedAt: new Date() });
    await idea.save();
    // стару обкладинку, яку замінили, видаляємо
    if (oldImage && image.value !== undefined && String(oldImage) !== String(image.value)) {
        await Image.deleteOne({ _id: oldImage });
    }
    await idea.populate("owner", OWNER_FIELDS);
    res.json(serialize(idea, req.user));
});

// DELETE /api/ideas/:id
router.delete("/:id", validateId(), requireAuth, async (req, res) => {
    const idea = await loadOwnIdea(req, res);
    if (!idea) return;

    await Promise.all([
        idea.deleteOne(),
        idea.image ? Image.deleteOne({ _id: idea.image }) : null,
        Notification.deleteMany({ idea: idea._id, type: { $ne: "message" } }),
        User.updateMany({ favorites: idea._id }, { $pull: { favorites: idea._id } })
    ]);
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
        { path: "interests.user", select: "name role avatar" }
    ]);
    res.json(serialize(idea, req.user, { withInterestedUsers: true }));
});

// POST /api/ideas/:id/favorite — додати / прибрати з обраного (перемикач)
router.post("/:id/favorite", validateId(), requireAuth, async (req, res) => {
    const idea = await Idea.findById(req.params.id).select("_id");
    if (!idea) return res.status(404).json({ message: "Not found" });

    const isFavorite = req.user.favorites.some((f) => f.equals(idea._id));
    await User.updateOne(
        { _id: req.user._id },
        isFavorite ? { $pull: { favorites: idea._id } } : { $addToSet: { favorites: idea._id } }
    );
    const updated = await Idea.findByIdAndUpdate(
        idea._id,
        { $inc: { favoritesCount: isFavorite ? -1 : 1 } },
        { new: true }
    ).select("favoritesCount");
    res.json({ isFavorite: !isFavorite, favoritesCount: Math.max(0, updated.favoritesCount) });
});

// POST /api/ideas/:id/view — зарахувати перегляд (власні перегляди автора не рахуються)
router.post("/:id/view", validateId(), optionalAuth, async (req, res) => {
    const idea = await Idea.findById(req.params.id).select("owner viewsByDay");
    if (!idea) return res.status(404).json({ message: "Not found" });
    if (req.user && idea.owner && idea.owner.equals(req.user._id)) return res.json({ counted: false });

    const day = new Date().toISOString().slice(0, 10);
    const hasDay = idea.viewsByDay.some((d) => d.day === day);
    await Idea.updateOne(
        { _id: idea._id },
        hasDay
            ? { $inc: { views: 1, "viewsByDay.$[d].count": 1 } }
            : { $inc: { views: 1 }, $push: { viewsByDay: { $each: [{ day, count: 1 }], $slice: -30 } } },
        hasDay ? { arrayFilters: [{ "d.day": day }] } : {}
    );
    res.json({ counted: true });
});

module.exports = router;

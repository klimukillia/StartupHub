const express = require("express");
const User = require("../models/User");
const Idea = require("../models/Idea");
const { requireAuth } = require("../middleware/auth");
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

    await req.user.save();
    res.json(req.user.toPublic());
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

// GET /api/users/:id — публічний профіль + ідеї користувача
router.get("/:id", validateId(), async (req, res) => {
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
            createdAt: i.createdAt,
            interestCounts: {
                invest: i.interests.filter((x) => x.type === "invest").length,
                buy: i.interests.filter((x) => x.type === "buy").length
            }
        }))
    });
});

module.exports = router;

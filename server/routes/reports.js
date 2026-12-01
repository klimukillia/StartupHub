const express = require("express");
const mongoose = require("mongoose");
const Report = require("../models/Report");
const Idea = require("../models/Idea");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const REASONS = ["spam", "fraud", "offensive", "other"];

// POST /api/reports { targetType: "idea" | "user", targetId, reason, text? }
router.post("/", requireAuth, async (req, res) => {
    const { targetType, targetId, reason, text } = req.body;
    if (!["idea", "user"].includes(targetType) || !mongoose.isValidObjectId(targetId) || !REASONS.includes(reason)) {
        return res.status(400).json({ message: "Invalid report", code: "invalid_data" });
    }

    const Model = targetType === "idea" ? Idea : User;
    if (!(await Model.exists({ _id: targetId }))) return res.status(404).json({ message: "Not found" });
    if (targetType === "user" && req.user._id.equals(targetId)) {
        return res.status(400).json({ message: "Cannot report yourself", code: "self_action" });
    }

    // повторна відкрита скарга від того ж користувача на той самий об'єкт не створюється
    const filter = { reporter: req.user._id, targetType, [targetType]: targetId, status: "open" };
    const existing = await Report.findOne(filter);
    if (existing) return res.status(200).json({ _id: existing._id, duplicate: true });

    const report = await Report.create({
        ...filter,
        reason,
        text: typeof text === "string" ? text.trim().slice(0, 1000) : ""
    });
    res.status(201).json({ _id: report._id });
});

module.exports = router;

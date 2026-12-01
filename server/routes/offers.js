const express = require("express");
const mongoose = require("mongoose");
const Offer = require("../models/Offer");
const Idea = require("../models/Idea");
const User = require("../models/User");
const { requireAuth, requireVerified } = require("../middleware/auth");
const validateId = require("../middleware/validateId");
const notifications = require("../services/notifications");

const router = express.Router();
router.use(requireAuth);

const POPULATE = [
    { path: "idea", select: "title price sold" },
    { path: "from", select: "name avatar" },
    { path: "to", select: "name avatar" }
];

function serialize(offer, me) {
    const o = offer.toObject();
    for (const key of ["from", "to"]) {
        if (o[key] && o[key]._id) o[key].avatar = o[key].avatar ? `/api/images/${o[key].avatar}` : null;
    }
    o.incoming = o.to && String(o.to._id || o.to) === String(me._id);
    return o;
}

// GET /api/offers?box=incoming|outgoing — пропозиції, отримані або надіслані поточним користувачем
router.get("/", async (req, res) => {
    const box = req.query.box === "outgoing" ? "outgoing" : "incoming";
    const filter = box === "incoming" ? { to: req.user._id } : { from: req.user._id };
    if (mongoose.isValidObjectId(req.query.idea)) filter.idea = req.query.idea;

    const [offers, pendingIncoming] = await Promise.all([
        Offer.find(filter).sort({ createdAt: -1 }).limit(100).populate(POPULATE),
        Offer.countDocuments({ to: req.user._id, status: "pending" })
    ]);
    res.json({ items: offers.map((o) => serialize(o, req.user)), pendingIncoming });
});

// POST /api/offers { ideaId, type, amount, share?, message? }
router.post("/", requireVerified, async (req, res) => {
    const { ideaId, type, message } = req.body;
    const amount = Number(req.body.amount);
    const share = req.body.share === undefined || req.body.share === "" || req.body.share === null ? null : Number(req.body.share);

    if (!mongoose.isValidObjectId(ideaId) || !["invest", "buy"].includes(type) || !(amount >= 1)) {
        return res.status(400).json({ message: "Invalid offer", code: "invalid_data" });
    }
    if (type === "invest" && (share === null || !(share > 0 && share <= 100))) {
        return res.status(400).json({ message: "Share is required for investment", code: "invalid_data" });
    }

    const idea = await Idea.findById(ideaId).select("owner title sold");
    if (!idea || !idea.owner) return res.status(404).json({ message: "Not found" });
    if (idea.owner.equals(req.user._id)) {
        return res.status(400).json({ message: "Own idea", code: "own_idea" });
    }
    if (idea.sold) return res.status(400).json({ message: "Idea already sold", code: "idea_sold" });

    // одна активна пропозиція одного типу від користувача на ідею
    const existing = await Offer.findOne({ idea: idea._id, from: req.user._id, type, status: "pending" });
    if (existing) return res.status(409).json({ message: "Offer already pending", code: "offer_pending" });

    const offer = await Offer.create({
        idea: idea._id,
        from: req.user._id,
        to: idea.owner,
        type,
        amount,
        share: type === "invest" ? share : null,
        message: typeof message === "string" ? message.trim().slice(0, 1000) : ""
    });

    const owner = await User.findById(idea.owner).select("language");
    if (owner) await notifications.offerEvent({ recipient: owner, actor: req.user, idea, offer, kind: "offer_new" });

    await offer.populate(POPULATE);
    res.status(201).json(serialize(offer, req.user));
});

// Зміна статусу: accept / reject — отримувач (автор ідеї), withdraw — відправник
async function changeStatus(req, res, action) {
    const offer = await Offer.findById(req.params.id);
    if (!offer) return res.status(404).json({ message: "Not found" });

    const isRecipient = offer.to.equals(req.user._id);
    const isSender = offer.from.equals(req.user._id);
    if ((action === "withdraw" && !isSender) || (action !== "withdraw" && !isRecipient)) {
        return res.status(403).json({ message: "Forbidden", code: "forbidden" });
    }
    if (offer.status !== "pending") {
        return res.status(400).json({ message: "Offer is not pending", code: "offer_closed" });
    }

    const idea = await Idea.findById(offer.idea).select("title sold owner");
    if (action === "accept" && offer.type === "buy" && idea?.sold) {
        return res.status(400).json({ message: "Idea already sold", code: "idea_sold" });
    }

    offer.status = { accept: "accepted", reject: "rejected", withdraw: "withdrawn" }[action];
    offer.respondedAt = new Date();
    await offer.save();

    // Ідею продано — решта пропозицій купівлі автоматично відхиляються
    if (action === "accept" && offer.type === "buy" && idea) {
        idea.sold = true;
        await idea.save();
        await Offer.updateMany(
            { idea: idea._id, type: "buy", status: "pending", _id: { $ne: offer._id } },
            { status: "rejected", respondedAt: new Date() }
        );
    }

    if (action !== "withdraw" && idea) {
        const sender = await User.findById(offer.from).select("language");
        if (sender) {
            await notifications.offerEvent({
                recipient: sender,
                actor: req.user,
                idea,
                offer,
                kind: action === "accept" ? "offer_accepted" : "offer_rejected"
            });
        }
    }

    await offer.populate(POPULATE);
    res.json(serialize(offer, req.user));
}

router.post("/:id/accept", validateId(), (req, res) => changeStatus(req, res, "accept"));
router.post("/:id/reject", validateId(), (req, res) => changeStatus(req, res, "reject"));
router.post("/:id/withdraw", validateId(), (req, res) => changeStatus(req, res, "withdraw"));

module.exports = router;

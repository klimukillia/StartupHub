const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");
const Idea = require("../models/Idea");
const { requireAuth } = require("../middleware/auth");
const validateId = require("../middleware/validateId");
const realtime = require("../services/realtime");
const notifications = require("../services/notifications");

const router = express.Router();
router.use(requireAuth);

async function loadOwnConversation(req, res) {
    const conversation = await Conversation.findById(req.params.id)
        .populate("participants", "name role")
        .populate("idea", "title");
    if (!conversation) {
        res.status(404).json({ message: "Not found" });
        return null;
    }
    if (!conversation.participants.some((p) => p._id.equals(req.user._id))) {
        res.status(403).json({ message: "Forbidden", code: "forbidden" });
        return null;
    }
    return conversation;
}

const unreadFilter = (userId, conversationIds) => ({
    conversation: { $in: conversationIds },
    sender: { $ne: userId },
    readBy: { $ne: userId }
});

// GET /api/conversations — список діалогів з кількістю непрочитаних
router.get("/", async (req, res) => {
    const conversations = await Conversation.find({ participants: req.user._id })
        .sort({ lastMessageAt: -1 })
        .populate("participants", "name role")
        .populate("idea", "title");

    const result = await Promise.all(
        conversations.map(async (c) => ({
            _id: c._id,
            idea: c.idea,
            other: c.participants.find((p) => !p._id.equals(req.user._id)) || null,
            lastMessage: c.lastMessage,
            lastMessageAt: c.lastMessageAt,
            unread: await Message.countDocuments(unreadFilter(req.user._id, [c._id]))
        }))
    );

    res.json(result);
});

// GET /api/conversations/unread — загальна кількість непрочитаних (для бейджа в меню)
router.get("/unread", async (req, res) => {
    const ids = await Conversation.find({ participants: req.user._id }).distinct("_id");
    const count = await Message.countDocuments(unreadFilter(req.user._id, ids));
    res.json({ count });
});

// POST /api/conversations { userId, ideaId? } — знайти або створити діалог
router.post("/", async (req, res) => {
    const { userId, ideaId } = req.body;

    if (!mongoose.isValidObjectId(userId) || req.user._id.equals(userId)) {
        return res.status(400).json({ message: "Invalid user", code: "invalid_data" });
    }
    if (!(await User.exists({ _id: userId }))) {
        return res.status(404).json({ message: "User not found" });
    }

    const idea = mongoose.isValidObjectId(ideaId) && (await Idea.exists({ _id: ideaId })) ? ideaId : null;

    let conversation = await Conversation.findOne({
        participants: { $all: [req.user._id, userId], $size: 2 },
        idea
    });

    if (!conversation) {
        conversation = await Conversation.create({ participants: [req.user._id, userId], idea });
    }

    res.status(201).json({ _id: conversation._id });
});

// GET /api/conversations/:id — діалог + повідомлення (позначає вхідні як прочитані)
router.get("/:id", validateId(), async (req, res) => {
    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;

    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 }).limit(500);

    const marked = await Message.updateMany(unreadFilter(req.user._id, [conversation._id]), {
        $addToSet: { readBy: req.user._id }
    });
    await notifications.conversationRead(req.user._id, conversation._id);
    if (marked.modifiedCount) {
        // інші вкладки / пристрої цього користувача оновлять лічильник непрочитаних
        realtime.emitToUser(req.user._id, "conversation:read", { conversationId: String(conversation._id) });
    }

    res.json({
        _id: conversation._id,
        idea: conversation.idea,
        other: conversation.participants.find((p) => !p._id.equals(req.user._id)) || null,
        messages: messages.map((m) => ({
            _id: m._id,
            text: m.text,
            sender: m.sender,
            createdAt: m.createdAt
        }))
    });
});

// POST /api/conversations/:id/read — позначити вхідні прочитаними (чат відкритий, прийшло нове повідомлення)
router.post("/:id/read", validateId(), async (req, res) => {
    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;

    const marked = await Message.updateMany(unreadFilter(req.user._id, [conversation._id]), {
        $addToSet: { readBy: req.user._id }
    });
    await notifications.conversationRead(req.user._id, conversation._id);
    if (marked.modifiedCount) {
        realtime.emitToUser(req.user._id, "conversation:read", { conversationId: String(conversation._id) });
    }
    res.json({ ok: true });
});

// POST /api/conversations/:id/messages { text }
router.post("/:id/messages", validateId(), async (req, res) => {
    const text = (req.body.text || "").trim();
    if (!text) return res.status(400).json({ message: "Empty message", code: "invalid_data" });

    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;

    const message = await Message.create({
        conversation: conversation._id,
        sender: req.user._id,
        text: text.slice(0, 2000),
        readBy: [req.user._id]
    });

    await Conversation.updateOne(
        { _id: conversation._id },
        { lastMessage: message.text.slice(0, 120), lastMessageAt: message.createdAt }
    );

    const payload = {
        _id: message._id,
        text: message.text,
        sender: message.sender,
        createdAt: message.createdAt
    };

    // Миттєва доставка всім учасникам (і іншим пристроям відправника) + сповіщення отримувачу
    for (const participant of conversation.participants) {
        realtime.emitToUser(participant._id, "message:new", {
            conversationId: String(conversation._id),
            message: payload,
            lastMessage: message.text.slice(0, 120),
            lastMessageAt: message.createdAt
        });
        if (!participant._id.equals(req.user._id)) {
            const recipient = await User.findById(participant._id).select("language");
            if (recipient) {
                await notifications.messageReceived({
                    recipient,
                    actor: req.user,
                    conversation,
                    text: message.text
                });
            }
        }
    }

    res.status(201).json(payload);
});

module.exports = router;

const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");
const Idea = require("../models/Idea");
const Image = require("../models/Image");
const { requireAuth, requireVerified } = require("../middleware/auth");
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

// Повідомлення у форматі для клієнта: вкладення як посилання, readByOther — для позначки ✓✓
function serializeMessage(m, otherIds = []) {
    return {
        _id: m._id,
        text: m.text,
        sender: m.sender,
        createdAt: m.createdAt,
        attachment: m.attachment?.file
            ? {
                  url: `/api/images/${m.attachment.file}`,
                  kind: m.attachment.kind,
                  name: m.attachment.name,
                  size: m.attachment.size
              }
            : null,
        readByOther: otherIds.length > 0 && otherIds.every((id) => (m.readBy || []).some((r) => r.equals(id)))
    };
}

// Позначає вхідні прочитаними і повідомляє: свої вкладки (лічильник) та співрозмовника (✓✓)
async function markRead(conversation, user) {
    const marked = await Message.updateMany(unreadFilter(user._id, [conversation._id]), {
        $addToSet: { readBy: user._id }
    });
    await notifications.conversationRead(user._id, conversation._id);
    if (marked.modifiedCount) {
        const conversationId = String(conversation._id);
        realtime.emitToUser(user._id, "conversation:read", { conversationId });
        for (const p of conversation.participants) {
            if (!p._id.equals(user._id)) {
                realtime.emitToUser(p._id, "messages:read", { conversationId, readerId: String(user._id) });
            }
        }
    }
}

// GET /api/conversations/:id — діалог + повідомлення (позначає вхідні як прочитані)
router.get("/:id", validateId(), async (req, res) => {
    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;

    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 }).limit(500);
    await markRead(conversation, req.user);

    const otherIds = conversation.participants.filter((p) => !p._id.equals(req.user._id)).map((p) => p._id);
    res.json({
        _id: conversation._id,
        idea: conversation.idea,
        other: conversation.participants.find((p) => !p._id.equals(req.user._id)) || null,
        messages: messages.map((m) => serializeMessage(m, otherIds))
    });
});

// POST /api/conversations/:id/read — позначити вхідні прочитаними (чат відкритий, прийшло нове повідомлення)
router.post("/:id/read", validateId(), async (req, res) => {
    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;
    await markRead(conversation, req.user);
    res.json({ ok: true });
});

// POST /api/conversations/:id/messages { text?, attachment? } — attachment: id власного завантаженого файлу
router.post("/:id/messages", validateId(), requireVerified, async (req, res) => {
    const text = (req.body.text || "").trim().slice(0, 2000);

    let attachment = null;
    if (req.body.attachment) {
        const id = String(req.body.attachment).replace(/^\/api\/images\//, "");
        const file = mongoose.isValidObjectId(id)
            ? await Image.findOne({ _id: id, owner: req.user._id }).select("contentType name size")
            : null;
        if (!file) return res.status(400).json({ message: "Invalid attachment", code: "invalid_image" });
        attachment = {
            file: file._id,
            kind: file.contentType === "application/pdf" ? "file" : "image",
            name: file.name,
            size: file.size
        };
    }
    if (!text && !attachment) return res.status(400).json({ message: "Empty message", code: "invalid_data" });

    const conversation = await loadOwnConversation(req, res);
    if (!conversation) return;

    const message = await Message.create({
        conversation: conversation._id,
        sender: req.user._id,
        text,
        attachment,
        readBy: [req.user._id]
    });

    // у списку діалогів: текст або значок вкладення
    const preview = text ? text.slice(0, 120) : attachment.kind === "image" ? "📷" : `📎 ${attachment.name || "PDF"}`;
    await Conversation.updateOne({ _id: conversation._id }, { lastMessage: preview, lastMessageAt: message.createdAt });

    const payload = serializeMessage(message);

    // Миттєва доставка всім учасникам (і іншим пристроям відправника) + сповіщення отримувачу
    for (const participant of conversation.participants) {
        realtime.emitToUser(participant._id, "message:new", {
            conversationId: String(conversation._id),
            message: payload,
            lastMessage: preview,
            lastMessageAt: message.createdAt
        });
        if (!participant._id.equals(req.user._id)) {
            const recipient = await User.findById(participant._id).select("language");
            if (recipient) {
                await notifications.messageReceived({
                    recipient,
                    actor: req.user,
                    conversation,
                    text: preview
                });
            }
        }
    }

    res.status(201).json(payload);
});

module.exports = router;

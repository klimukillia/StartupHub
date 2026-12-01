// Обмін подіями в реальному часі (Socket.IO): нові повідомлення, «друкує…», онлайн-статус, сповіщення
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const { tokenOutdated } = require("../middleware/auth");

let io = null;
const online = new Map(); // userId -> кількість відкритих вкладок / пристроїв

const room = (userId) => `user:${userId}`;

function init(httpServer, corsOrigin) {
    io = new Server(httpServer, { cors: { origin: corsOrigin } });

    // Автентифікація сокета тим самим JWT, що й REST API
    io.use(async (socket, next) => {
        try {
            const payload = jwt.verify(socket.handshake.auth?.token || "", process.env.JWT_SECRET);
            const user = await User.findById(payload.id).select("_id blocked passwordChangedAt");
            if (!user || user.blocked || tokenOutdated(payload, user)) return next(new Error("unauthorized"));
            socket.userId = user._id.toString();
            next();
        } catch {
            next(new Error("unauthorized"));
        }
    });

    io.on("connection", (socket) => {
        const { userId } = socket;
        socket.join(room(userId));

        const count = (online.get(userId) || 0) + 1;
        online.set(userId, count);
        if (count === 1) socket.broadcast.emit("presence", { userId, online: true });
        socket.emit("presence:list", [...online.keys()]);

        // «друкує…» — пересилаємо лише іншим учасникам діалогу
        socket.on("typing", async ({ conversationId, typing } = {}) => {
            try {
                const conversation = await Conversation.findOne({
                    _id: conversationId,
                    participants: userId
                }).select("participants");
                if (!conversation) return;
                conversation.participants
                    .map(String)
                    .filter((p) => p !== userId)
                    .forEach((p) =>
                        io.to(room(p)).emit("typing", { conversationId, userId, typing: Boolean(typing) })
                    );
            } catch {
                // невалідний id — ігноруємо
            }
        });

        socket.on("disconnect", () => {
            const left = (online.get(userId) || 1) - 1;
            if (left > 0) {
                online.set(userId, left);
            } else {
                online.delete(userId);
                io.emit("presence", { userId, online: false });
            }
        });
    });

    return io;
}

function emitToUser(userId, event, data) {
    if (io) io.to(room(String(userId))).emit(event, data);
}

const isOnline = (userId) => online.has(String(userId));

module.exports = { init, emitToUser, isOnline };

const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
    {
        participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
        idea: { type: mongoose.Schema.Types.ObjectId, ref: "Idea", default: null },
        lastMessage: { type: String, default: "" },
        lastMessageAt: { type: Date, default: Date.now }
    },
    { timestamps: true }
);

// Індекс: діалоги користувача, найсвіжіші першими
conversationSchema.index({ participants: 1, lastMessageAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);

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

module.exports = mongoose.model("Conversation", conversationSchema);

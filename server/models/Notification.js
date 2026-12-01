const mongoose = require("mongoose");

// Сповіщення користувача: інтерес до його ідеї або нові повідомлення в чаті
const notificationSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        type: {
            type: String,
            enum: ["interest_invest", "interest_buy", "message", "offer_new", "offer_accepted", "offer_rejected", "review", "new_idea"],
            required: true
        },
        offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer", default: null },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        idea: { type: mongoose.Schema.Types.ObjectId, ref: "Idea", default: null },
        conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", default: null },
        // Для повідомлень: текст останнього і скільки непрочитаних зібрано в одне сповіщення
        text: { type: String, default: "" },
        count: { type: Number, default: 1 },
        read: { type: Boolean, default: false }
    },
    { timestamps: true }
);

notificationSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);

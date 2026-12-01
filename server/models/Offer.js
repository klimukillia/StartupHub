const mongoose = require("mongoose");

// Пропозиція угоди: інвестиція (сума + частка) або купівля ідеї (сума)
const offerSchema = new mongoose.Schema(
    {
        idea: { type: mongoose.Schema.Types.ObjectId, ref: "Idea", required: true, index: true },
        from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        type: { type: String, enum: ["invest", "buy"], required: true },
        amount: { type: Number, required: true, min: 1, max: 1e12 },
        // Частка в стартапі (%) — лише для інвестиції
        share: { type: Number, min: 0.01, max: 100, default: null },
        message: { type: String, default: "", maxlength: 1000 },
        status: {
            type: String,
            enum: ["pending", "accepted", "rejected", "withdrawn"],
            default: "pending"
        },
        respondedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

offerSchema.index({ to: 1, status: 1, createdAt: -1 });
offerSchema.index({ idea: 1, type: 1, status: 1 });

module.exports = mongoose.model("Offer", offerSchema);

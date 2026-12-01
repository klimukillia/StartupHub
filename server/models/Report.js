const mongoose = require("mongoose");

// Скарга на ідею або користувача — розглядається адміністратором
const reportSchema = new mongoose.Schema(
    {
        reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        targetType: { type: String, enum: ["idea", "user"], required: true },
        idea: { type: mongoose.Schema.Types.ObjectId, ref: "Idea", default: null },
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        reason: { type: String, enum: ["spam", "fraud", "offensive", "other"], required: true },
        text: { type: String, default: "", maxlength: 1000 },
        status: { type: String, enum: ["open", "resolved", "dismissed"], default: "open", index: true },
        resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        resolvedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Report", reportSchema);

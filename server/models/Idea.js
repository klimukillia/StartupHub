const mongoose = require("mongoose");

const CATEGORIES = ["it", "ecommerce", "fintech", "education", "health", "food", "travel", "other"];

const interestSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        type: { type: String, enum: ["invest", "buy"], required: true },
        createdAt: { type: Date, default: Date.now }
    },
    { _id: false }
);

const ideaSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, maxlength: 10000 },
    category: { type: String, enum: CATEGORIES, default: "other" },
    price: { type: Number, min: 0, default: null },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // email автора — залишено для сумісності зі старими записами
    author: { type: String },
    interests: { type: [interestSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

ideaSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model("Idea", ideaSchema);

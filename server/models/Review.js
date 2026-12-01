const mongoose = require("mongoose");

// Відгук про користувача (після спілкування або угоди). Один відгук від автора на кожного користувача.
const reviewSchema = new mongoose.Schema(
    {
        author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        target: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        text: { type: String, default: "", maxlength: 1000 }
    },
    { timestamps: true }
);

reviewSchema.index({ author: 1, target: 1 }, { unique: true });

module.exports = mongoose.model("Review", reviewSchema);

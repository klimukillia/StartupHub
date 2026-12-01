const mongoose = require("mongoose");

const CATEGORIES = ["it", "ecommerce", "fintech", "education", "health", "food", "travel", "other"];
// Етап розвитку: ідея → прототип → MVP → є продажі
const STAGES = ["idea", "prototype", "mvp", "revenue"];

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
    // Обкладинка ідеї (колекція images)
    image: { type: mongoose.Schema.Types.ObjectId, ref: "Image", default: null },
    // Перегляди: загальна кількість і по днях (останні 30 днів) — для статистики автора
    views: { type: Number, default: 0 },
    viewsByDay: { type: [{ _id: false, day: String, count: Number }], default: [] },
    // Скільки користувачів додали ідею в обране
    favoritesCount: { type: Number, default: 0 },
    // Ідею продано (прийнято пропозицію купівлі)
    sold: { type: Boolean, default: false },
    // Деталі для інвесторів
    stage: { type: String, enum: STAGES, default: "idea" },
    fundingGoal: { type: Number, min: 0, default: null }, // скільки інвестицій потрібно, $
    team: { type: String, default: "", maxlength: 1000 },
    website: { type: String, default: "", maxlength: 300 },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Індекси: повнотекстовий пошук (назва важливіша за опис) і часті фільтри / сортування
ideaSchema.index({ title: "text", description: "text" }, { weights: { title: 5, description: 1 }, default_language: "none" });
ideaSchema.index({ category: 1, createdAt: -1 });
ideaSchema.index({ owner: 1, createdAt: -1 });
ideaSchema.index({ createdAt: -1 });
ideaSchema.index({ views: -1 });
ideaSchema.index({ price: 1 });

ideaSchema.statics.CATEGORIES = CATEGORIES;
ideaSchema.statics.STAGES = STAGES;

module.exports = mongoose.model("Idea", ideaSchema);

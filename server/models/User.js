const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        // Хеш пароля (bcrypt). Старі записи могли містити пароль відкритим текстом —
        // він автоматично перехешовується при першому вході.
        password: { type: String, required: true },
        bio: { type: String, default: "", maxlength: 1000 },
        role: {
            type: String,
            enum: ["founder", "investor", "both"],
            default: "both"
        },
        language: { type: String, enum: ["uk", "pl", "en"], default: "uk" },
        // Адміністратор платформи. Призначається лише скриптом make-admin.js або іншим адміном,
        // через форму реєстрації стати адміном неможливо.
        isAdmin: { type: Boolean, default: false },
        // Заблокований користувач не може увійти чи користуватися API
        blocked: { type: Boolean, default: false },
        avatar: { type: mongoose.Schema.Types.ObjectId, ref: "Image", default: null },
        // Обрані ідеї
        favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: "Idea" }],
        // Відновлення пароля: хеш одноразового токена і термін дії
        resetTokenHash: { type: String, default: null },
        resetTokenExpires: { type: Date, default: null },
        // Підтвердження email: новий акаунт отримує лист із посиланням
        emailVerified: { type: Boolean, default: false },
        verifyTokenHash: { type: String, default: null },
        verifyTokenExpires: { type: Date, default: null },
        // Підписка на нові ідеї в обраних категоріях
        subscribedCategories: { type: [String], default: [] },
        // Коли востаннє змінено пароль: токени, видані раніше, перестають діяти
        passwordChangedAt: { type: Date, default: null },
        // Підписки Web Push (по одній на кожен пристрій / браузер)
        pushSubscriptions: [
            {
                _id: false,
                endpoint: { type: String, required: true },
                keys: { p256dh: String, auth: String },
                createdAt: { type: Date, default: Date.now }
            }
        ]
    },
    { timestamps: true }
);

userSchema.methods.toPublic = function () {
    // Публічні дані (видно всім). Email сюди не входить — його бачать лише власник і адмін.
    return {
        _id: this._id,
        name: this.name,
        bio: this.bio,
        role: this.role,
        language: this.language,
        isAdmin: Boolean(this.isAdmin),
        avatar: this.avatar ? `/api/images/${this.avatar}` : null,
        emailVerified: this.emailVerified !== false,
        createdAt: this.createdAt
    };
};

// Дані для самого користувача (і адміністратора): + email і налаштування
userSchema.methods.toPrivate = function () {
    return {
        ...this.toPublic(),
        email: this.email,
        subscribedCategories: this.subscribedCategories || []
    };
};

module.exports = mongoose.model("User", userSchema);

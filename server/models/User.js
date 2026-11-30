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
    return {
        _id: this._id,
        name: this.name,
        email: this.email,
        bio: this.bio,
        role: this.role,
        language: this.language,
        isAdmin: Boolean(this.isAdmin),
        createdAt: this.createdAt
    };
};

module.exports = mongoose.model("User", userSchema);

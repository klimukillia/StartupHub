const mongoose = require("mongoose");

// Файли користувачів: обкладинки ідей, аватари, вкладення в чаті (фото та PDF).
// Зберігаються прямо в MongoDB — так вони не зникають на хостингах без постійного диска (Render free тощо).
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const imageSchema = new mongoose.Schema(
    {
        owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        contentType: { type: String, enum: TYPES, required: true },
        data: { type: Buffer, required: true },
        size: { type: Number, required: true },
        // оригінальна назва файлу (для PDF у чаті)
        name: { type: String, default: "", maxlength: 200 }
    },
    { timestamps: true }
);

imageSchema.statics.TYPES = TYPES;
imageSchema.statics.MAX_SIZE = 2 * 1024 * 1024; // фото: 2 МБ (клієнт стискає перед завантаженням)
imageSchema.statics.MAX_PDF_SIZE = 5 * 1024 * 1024; // документи: 5 МБ

module.exports = mongoose.model("Image", imageSchema);

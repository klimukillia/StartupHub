const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
    {
        conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        // текст може бути порожнім, якщо є вкладення
        text: { type: String, default: "", trim: true, maxlength: 2000 },
        // вкладення: фото або PDF (колекція images)
        attachment: {
            type: {
                _id: false,
                file: { type: mongoose.Schema.Types.ObjectId, ref: "Image" },
                kind: { type: String, enum: ["image", "file"] },
                name: String,
                size: Number
            },
            default: null
        },
        readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
    },
    { timestamps: true }
);

// Індекс: повідомлення діалогу в хронологічному порядку
messageSchema.index({ conversation: 1, createdAt: 1 });

module.exports = mongoose.model("Message", messageSchema);

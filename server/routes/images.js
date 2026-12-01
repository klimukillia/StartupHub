const express = require("express");
const Image = require("../models/Image");
const { requireAuth } = require("../middleware/auth");
const validateId = require("../middleware/validateId");

const router = express.Router();

// Перевірка «магічних байтів», щоб не довіряти лише заголовку Content-Type
function detectType(buf) {
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "image/png";
    }
    if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
        return "image/webp";
    }
    if (buf.length > 5 && buf.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
    return null;
}

// Назва файлу з заголовка X-File-Name (закодована encodeURIComponent); прибираємо шлях і керуючі символи
function fileName(req) {
    try {
        const raw = decodeURIComponent(String(req.get("x-file-name") || ""));
        // eslint-disable-next-line no-control-regex
        return raw.split(/[\\/]/).pop().replace(/[\u0000-\u001f"]/g, "").slice(0, 200);
    } catch {
        return "";
    }
}

// POST /api/images — тіло запиту: сам файл (JPEG / PNG / WebP до 2 МБ або PDF до 5 МБ)
router.post(
    "/",
    requireAuth,
    express.raw({ type: Image.TYPES, limit: Image.MAX_PDF_SIZE }),
    async (req, res) => {
        const buf = Buffer.isBuffer(req.body) ? req.body : null;
        const type = buf && detectType(buf);
        if (!type) return res.status(400).json({ message: "Unsupported file", code: "invalid_image" });

        const max = type === "application/pdf" ? Image.MAX_PDF_SIZE : Image.MAX_SIZE;
        if (buf.length > max) return res.status(413).json({ message: "File is too large", code: "too_large" });

        const image = await Image.create({
            owner: req.user._id,
            contentType: type,
            data: buf,
            size: buf.length,
            name: fileName(req)
        });
        res.status(201).json({
            _id: image._id,
            url: `/api/images/${image._id}`,
            type: type === "application/pdf" ? "file" : "image",
            name: image.name,
            size: image.size
        });
    }
);

// GET /api/images/:id — віддає файл; кешується браузером «назавжди» (id змінюється разом із файлом)
router.get("/:id", validateId(), async (req, res) => {
    const image = await Image.findById(req.params.id).select("contentType data name");
    if (!image) return res.status(404).json({ message: "Not found" });
    res.set({
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff"
    });
    if (image.contentType === "application/pdf") {
        // документ відкривається в ізольованому режимі — без доступу до сайту
        res.set("Content-Security-Policy", "sandbox");
        res.set("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(image.name || "document.pdf")}`);
    }
    res.send(image.data);
});

module.exports = router;

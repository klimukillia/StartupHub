const express = require("express");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const { signToken, requireAuth } = require("../middleware/auth");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/register
router.post("/register", async (req, res) => {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!name || !EMAIL_RE.test(email) || password.length < 6) {
        return res.status(400).json({ message: "Invalid data", code: "invalid_data" });
    }

    if (await User.findOne({ email })) {
        return res.status(409).json({ message: "User already exists", code: "user_exists" });
    }

    const user = await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        role: ["founder", "investor", "both"].includes(req.body.role) ? req.body.role : "both"
    });

    res.status(201).json({ token: signToken(user), user: user.toPublic() });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    const user = await User.findOne({ email });
    if (!user) {
        return res.status(401).json({ message: "Invalid credentials", code: "invalid_credentials" });
    }

    let ok;
    if (user.password.startsWith("$2")) {
        ok = await bcrypt.compare(password, user.password);
    } else {
        // Старий акаунт з відкритим паролем: перевіряємо і одразу хешуємо
        ok = user.password === password;
        if (ok) {
            user.password = await bcrypt.hash(password, 10);
            await user.save();
        }
    }

    if (!ok) {
        return res.status(401).json({ message: "Invalid credentials", code: "invalid_credentials" });
    }

    if (user.blocked) {
        return res.status(403).json({ message: "Account is blocked", code: "blocked" });
    }

    res.json({ token: signToken(user), user: user.toPublic() });
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
    res.json(req.user.toPublic());
});

module.exports = router;

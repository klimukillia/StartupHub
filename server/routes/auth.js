const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const mail = require("../services/mail");
const { rejectWeakPassword } = require("../utils/password");
const { loginLimiter, accountLimiter } = require("../middleware/security");
const User = require("../models/User");
const { signToken, requireAuth } = require("../middleware/auth");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/register
router.post("/register", accountLimiter, async (req, res) => {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";

    if (!name || !EMAIL_RE.test(email)) {
        return res.status(400).json({ message: "Invalid data", code: "invalid_data" });
    }
    if (rejectWeakPassword(res, password)) return;

    if (await User.findOne({ email })) {
        return res.status(409).json({ message: "User already exists", code: "user_exists" });
    }

    const user = await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        role: ["founder", "investor", "both"].includes(req.body.role) ? req.body.role : "both"
    });

    const response = { token: signToken(user), user: user.toPrivate() };
    const devVerifyUrl = await issueVerification(req, user);
    if (devVerifyUrl) response.devVerifyUrl = devVerifyUrl;
    res.status(201).json(response);
});

// ===== Підтвердження email =====

const VERIFY_TTL = 24 * 60 * 60 * 1000; // 24 години

// Створює одноразовий токен і надсилає лист. Без SMTP у режимі розробки повертає посилання
async function issueVerification(req, user) {
    const token = crypto.randomBytes(32).toString("hex");
    user.verifyTokenHash = hashToken(token);
    user.verifyTokenExpires = new Date(Date.now() + VERIFY_TTL);
    await user.save();

    const url = `${appUrl(req)}/verify-email?token=${token}`;
    const sent = await mail.sendVerification(user, url).catch((err) => {
        console.error("mail error:", err.message);
        return false;
    });
    return !sent && process.env.NODE_ENV !== "production" ? url : null;
}

// POST /api/auth/verify { token } — підтвердити email за посиланням з листа
router.post("/verify", accountLimiter, async (req, res) => {
    const token = String(req.body.token || "");
    if (!/^[0-9a-f]{64}$/.test(token)) return res.status(400).json({ message: "Invalid link", code: "verify_invalid" });

    const user = await User.findOne({ verifyTokenHash: hashToken(token), verifyTokenExpires: { $gt: new Date() } });
    if (!user) return res.status(400).json({ message: "Invalid or expired link", code: "verify_invalid" });

    user.emailVerified = true;
    user.verifyTokenHash = null;
    user.verifyTokenExpires = null;
    await user.save();
    res.json({ user: user.toPrivate() });
});

// POST /api/auth/resend-verification — надіслати лист підтвердження ще раз
router.post("/resend-verification", accountLimiter, requireAuth, async (req, res) => {
    if (req.user.emailVerified !== false) return res.json({ alreadyVerified: true });
    const devVerifyUrl = await issueVerification(req, req.user);
    res.json(devVerifyUrl ? { sent: true, devVerifyUrl } : { sent: true });
});

// POST /api/auth/login
router.post("/login", loginLimiter, async (req, res) => {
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

    res.json({ token: signToken(user), user: user.toPrivate() });
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
    res.json(req.user.toPrivate());
});

// ===== Відновлення та зміна пароля =====

const RESET_TTL = 60 * 60 * 1000; // 1 година
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Адреса сайту для посилання в листі: APP_URL або адреса, з якої прийшов запит
function appUrl(req) {
    if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
    const origin = req.get("origin");
    if (origin && /^https?:\/\//.test(origin)) return origin;
    return `${req.protocol}://${req.get("host")}`;
}

// POST /api/auth/forgot { email } — завжди відповідає однаково, щоб не розкривати, чи існує акаунт
router.post("/forgot", accountLimiter, async (req, res) => {
    const email = (req.body.email || "").trim().toLowerCase();
    const response = { message: "If the account exists, a reset link has been sent" };
    if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Invalid email", code: "invalid_data" });

    const user = await User.findOne({ email });
    if (!user || user.blocked) return res.json(response);

    const token = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = hashToken(token);
    user.resetTokenExpires = new Date(Date.now() + RESET_TTL);
    await user.save();

    const url = `${appUrl(req)}/reset-password?token=${token}`;
    const sent = await mail.sendPasswordReset(user, url).catch((err) => {
        console.error("mail error:", err.message);
        return false;
    });

    // Без SMTP у режимі розробки посилання повертається у відповіді — для демонстрації
    if (!sent && process.env.NODE_ENV !== "production") response.devResetUrl = url;
    res.json(response);
});

// POST /api/auth/reset { token, password } — новий пароль за одноразовим посиланням
router.post("/reset", accountLimiter, async (req, res) => {
    const token = String(req.body.token || "");
    const password = req.body.password || "";
    if (!/^[0-9a-f]{64}$/.test(token)) {
        return res.status(400).json({ message: "Invalid data", code: "invalid_data" });
    }
    if (rejectWeakPassword(res, password)) return;

    const user = await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } });
    if (!user) return res.status(400).json({ message: "Invalid or expired link", code: "reset_invalid" });

    user.password = await bcrypt.hash(password, 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    user.passwordChangedAt = new Date();
    await user.save();

    res.json({ token: signToken(user), user: user.toPrivate() });
});

// POST /api/auth/change-password { currentPassword, newPassword }
router.post("/change-password", requireAuth, async (req, res) => {
    const { currentPassword = "", newPassword = "" } = req.body;
    if (!(await bcrypt.compare(currentPassword, req.user.password))) {
        return res.status(400).json({ message: "Wrong password", code: "wrong_password" });
    }
    if (rejectWeakPassword(res, newPassword)) return;
    req.user.password = await bcrypt.hash(newPassword, 10);
    req.user.passwordChangedAt = new Date();
    await req.user.save();
    // новий токен: старі (на інших пристроях) після зміни пароля більше не діють
    res.json({ token: signToken(req.user) });
});

module.exports = router;

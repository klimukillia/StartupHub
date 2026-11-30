const jwt = require("jsonwebtoken");
const User = require("../models/User");

function signToken(user) {
    return jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function readToken(req) {
    const header = req.headers.authorization || "";
    return header.startsWith("Bearer ") ? header.slice(7) : null;
}

// Вимагає валідний JWT у заголовку Authorization: Bearer <token>
async function requireAuth(req, res, next) {
    const token = readToken(req);
    if (!token) {
        return res.status(401).json({ message: "Authorization required" });
    }

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ message: "Invalid token" });
    }

    const user = await User.findById(payload.id);
    if (!user) {
        return res.status(401).json({ message: "User not found" });
    }
    if (user.blocked) {
        return res.status(403).json({ message: "Account is blocked", code: "blocked" });
    }
    req.user = user;
    next();
}

// Пропускає лише адміністраторів (використовувати після requireAuth)
function requireAdmin(req, res, next) {
    if (!req.user || !req.user.isAdmin) {
        return res.status(403).json({ message: "Admin only", code: "forbidden" });
    }
    next();
}

// Не вимагає токен, але якщо він валідний — підставляє req.user
async function optionalAuth(req, res, next) {
    const token = readToken(req);
    if (token) {
        try {
            const payload = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(payload.id);
            if (user && !user.blocked) req.user = user;
        } catch {
            // невалідний токен ігноруємо для публічних маршрутів
        }
    }
    next();
}

module.exports = { signToken, requireAuth, requireAdmin, optionalAuth };

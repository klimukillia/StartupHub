// Захист API: обмеження частоти запитів (перебір паролів, спам) і захисні HTTP-заголовки
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const helmet = require("helmet");

// У тестах ліміти вимикаються змінною DISABLE_RATE_LIMIT=1
const skip = () => process.env.DISABLE_RATE_LIMIT === "1";

const limitResponse = (req, res) =>
    res.status(429).json({ message: "Too many requests", code: "too_many_requests" });

function limiter({ windowMs, limit, byUser = false }) {
    return rateLimit({
        windowMs,
        limit,
        skip,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        handler: limitResponse,
        // для авторизованих дій рахуємо по користувачу (кілька людей можуть мати один IP)
        keyGenerator: byUser
            ? (req) => (req.user ? `u:${req.user._id}` : ipKeyGenerator(req.ip))
            : (req) => ipKeyGenerator(req.ip)
    });
}

// Вхід: 10 невдалих спроб за 15 хв з однієї IP-адреси (успішні не рахуються)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
    skip,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: limitResponse
});

// Реєстрація, відновлення пароля, повторний лист підтвердження: 10 за годину з IP
const accountLimiter = limiter({ windowMs: 60 * 60 * 1000, limit: 10 });

// Загальний ліміт на API: 300 запитів за хвилину з IP
const apiLimiter = limiter({ windowMs: 60 * 1000, limit: 300 });

// Створення контенту (повідомлення, ідеї, пропозиції, скарги, відгуки): 30 за хвилину на користувача
const writeLimiter = limiter({ windowMs: 60 * 1000, limit: 30, byUser: true });

// Захисні заголовки. CSP дозволяє лише власні ресурси (+ WebSocket для чату, data:/blob: для фото)
const securityHeaders = helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "blob:"],
            connectSrc: ["'self'", "ws:", "wss:"],
            workerSrc: ["'self'"],
            manifestSrc: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"]
        }
    },
    crossOriginResourcePolicy: { policy: "same-site" }
});

module.exports = { loginLimiter, accountLimiter, apiLimiter, writeLimiter, securityHeaders };

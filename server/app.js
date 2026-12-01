const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const ideasRoutes = require("./routes/ideas");
const usersRoutes = require("./routes/users");
const conversationsRoutes = require("./routes/conversations");
const adminRoutes = require("./routes/admin");
const notificationsRoutes = require("./routes/notifications");
const pushRoutes = require("./routes/push");
const imagesRoutes = require("./routes/images");
const offersRoutes = require("./routes/offers");
const reportsRoutes = require("./routes/reports");
const Idea = require("./models/Idea");
const User = require("./models/User");
const swaggerUi = require("swagger-ui-express");
const openapi = require("./docs/openapi");
const requestLogger = require("./middleware/logger");
const { apiLimiter, writeLimiter, securityHeaders } = require("./middleware/security");

// Дозволені адреси фронтенду: CLIENT_URL може містити кілька через кому
// (напр. "http://localhost:5173,https://startuphub.vercel.app"). Не задано — дозволено всім.
const allowedOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const corsOrigin = allowedOrigins.length ? allowedOrigins : true;

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

// Документація API (Swagger UI) — до helmet, бо сторінці потрібні власні стилі/скрипти
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: "StartupHub API" }));
app.get("/api/openapi.json", (req, res) => res.json(openapi));

app.use(securityHeaders);
app.use(cors({ origin: corsOrigin }));
app.use(requestLogger);
app.use("/api", apiLimiter);
// Ліміт на створення контенту (перегляди та «прочитано» не рахуються)
app.use("/api", (req, res, next) =>
    req.method !== "GET" && !/\/(view|read)$/.test(req.path) ? writeLimiter(req, res, next) : next()
);
app.use(express.json({ limit: "100kb" }));

// У production (один сервіс на хостингу) Express віддає ще й зібраний фронтенд.
// Тоді сайт, API і Socket.IO працюють на одній адресі — без CORS і окремого хостингу.
const CLIENT_DIST = path.join(__dirname, "..", "client", "client", "dist");
const serveClient = process.env.NODE_ENV === "production" && fs.existsSync(path.join(CLIENT_DIST, "index.html"));

if (!serveClient) {
    app.get("/", (req, res) => res.send("StartupHub API працює 🚀"));
}

app.use("/api/auth", authRoutes);
app.use("/api/ideas", ideasRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/conversations", conversationsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/images", imagesRoutes);
app.use("/api/offers", offersRoutes);
app.use("/api/reports", reportsRoutes);

// GET /api/stats — загальна статистика для головної сторінки
app.get("/api/stats", async (req, res) => {
    const [ideas, users, interests] = await Promise.all([
        Idea.countDocuments(),
        User.countDocuments(),
        Idea.aggregate([
            { $project: { n: { $size: { $ifNull: ["$interests", []] } } } },
            { $group: { _id: null, total: { $sum: "$n" } } }
        ])
    ]);
    res.json({ ideas, users, interests: interests[0] ? interests[0].total : 0 });
});

if (serveClient) {
    app.use(
        express.static(CLIENT_DIST, {
            index: false,
            setHeaders: (res, file) => {
                // service worker і маніфест завжди перевіряються на оновлення, решта файлів — з хешем у назві
                if (/(sw|push-sw|workbox-[\w-]+)\.js$|manifest\.webmanifest$/.test(file)) {
                    res.setHeader("Cache-Control", "no-cache");
                } else if (file.includes(`${path.sep}assets${path.sep}`)) {
                    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
                }
            }
        })
    );
    // Усі інші адреси (крім API) — сторінки SPA
    app.get(/^(?!\/api\/|\/socket\.io\/).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
}

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

// Єдиний обробник помилок (Express 5 сам передає сюди помилки з async-функцій)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err.name === "ValidationError" || err.name === "CastError") {
        return res.status(400).json({ message: err.message, code: "invalid_data" });
    }
    // помилки розбору тіла запиту (завеликий файл, зламаний JSON) — це помилки клієнта
    if (err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({
            message: err.message,
            code: err.type === "entity.too.large" ? "too_large" : "invalid_data"
        });
    }
    console.error(err);
    res.status(500).json({ message: "Server error" });
});

module.exports = app;
module.exports.corsOrigin = corsOrigin;

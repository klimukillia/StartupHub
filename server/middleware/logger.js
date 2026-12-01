// Простий журнал запитів: метод, адреса, статус, час виконання, користувач.
// Повільні (> 1 с) і помилкові (5xx) запити позначаються окремо. У тестах вимкнено.
const SLOW_MS = 1000;

function requestLogger(req, res, next) {
    if (process.env.NODE_ENV === "test" || process.env.DISABLE_REQUEST_LOG === "1") return next();
    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        // зображення та статичні файли не засмічують журнал
        if (req.originalUrl.startsWith("/api/images/") && res.statusCode < 400) return;
        if (!req.originalUrl.startsWith("/api/")) return;

        const user = req.user ? ` user=${req.user._id}` : "";
        const flag = res.statusCode >= 500 ? " ❌" : ms > SLOW_MS ? " 🐢" : "";
        // токени та паролі в журнал не потрапляють: пишемо лише шлях без query-параметрів
        const path = req.originalUrl.split("?")[0];
        console.log(`${new Date().toISOString()} ${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms${user}${flag}`);
    });
    next();
}

module.exports = requestLogger;

require("dotenv").config();

const http = require("http");
const app = require("./app");
const connectDB = require("./db");
const realtime = require("./services/realtime");

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/startuphub";

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not set. Create server/.env (see .env.example).");
    process.exit(1);
}

connectDB(MONGO_URI)
    .then(() => {
        console.log("MongoDB connected 🚀");
        // Один HTTP-сервер для REST API і Socket.IO (чат у реальному часі, сповіщення)
        const server = http.createServer(app);
        realtime.init(server, app.corsOrigin);
        server.listen(PORT, () => console.log(`Server started on port ${PORT}`));
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error.message);
        process.exit(1);
    });

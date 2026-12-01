// Перед наскрізними тестами очищуємо тестову базу (mongoose беремо з папки server)
import { createRequire } from "module";
import path from "path";

export default async function globalSetup() {
    const require = createRequire(path.resolve("../../server/package.json"));
    const mongoose = require("mongoose");
    const uri = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/startuphub_e2e";
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
}

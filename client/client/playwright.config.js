// Наскрізні (e2e) тести: справжній браузер + справжній backend на окремій тестовій базі.
// Запуск: npm run e2e  (потрібен запущений MongoDB; локально використовується встановлений Google Chrome)
import { defineConfig, devices } from "@playwright/test";

const API_PORT = 5099;
const WEB_PORT = 5199;
const MONGO = process.env.E2E_MONGO_URI || "mongodb://127.0.0.1:27017/startuphub_e2e";

export default defineConfig({
    testDir: "./e2e",
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
    globalSetup: "./e2e/global-setup.js",
    use: {
        baseURL: `http://localhost:${WEB_PORT}`,
        locale: "uk-UA",
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    },
    projects: [
        {
            name: "desktop",
            use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
            testIgnore: /mobile.spec.js/
        },
        {
            name: "mobile",
            use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" },
            testMatch: /mobile\.spec\.js/
        }
    ],
    webServer: [
        {
            command: "node index.js",
            cwd: "../../server",
            port: API_PORT,
            reuseExistingServer: false,
            env: {
                PORT: String(API_PORT),
                MONGO_URI: MONGO,
                JWT_SECRET: "e2e-secret",
                DISABLE_RATE_LIMIT: "1",
                DISABLE_REQUEST_LOG: "1",
                NODE_ENV: "development",
                VAPID_PUBLIC_KEY: "",
                VAPID_PRIVATE_KEY: ""
            }
        },
        {
            command: `npx vite --port ${WEB_PORT} --strictPort`,
            port: WEB_PORT,
            reuseExistingServer: false,
            env: { API_TARGET: `http://127.0.0.1:${API_PORT}` }
        }
    ]
});

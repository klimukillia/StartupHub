import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Запити /api проксуються на backend — тому сайт працює і з телефона в тій самій Wi-Fi мережі
// API_TARGET — адреса backend (наскрізні тести запускають окремий сервер на іншому порту)
const API_TARGET = process.env.API_TARGET || "http://127.0.0.1:5000";
const apiProxy = {
    "/api": { target: API_TARGET, changeOrigin: true },
    // Socket.IO (чат у реальному часі, сповіщення) — WebSocket через той самий проксі
    "/socket.io": { target: API_TARGET, changeOrigin: true, ws: true }
};

// https://vite.dev/config/
export default defineConfig({
    build: {
        rollupOptions: {
            output: {
                // бібліотеки окремими файлами: кешуються браузером між оновленнями сайту
                manualChunks(id) {
                    if (!id.includes("node_modules")) return;
                    if (/[\\/](react|react-dom|react-router|scheduler)[\\/]/.test(id)) return "react";
                    if (/[\\/](i18next|react-i18next)[\\/]/.test(id)) return "i18n";
                    if (/[\\/](socket\.io-client|engine\.io-client|socket\.io-parser)[\\/]/.test(id)) return "socket";
                    return "vendor";
                }
            }
        }
    },
    plugins: [
        react(),
        VitePWA({
            registerType: "autoUpdate",
            includeAssets: ["favicon.ico", "logo.svg", "apple-touch-icon-180x180.png"],
            manifest: {
                name: "StartupHub — платформа стартап-ідей",
                short_name: "StartupHub",
                description: "Публікуйте стартап-ідеї, знаходьте інвесторів і покупців та спілкуйтеся напряму.",
                lang: "uk",
                start_url: "/ideas",
                scope: "/",
                display: "standalone",
                orientation: "portrait",
                background_color: "#0f172a",
                theme_color: "#0f172a",
                categories: ["business", "productivity", "social"],
                icons: [
                    { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
                    { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
                    { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
                    { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
                ],
                shortcuts: [
                    { name: "Ідеї", url: "/ideas", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] },
                    { name: "Повідомлення", url: "/messages", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] },
                    { name: "Додати ідею", url: "/create-idea", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] }
                ]
            },
            workbox: {
                globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
                navigateFallback: "/index.html",
                navigateFallbackDenylist: [/^\/api/, /^\/socket\.io/],
                // обробники push-сповіщень (public/push-sw.js)
                importScripts: ["push-sw.js"],
                runtimeCaching: [
                    {
                        // Публічні дані (ідеї, профілі, статистика) — з мережі, а без інтернету з кешу
                        urlPattern: ({ url, request }) =>
                            request.method === "GET" &&
                            /\/api\/(ideas|users\/[0-9a-f]{24}$|stats)/.test(url.pathname),
                        handler: "NetworkFirst",
                        options: {
                            cacheName: "api-public",
                            networkTimeoutSeconds: 5,
                            expiration: { maxEntries: 100, maxAgeSeconds: 7 * 24 * 60 * 60 },
                            cacheableResponse: { statuses: [200] }
                        }
                    }
                ]
            }
        })
    ],
    server: { host: true, port: 5173, proxy: apiProxy },
    // allowedHosts — для тимчасового HTTPS-посилання Cloudflare Tunnel (npm run tunnel)
    preview: { host: true, port: 4173, proxy: apiProxy, allowedHosts: [".trycloudflare.com"] }
});

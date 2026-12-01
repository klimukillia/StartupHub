import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Окрема конфігурація для тестів інтерфейсу (без PWA-плагіна)
export default defineConfig({
    plugins: [react()],
    test: {
        environment: "jsdom",
        setupFiles: ["./src/test/setup.js"],
        include: ["src/**/*.test.{js,jsx}"],
        css: false
    }
});

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n";
import "./index.css";
import "./features.css";
import "./features2.css";
import { applyTheme } from "./theme";

applyTheme();
import App from "./App.jsx";
import { registerSW } from "virtual:pwa-register";

// Service worker: кешує застосунок для роботи як PWA та оновлюється автоматично
registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <App />
    </StrictMode>
);

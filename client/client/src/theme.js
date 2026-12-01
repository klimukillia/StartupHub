// Світла / темна тема. Вибір зберігається в localStorage; за замовчуванням — як у системі.
const KEY = "theme";
const COLORS = { dark: "#0f172a", light: "#f8fafc" };

function stored() {
    try {
        const v = localStorage.getItem(KEY);
        return v === "light" || v === "dark" ? v : null;
    } catch {
        return null;
    }
}

const system = () => (window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark");

export const currentTheme = () => document.documentElement.dataset.theme || stored() || system();

export function applyTheme(theme = stored() || system()) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[theme]);
    return theme;
}

export function setTheme(theme) {
    try {
        localStorage.setItem(KEY, theme);
    } catch {
        /* приватний режим — тема діє до перезавантаження */
    }
    return applyTheme(theme);
}

// Якщо користувач не обирав тему вручну — стежимо за системною
window.matchMedia?.("(prefers-color-scheme: light)").addEventListener?.("change", () => {
    if (!stored()) applyTheme();
});

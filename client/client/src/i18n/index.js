import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import uk from "./uk.json";
import pl from "./pl.json";
import en from "./en.json";

export const LANGUAGES = [
    { code: "uk", label: "UA" },
    { code: "pl", label: "PL" },
    { code: "en", label: "EN" }
];

function initialLanguage() {
    try {
        const saved = localStorage.getItem("lang");
        if (LANGUAGES.some((l) => l.code === saved)) return saved;
    } catch {
        // localStorage недоступний
    }
    const browser = (navigator.language || "uk").slice(0, 2);
    return LANGUAGES.some((l) => l.code === browser) ? browser : "uk";
}

i18n.use(initReactI18next).init({
    resources: { uk: { translation: uk }, pl: { translation: pl }, en: { translation: en } },
    lng: initialLanguage(),
    fallbackLng: "en",
    interpolation: { escapeValue: false }
});

i18n.on("languageChanged", (lng) => {
    document.documentElement.lang = lng;
    try {
        localStorage.setItem("lang", lng);
    } catch {
        // ignore
    }
});
document.documentElement.lang = i18n.language;

export default i18n;

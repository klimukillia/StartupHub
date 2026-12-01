export const CATEGORIES = ["it", "ecommerce", "fintech", "education", "health", "food", "travel", "other"];
export const STAGES = ["idea", "prototype", "mvp", "revenue"];

export function formatPrice(price, lang) {
    if (price === null || price === undefined) return null;
    return new Intl.NumberFormat(lang, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(price);
}

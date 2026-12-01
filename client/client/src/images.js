import api from "./api";

const MAX_SIDE = 1280;

// Стискаємо фото в браузері (до 1280px, WebP/JPEG), щоб завантаження було швидким і вкладалося в ліміт 2 МБ
async function compress(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const toBlob = (type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    return toBlob("image/jpeg", 0.85); // Safari без WebP-кодування
}

// Повертає URL завантаженого зображення (/api/images/<id>)
export async function uploadImage(file) {
    if (!file || !file.type.startsWith("image/")) throw Object.assign(new Error("not image"), { code: "invalid_image" });
    const blob = await compress(file);
    const res = await api.post("/images", blob, { headers: { "Content-Type": blob.type } });
    return res.data.url;
}

const MAX_PDF = 5 * 1024 * 1024;

// Вкладення для чату: фото (стискається) або PDF до 5 МБ. Повертає { _id, url, type, name, size }
export async function uploadAttachment(file) {
    if (file.type === "application/pdf") {
        if (file.size > MAX_PDF) throw Object.assign(new Error("too large"), { code: "too_large" });
        const res = await api.post("/images", file, {
            headers: { "Content-Type": "application/pdf", "X-File-Name": encodeURIComponent(file.name) }
        });
        return res.data;
    }
    if (!file.type.startsWith("image/")) throw Object.assign(new Error("unsupported"), { code: "invalid_image" });
    const blob = await compress(file);
    const res = await api.post("/images", blob, { headers: { "Content-Type": blob.type } });
    return res.data;
}

export const formatSize = (bytes) =>
    bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// URL зображення з урахуванням окремо розміщеного backend (VITE_API_URL)
export function imageSrc(url) {
    if (!url) return null;
    const base = import.meta.env.VITE_API_URL;
    return base && /^https?:\/\//.test(base) ? new URL(url, base).href : url;
}

// Генерує обкладинки для демо-ідей (seed/covers/*.webp). Потрібен sharp (devDependency).
// Запуск: node seed/make-covers.js — файли комітяться в репозиторій, тому на сервері sharp не потрібен.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const W = 1280;
const H = 720;

// [назва файлу, колір 1, колір 2, символ]
const COVERS = [
    ["lingua", "#7c3aed", "#2563eb", "💬"],
    ["farm", "#16a34a", "#ca8a04", "🥕"],
    ["trip", "#0891b2", "#4f46e5", "✈️"],
    ["pay", "#0f766e", "#1d4ed8", "💸"],
    ["shelf", "#ea580c", "#be123c", "🛒"],
    ["health", "#0284c7", "#059669", "🩺"],
    ["design", "#db2777", "#7c3aed", "🎨"],
    ["eco", "#65a30d", "#0d9488", "♻️"],
    ["study", "#4338ca", "#0f172a", "💻"],
    ["kids", "#f59e0b", "#ef4444", "🔬"]
];

function svg([, c1, c2, emoji]) {
    // декоративні кола + великий символ по центру
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <circle cx="${W * 0.85}" cy="${H * 0.15}" r="260" fill="#fff" opacity="0.08"/>
  <circle cx="${W * 0.1}" cy="${H * 0.95}" r="200" fill="#fff" opacity="0.07"/>
  <circle cx="${W * 0.5}" cy="${H * 0.5}" r="190" fill="#fff" opacity="0.14"/>
  <text x="50%" y="52%" font-size="230" fill="#ffffff" text-anchor="middle" dominant-baseline="middle"
        font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${emoji}</text>
</svg>`;
}

(async () => {
    const dir = path.join(__dirname, "covers");
    fs.mkdirSync(dir, { recursive: true });
    for (const cover of COVERS) {
        const file = path.join(dir, `${cover[0]}.webp`);
        await sharp(Buffer.from(svg(cover))).webp({ quality: 78 }).toFile(file);
        console.log(`+ ${path.basename(file)} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
    }
})();

// Мобільна версія: нижня панель вкладок, бургер-меню, ресурси PWA
import { test, expect } from "@playwright/test";
import { registerViaApi } from "./helpers";

test("на телефоні — нижня панель вкладок і робоче меню", async ({ page }) => {
    await registerViaApi(page, "Mobile");
    await page.goto("/ideas");

    const tabbar = page.locator("nav.tabbar");
    await expect(tabbar).toBeVisible();
    await tabbar.getByRole("link", { name: "Повідомлення" }).click();
    await expect(page).toHaveURL(/\/messages$/);

    // пункти нижньої панелі не дублюються в бургер-меню, а «Вийти» там є
    await page.locator("button.burger").click();
    await expect(page.getByRole("button", { name: "Вийти" })).toBeVisible();
    await expect(page.locator(".nav-links .tab-dup").first()).toBeHidden();
});

test("PWA: іконки та мета-теги застосунку", async ({ page }) => {
    await page.goto("/");
    const meta = await page.evaluate(() => ({
        theme: document.querySelector('meta[name="theme-color"]')?.content,
        apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
        viewport: document.querySelector('meta[name="viewport"]')?.content
    }));
    expect(meta.theme).toBeTruthy();
    expect(meta.viewport).toContain("viewport-fit=cover");

    const icon = await page.request.get(meta.apple);
    expect(icon.status()).toBe(200);
    expect(icon.headers()["content-type"]).toContain("image/png");
});

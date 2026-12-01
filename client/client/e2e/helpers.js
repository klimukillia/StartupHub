import { expect } from "@playwright/test";

export const PASSWORD = "Startup#2026";
export const uniqueEmail = (name) => `${name}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@e2e.test`;

// Реєстрація через форму. Повертає email.
export async function registerViaUi(page, name, role = "both") {
    const email = uniqueEmail(name.toLowerCase());
    await page.goto("/register");
    await page.getByLabel("Ім'я").fill(name);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Я —").selectOption(role);
    await page.getByRole("button", { name: "Створити акаунт" }).click();
    await expect(page).toHaveURL(/\/ideas$/);
    return email;
}

// Швидка реєстрація через API (для другорядних учасників сценарію) + вхід у браузері
export async function registerViaApi(page, name) {
    const email = uniqueEmail(name.toLowerCase());
    const res = await page.request.post("/api/auth/register", { data: { name, email, password: PASSWORD } });
    expect(res.ok()).toBeTruthy();
    const { token, user } = await res.json();
    await page.goto("/");
    await page.evaluate((t) => localStorage.setItem("token", t), token);
    return { email, token, user };
}

export async function createIdeaViaApi(page, token, data) {
    const res = await page.request.post("/api/ideas", { data, headers: { Authorization: `Bearer ${token}` } });
    expect(res.ok()).toBeTruthy();
    return res.json();
}

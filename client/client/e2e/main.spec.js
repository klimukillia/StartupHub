// Основні сценарії платформи в справжньому браузері
import { test, expect } from "@playwright/test";
import { PASSWORD, createIdeaViaApi, registerViaApi, registerViaUi, uniqueEmail } from "./helpers";

test("реєстрація: вимоги до пароля, нагадування підтвердити email", async ({ page }) => {
    await page.goto("/register");
    const password = page.getByLabel("Пароль", { exact: true });
    await password.fill("abc");
    await expect(page.locator(".password-rules li.ok")).toHaveCount(1); // лише маленька літера
    await password.fill(PASSWORD);
    await expect(page.locator(".password-rules li.ok")).toHaveCount(5);

    // слабкий пароль сервер не прийме, навіть якщо обійти форму
    const weak = await page.request.post("/api/auth/register", {
        data: { name: "Weak", email: uniqueEmail("weak"), password: "password" }
    });
    expect(weak.status()).toBe(400);

    await registerViaUi(page, "Olha");
    await expect(page.getByText(/Підтвердіть email/)).toBeVisible();
});

test("автор публікує ідею, інвестор робить пропозицію, автор приймає", async ({ browser }) => {
    // автор
    const authorCtx = await browser.newContext();
    const author = await authorCtx.newPage();
    await registerViaUi(author, "Author");
    await author.goto("/create-idea");
    await author.getByLabel("Назва").fill("E2E Fintech стартап");
    await author.getByLabel("Опис").fill("Ідея, створена наскрізним тестом");
    await author.getByLabel("Категорія").selectOption("fintech");
    await author.getByLabel("Етап розвитку").selectOption("mvp");
    await author.getByRole("button", { name: "Опублікувати" }).click();
    await expect(author.getByRole("heading", { name: "E2E Fintech стартап" })).toBeVisible();
    await expect(author.getByText("🚀 MVP")).toBeVisible();
    const ideaUrl = author.url();

    // інвестор (інший браузерний контекст = інший користувач)
    const investorCtx = await browser.newContext();
    const investor = await investorCtx.newPage();
    await registerViaApi(investor, "Investor");
    await investor.goto(ideaUrl);
    await investor.getByRole("button", { name: /Зробити пропозицію/ }).click();
    await investor.getByLabel("Сума, $").fill("25000");
    await investor.getByLabel("Частка, %").fill("12");
    await investor.getByLabel(/Повідомлення автору/).fill("Готовий інвестувати");
    await investor.getByRole("dialog").getByRole("button", { name: "Надіслати", exact: true }).click();
    await expect(investor.getByText(/Пропозицію надіслано/)).toBeVisible();

    // автор бачить сповіщення і приймає пропозицію
    await author.goto("/offers");
    await expect(author.getByRole("button", { name: "Сповіщення" }).locator(".bell-badge")).toBeVisible();
    const card = author.locator(".offer-card").first();
    await expect(card).toContainText("Готовий інвестувати");
    await expect(card).toContainText("12%");
    author.once("dialog", (d) => d.accept());
    await card.getByRole("button", { name: "Прийняти" }).click();
    await expect(card).toContainText("Прийнято");

    // інвестор бачить відповідь
    await investor.goto("/offers?box=outgoing");
    await expect(investor.locator(".offer-card").first()).toContainText("Прийнято");

    await authorCtx.close();
    await investorCtx.close();
});

test("чат у реальному часі: повідомлення та «друкує…» без оновлення сторінки", async ({ browser }) => {
    const aCtx = await browser.newContext();
    const bCtx = await browser.newContext();
    const a = await aCtx.newPage();
    const b = await bCtx.newPage();

    const alice = await registerViaApi(a, "Alice");
    const bob = await registerViaApi(b, "Bob");

    // Bob відкриває діалог з Alice
    const conv = await b.request.post("/api/conversations", {
        data: { userId: alice.user._id },
        headers: { Authorization: `Bearer ${bob.token}` }
    });
    const { _id } = await conv.json();

    await a.goto(`/messages/${_id}`);
    await b.goto(`/messages/${_id}`);
    await expect(a.getByText("в мережі")).toBeVisible();

    const input = b.getByPlaceholder("Напишіть повідомлення…");
    await input.pressSequentially("Привіт", { delay: 30 });
    await expect(a.locator(".chat-header").getByText("друкує…")).toBeVisible();

    await input.press("Enter");
    await expect(a.locator(".bubble").filter({ hasText: "Привіт" })).toBeVisible();
    // Alice прочитала — у Bob з'являється ✓✓
    await expect(b.locator(".bubble.mine .ticks.read")).toBeVisible();

    await aCtx.close();
    await bCtx.close();
});

test("пошук з підказками і фільтр «лише на продаж»", async ({ page }) => {
    // унікальне слово: повторна спроба тесту не бачить ідей з попередньої
    const tag = "Zebra" + Math.random().toString(36).slice(2, 7);
    const owner = await registerViaApi(page, "Seller");
    await createIdeaViaApi(page, owner.token, { title: `${tag} Market на продаж`, description: "D", price: 900, category: "ecommerce" });
    await createIdeaViaApi(page, owner.token, { title: `${tag} Lab не продається`, description: "D", category: "it" });

    await page.goto("/ideas");
    await page.getByRole("combobox", { name: /Пошук/ }).fill(tag);
    await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(2);
    await page.keyboard.press("Escape"); // закриваємо підказки, щоб вони не перекривали фільтри

    await page.getByRole("button", { name: /Фільтри/ }).click();
    // стан галочки береться з URL і оновлюється після переходу, тому click + очікування, а не check()
    const forSale = page.getByLabel("Лише ідеї на продаж");
    await forSale.click();
    await expect(forSale).toBeChecked();
    await expect(page.getByRole("combobox", { name: /Пошук/ })).toHaveValue(tag); // Escape не стер запит
    await expect(page).toHaveURL(/forSale=1/);
    await expect(page).toHaveURL(new RegExp(`search=${tag}`)); // і пошук, і фільтр збереглися
    await expect(page.locator(".idea-card h3")).toHaveText([`${tag} Market на продаж`]);
});

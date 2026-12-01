// Тести: підтвердження email, деталі ідеї, пошук і підказки, рекомендації, підписки на категорії,
// вкладення в чаті та позначка «прочитано»
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.DISABLE_RATE_LIMIT = "1";

const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");
const connectDB = require("../db");

const TEST_DB = "mongodb://127.0.0.1:27017/startuphub_extra_test";
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF");

let alice, bob;

async function register(name, email) {
    const res = await request(app).post("/api/auth/register").send({ name, email, password: "Secret#123" });
    assert.equal(res.status, 201);
    return { token: res.body.token, user: res.body.user, devVerifyUrl: res.body.devVerifyUrl };
}

before(async () => {
    await connectDB(TEST_DB);
    await mongoose.connection.dropDatabase();
    await mongoose.model("Idea").syncIndexes();
    alice = await register("Alice", "alice-x@test.com");
    bob = await register("Bob", "bob-x@test.com");
});

after(async () => {
    delete process.env.REQUIRE_EMAIL_VERIFICATION;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

describe("Підтвердження email", () => {
    test("новий акаунт не підтверджений і отримує посилання", async () => {
        assert.equal(alice.user.emailVerified, false);
        assert.match(alice.devVerifyUrl, /\/verify-email\?token=[0-9a-f]{64}$/);
    });

    test("з увімкненою вимогою непідтверджений не може публікувати", async () => {
        process.env.REQUIRE_EMAIL_VERIFICATION = "true";
        const res = await request(app).post("/api/ideas").set(auth(bob.token)).send({ title: "T", description: "D" });
        assert.equal(res.status, 403);
        assert.equal(res.body.code, "email_not_verified");
        delete process.env.REQUIRE_EMAIL_VERIFICATION;
    });

    test("підтвердження за посиланням, повторно посилання не діє", async () => {
        const token = new URL(alice.devVerifyUrl).searchParams.get("token");
        const ok = await request(app).post("/api/auth/verify").send({ token });
        assert.equal(ok.status, 200);
        assert.equal(ok.body.user.emailVerified, true);

        const again = await request(app).post("/api/auth/verify").send({ token });
        assert.equal(again.body.code, "verify_invalid");

        const resend = await request(app).post("/api/auth/resend-verification").set(auth(alice.token));
        assert.equal(resend.body.alreadyVerified, true);
    });

    test("повторний лист для непідтвердженого", async () => {
        const res = await request(app).post("/api/auth/resend-verification").set(auth(bob.token));
        assert.equal(res.body.sent, true);
        assert.ok(res.body.devVerifyUrl);
    });
});

describe("Ідеї: деталі, пошук, рекомендації, підписки", () => {
    const ids = {};

    test("підписник категорії отримує сповіщення про нову ідею", async () => {
        const sub = await request(app).put("/api/users/me").set(auth(bob.token)).send({ subscribedCategories: ["fintech", "nope"] });
        assert.deepEqual(sub.body.subscribedCategories, ["fintech"]);

        const res = await request(app)
            .post("/api/ideas")
            .set(auth(alice.token))
            .send({
                title: "PayFlow — платежі для фрилансерів",
                description: "Миттєві виплати в гривні та злотих",
                category: "fintech",
                stage: "mvp",
                fundingGoal: 50000,
                team: "2 розробники, дизайнер",
                website: "https://payflow.example.com"
            });
        assert.equal(res.status, 201);
        assert.equal(res.body.stage, "mvp");
        assert.equal(res.body.fundingGoal, 50000);
        assert.equal(res.body.website, "https://payflow.example.com");
        ids.pay = res.body._id;

        // сповіщення надсилається після відповіді — трохи чекаємо
        await new Promise((r) => setTimeout(r, 200));
        const notes = await request(app).get("/api/notifications").set(auth(bob.token));
        assert.ok(notes.body.items.some((n) => n.type === "new_idea" && n.idea.title.startsWith("PayFlow")));
    });

    test("небезпечне посилання на сайт відкидається", async () => {
        const res = await request(app)
            .put(`/api/ideas/${ids.pay}`)
            .set(auth(alice.token))
            .send({ website: "javascript:alert(1)" });
        assert.equal(res.body.website, "");
    });

    test("пошук за частиною слова, сортування за релевантністю, підказки", async () => {
        const make = (title, description, category = "fintech") =>
            request(app).post("/api/ideas").set(auth(alice.token)).send({ title, description, category });
        await make("Кешбек-гаманець", "Платежі з кешбеком для студентів");
        await make("FoodBox", "Доставка їжі, оплата через PayFlow", "food");

        const res = await request(app).get("/api/ideas").query({ search: "платеж" });
        assert.equal(res.body[0].title, "PayFlow — платежі для фрилансерів"); // збіг у назві — вище
        assert.ok(res.body.some((i) => i.title === "Кешбек-гаманець"));

        const sug = await request(app).get("/api/ideas/suggest").query({ q: "pay" });
        assert.equal(sug.body[0].title, "PayFlow — платежі для фрилансерів");
        const short = await request(app).get("/api/ideas/suggest").query({ q: "p" });
        assert.deepEqual(short.body, []);
    });

    test("схожі ідеї та рекомендації", async () => {
        const similar = await request(app).get(`/api/ideas/${ids.pay}/similar`);
        assert.ok(similar.body.length >= 1);
        assert.ok(similar.body.every((i) => i.category === "fintech" && i._id !== ids.pay));

        const rec = await request(app).get("/api/ideas/recommended").set(auth(bob.token));
        assert.ok(rec.body.categories.includes("fintech"));
        assert.ok(rec.body.items.length >= 1);
    });
});

describe("Чат: вкладення та «прочитано»", () => {
    let conversationId;

    test("PDF-вкладення: завантаження, повідомлення без тексту, віддача в ізоляції", async () => {
        const conv = await request(app).post("/api/conversations").set(auth(bob.token)).send({ userId: alice.user._id });
        conversationId = conv.body._id;

        const up = await request(app)
            .post("/api/images")
            .set(auth(bob.token))
            .set("Content-Type", "application/pdf")
            .set("X-File-Name", encodeURIComponent("../Бізнес-план.pdf"))
            .send(PDF);
        assert.equal(up.status, 201);
        assert.equal(up.body.type, "file");
        assert.equal(up.body.name, "Бізнес-план.pdf");

        const msg = await request(app)
            .post(`/api/conversations/${conversationId}/messages`)
            .set(auth(bob.token))
            .send({ attachment: up.body._id });
        assert.equal(msg.status, 201);
        assert.equal(msg.body.attachment.kind, "file");
        assert.equal(msg.body.readByOther, false);

        const file = await request(app).get(up.body.url);
        assert.equal(file.headers["content-type"], "application/pdf");
        assert.equal(file.headers["content-security-policy"], "sandbox");

        const list = await request(app).get("/api/conversations").set(auth(alice.token));
        assert.match(list.body[0].lastMessage, /📎/);
    });

    test("чужий файл вкласти не можна", async () => {
        const up = await request(app)
            .post("/api/images")
            .set(auth(alice.token))
            .set("Content-Type", "application/pdf")
            .send(PDF);
        const res = await request(app)
            .post(`/api/conversations/${conversationId}/messages`)
            .set(auth(bob.token))
            .send({ attachment: up.body._id });
        assert.equal(res.status, 400);
    });

    test("після прочитання співрозмовником повідомлення позначене ✓✓", async () => {
        await request(app).get(`/api/conversations/${conversationId}`).set(auth(alice.token));
        const chat = await request(app).get(`/api/conversations/${conversationId}`).set(auth(bob.token));
        assert.equal(chat.body.messages[0].readByOther, true);
    });
});

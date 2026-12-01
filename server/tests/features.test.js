// Тести додаткових функцій: обране, перегляди, фільтри, зображення, пропозиції,
// відгуки, скарги, відновлення пароля
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.DISABLE_RATE_LIMIT = "1";

const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");
const connectDB = require("../db");
const User = require("../models/User");

const TEST_DB = process.env.MONGO_TEST_URI_FEATURES || "mongodb://127.0.0.1:27017/startuphub_features_test";
const auth = (token) => ({ Authorization: `Bearer ${token}` });

// Мінімальний валідний PNG 1×1
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
);

async function register(name, email) {
    const res = await request(app).post("/api/auth/register").send({ name, email, password: "Secret#123" });
    assert.equal(res.status, 201);
    return { token: res.body.token, user: res.body.user };
}

let founder, investor, other, admin;
const ideas = {};

before(async () => {
    await connectDB(TEST_DB);
    await mongoose.connection.dropDatabase();
    founder = await register("Founder", "founder-f@test.com");
    investor = await register("Investor", "investor-f@test.com");
    other = await register("Other", "other-f@test.com");
    admin = await register("Admin", "admin-f@test.com");
    await User.updateOne({ _id: admin.user._id }, { isAdmin: true });

    const make = async (key, body) => {
        const res = await request(app).post("/api/ideas").set(auth(founder.token)).send(body);
        assert.equal(res.status, 201);
        ideas[key] = res.body;
    };
    await make("cheap", { title: "Cheap", description: "D", category: "food", price: 100 });
    await make("pricey", { title: "Pricey", description: "D", category: "it", price: 5000 });
    await make("free", { title: "Not for sale", description: "D", category: "it" });
});

after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

describe("Фільтри та пагінація", () => {
    test("пагінація повертає items / total / pages", async () => {
        const res = await request(app).get("/api/ideas").query({ page: 1, limit: 2 });
        assert.equal(res.status, 200);
        assert.equal(res.body.items.length, 2);
        assert.equal(res.body.total, 3);
        assert.equal(res.body.pages, 2);
        const page2 = await request(app).get("/api/ideas").query({ page: 2, limit: 2 });
        assert.equal(page2.body.items.length, 1);
    });

    test("фільтр за ціною і «лише на продаж»", async () => {
        const forSale = await request(app).get("/api/ideas").query({ forSale: 1 });
        assert.deepEqual(forSale.body.map((i) => i.title).sort(), ["Cheap", "Pricey"]);

        const range = await request(app).get("/api/ideas").query({ minPrice: 50, maxPrice: 1000 });
        assert.deepEqual(range.body.map((i) => i.title), ["Cheap"]);
    });

    test("сортування за ціною", async () => {
        const asc = await request(app).get("/api/ideas").query({ sort: "price_asc" });
        assert.deepEqual(asc.body.map((i) => i.title), ["Cheap", "Pricey", "Not for sale"]);
        const desc = await request(app).get("/api/ideas").query({ sort: "price_desc" });
        assert.equal(desc.body[0].title, "Pricey");
    });
});

describe("Обране та перегляди", () => {
    test("додати і прибрати з обраного", async () => {
        const on = await request(app).post(`/api/ideas/${ideas.cheap._id}/favorite`).set(auth(investor.token));
        assert.deepEqual(on.body, { isFavorite: true, favoritesCount: 1 });

        const list = await request(app).get("/api/ideas").query({ favorites: 1 }).set(auth(investor.token));
        assert.deepEqual(list.body.map((i) => i.title), ["Cheap"]);
        assert.equal(list.body[0].isFavorite, true);

        const off = await request(app).post(`/api/ideas/${ideas.cheap._id}/favorite`).set(auth(investor.token));
        assert.deepEqual(off.body, { isFavorite: false, favoritesCount: 0 });
    });

    test("обране без входу недоступне", async () => {
        const res = await request(app).get("/api/ideas").query({ favorites: 1 });
        assert.equal(res.status, 401);
    });

    test("перегляди рахуються, крім переглядів автора, і видні в статистиці", async () => {
        await request(app).post(`/api/ideas/${ideas.pricey._id}/view`);
        await request(app).post(`/api/ideas/${ideas.pricey._id}/view`).set(auth(investor.token));
        const ownView = await request(app).post(`/api/ideas/${ideas.pricey._id}/view`).set(auth(founder.token));
        assert.equal(ownView.body.counted, false);

        const stats = await request(app).get("/api/users/me/stats").set(auth(founder.token));
        assert.equal(stats.status, 200);
        assert.equal(stats.body.totals.views, 2);
        assert.equal(stats.body.totals.ideas, 3);
        assert.equal(stats.body.daily.length, 14);
        assert.equal(stats.body.daily.at(-1).views, 2);
    });
});

describe("Зображення", () => {
    let imageId;

    test("завантаження PNG і віддача з кешуванням", async () => {
        const up = await request(app)
            .post("/api/images")
            .set(auth(founder.token))
            .set("Content-Type", "image/png")
            .send(PNG);
        assert.equal(up.status, 201);
        imageId = up.body._id;

        const get = await request(app).get(up.body.url);
        assert.equal(get.status, 200);
        assert.equal(get.headers["content-type"], "image/png");
        assert.match(get.headers["cache-control"], /immutable/);
    });

    test("файл, що не є зображенням, відхиляється", async () => {
        const res = await request(app)
            .post("/api/images")
            .set(auth(founder.token))
            .set("Content-Type", "image/png")
            .send(Buffer.from("<script>alert(1)</script>"));
        assert.equal(res.status, 400);
    });

    test("обкладинка ідеї і аватар — лише з власних зображень", async () => {
        const upd = await request(app)
            .put(`/api/ideas/${ideas.cheap._id}`)
            .set(auth(founder.token))
            .send({ image: imageId });
        assert.equal(upd.body.image, `/api/images/${imageId}`);

        const foreign = await request(app).put("/api/users/me").set(auth(investor.token)).send({ avatar: imageId });
        assert.equal(foreign.status, 400);

        const own = await request(app).put("/api/users/me").set(auth(founder.token)).send({ avatar: imageId });
        assert.equal(own.body.avatar, `/api/images/${imageId}`);
    });
});

describe("Пропозиції угод", () => {
    let offerId;

    test("інвестиція потребує частки; на власну ідею — не можна", async () => {
        const noShare = await request(app)
            .post("/api/offers")
            .set(auth(investor.token))
            .send({ ideaId: ideas.pricey._id, type: "invest", amount: 10000 });
        assert.equal(noShare.status, 400);

        const own = await request(app)
            .post("/api/offers")
            .set(auth(founder.token))
            .send({ ideaId: ideas.pricey._id, type: "buy", amount: 5000 });
        assert.equal(own.body.code, "own_idea");
    });

    test("пропозиція купівлі: створення, дубль, сповіщення автору", async () => {
        const res = await request(app)
            .post("/api/offers")
            .set(auth(investor.token))
            .send({ ideaId: ideas.pricey._id, type: "buy", amount: 4500, message: "Готовий купити" });
        assert.equal(res.status, 201);
        assert.equal(res.body.status, "pending");
        offerId = res.body._id;

        const dup = await request(app)
            .post("/api/offers")
            .set(auth(investor.token))
            .send({ ideaId: ideas.pricey._id, type: "buy", amount: 4600 });
        assert.equal(dup.status, 409);

        const incoming = await request(app).get("/api/offers").set(auth(founder.token));
        assert.equal(incoming.body.pendingIncoming, 1);
        assert.equal(incoming.body.items[0].incoming, true);

        const notes = await request(app).get("/api/notifications").set(auth(founder.token));
        assert.ok(notes.body.items.some((n) => n.type === "offer_new"));
    });

    test("прийняти може лише автор ідеї; прийнята купівля позначає ідею проданою", async () => {
        const otherOffer = await request(app)
            .post("/api/offers")
            .set(auth(other.token))
            .send({ ideaId: ideas.pricey._id, type: "buy", amount: 4000 });

        const forbidden = await request(app).post(`/api/offers/${offerId}/accept`).set(auth(investor.token));
        assert.equal(forbidden.status, 403);

        const accepted = await request(app).post(`/api/offers/${offerId}/accept`).set(auth(founder.token));
        assert.equal(accepted.body.status, "accepted");

        const idea = await request(app).get(`/api/ideas/${ideas.pricey._id}`);
        assert.equal(idea.body.sold, true);

        // інші пропозиції купівлі автоматично відхилено
        const outgoing = await request(app).get("/api/offers").query({ box: "outgoing" }).set(auth(other.token));
        assert.equal(outgoing.body.items.find((o) => o._id === otherOffer.body._id).status, "rejected");

        // нові пропозиції купівлі на продану ідею неможливі
        const late = await request(app)
            .post("/api/offers")
            .set(auth(other.token))
            .send({ ideaId: ideas.pricey._id, type: "buy", amount: 9000 });
        assert.equal(late.body.code, "idea_sold");

        const notes = await request(app).get("/api/notifications").set(auth(investor.token));
        assert.ok(notes.body.items.some((n) => n.type === "offer_accepted"));
    });

    test("відправник може відкликати свою пропозицію", async () => {
        const res = await request(app)
            .post("/api/offers")
            .set(auth(investor.token))
            .send({ ideaId: ideas.cheap._id, type: "invest", amount: 2000, share: 10 });
        const withdrawn = await request(app).post(`/api/offers/${res.body._id}/withdraw`).set(auth(investor.token));
        assert.equal(withdrawn.body.status, "withdrawn");
        const again = await request(app).post(`/api/offers/${res.body._id}/accept`).set(auth(founder.token));
        assert.equal(again.body.code, "offer_closed");
    });
});

describe("Відгуки та рейтинг", () => {
    test("без спільної взаємодії відгук залишити не можна", async () => {
        const res = await request(app)
            .post(`/api/users/${investor.user._id}/reviews`)
            .set(auth(admin.token))
            .send({ rating: 5 });
        assert.equal(res.status, 403);
    });

    test("після угоди — можна; рейтинг рахується, відгук можна оновити", async () => {
        const first = await request(app)
            .post(`/api/users/${founder.user._id}/reviews`)
            .set(auth(investor.token))
            .send({ rating: 4, text: "Надійний партнер" });
        assert.equal(first.status, 201);
        assert.deepEqual(first.body.rating, { avg: 4, count: 1 });

        const updated = await request(app)
            .post(`/api/users/${founder.user._id}/reviews`)
            .set(auth(investor.token))
            .send({ rating: 5 });
        assert.equal(updated.status, 200);
        assert.deepEqual(updated.body.rating, { avg: 5, count: 1 });

        const list = await request(app).get(`/api/users/${founder.user._id}/reviews`).set(auth(investor.token));
        assert.equal(list.body.canReview, true);
        assert.equal(list.body.myReview.rating, 5);
        assert.equal(list.body.items[0].author.name, "Investor");
    });

    test("некоректна оцінка відхиляється", async () => {
        const res = await request(app)
            .post(`/api/users/${founder.user._id}/reviews`)
            .set(auth(investor.token))
            .send({ rating: 6 });
        assert.equal(res.status, 400);
    });
});

describe("Скарги", () => {
    test("скарга на ідею потрапляє в адмін-панель і закривається адміном", async () => {
        const res = await request(app)
            .post("/api/reports")
            .set(auth(other.token))
            .send({ targetType: "idea", targetId: ideas.cheap._id, reason: "spam", text: "Реклама" });
        assert.equal(res.status, 201);

        const dup = await request(app)
            .post("/api/reports")
            .set(auth(other.token))
            .send({ targetType: "idea", targetId: ideas.cheap._id, reason: "spam" });
        assert.equal(dup.body.duplicate, true);

        const forbidden = await request(app).get("/api/admin/reports").set(auth(other.token));
        assert.equal(forbidden.status, 403);

        const list = await request(app).get("/api/admin/reports").set(auth(admin.token));
        assert.equal(list.body.length, 1);
        assert.equal(list.body[0].idea.title, "Cheap");

        const stats = await request(app).get("/api/admin/stats").set(auth(admin.token));
        assert.equal(stats.body.openReports, 1);

        const closed = await request(app)
            .patch(`/api/admin/reports/${res.body._id}`)
            .set(auth(admin.token))
            .send({ status: "dismissed" });
        assert.equal(closed.body.status, "dismissed");
    });

    test("на себе поскаржитися не можна, невідома причина відхиляється", async () => {
        const self = await request(app)
            .post("/api/reports")
            .set(auth(other.token))
            .send({ targetType: "user", targetId: other.user._id, reason: "spam" });
        assert.equal(self.body.code, "self_action");

        const bad = await request(app)
            .post("/api/reports")
            .set(auth(other.token))
            .send({ targetType: "user", targetId: founder.user._id, reason: "boring" });
        assert.equal(bad.status, 400);
    });
});

describe("Паролі", () => {
    test("відновлення пароля: одноразове посилання, старий токен перестає діяти", async () => {
        const unknown = await request(app).post("/api/auth/forgot").send({ email: "nobody@test.com" });
        assert.equal(unknown.status, 200);
        assert.equal(unknown.body.devResetUrl, undefined);

        const res = await request(app).post("/api/auth/forgot").send({ email: "other-f@test.com" });
        const token = new URL(res.body.devResetUrl).searchParams.get("token");
        assert.match(token, /^[0-9a-f]{64}$/);

        // невеликa пауза, щоб час зміни пароля був пізніше за видачу старого токена
        await new Promise((r) => setTimeout(r, 1100));
        const reset = await request(app).post("/api/auth/reset").send({ token, password: "NewPass#123" });
        assert.equal(reset.status, 200);

        const reused = await request(app).post("/api/auth/reset").send({ token, password: "Another#123" });
        assert.equal(reused.body.code, "reset_invalid");

        const oldToken = await request(app).get("/api/auth/me").set(auth(other.token));
        assert.equal(oldToken.status, 401);

        const login = await request(app).post("/api/auth/login").send({ email: "other-f@test.com", password: "NewPass#123" });
        assert.equal(login.status, 200);
        other.token = login.body.token;
    });

    test("зміна пароля потребує поточного пароля", async () => {
        const wrong = await request(app)
            .post("/api/auth/change-password")
            .set(auth(investor.token))
            .send({ currentPassword: "nope", newPassword: "Changed#123" });
        assert.equal(wrong.body.code, "wrong_password");

        const ok = await request(app)
            .post("/api/auth/change-password")
            .set(auth(investor.token))
            .send({ currentPassword: "Secret#123", newPassword: "Changed#123" });
        assert.equal(ok.status, 200);
        assert.ok(ok.body.token);
    });
});

describe("Надійність пароля при відновленні та зміні", () => {
    test("слабкий новий пароль відхиляється", async () => {
        const forgot = await request(app).post("/api/auth/forgot").send({ email: "founder-f@test.com" });
        const token = new URL(forgot.body.devResetUrl).searchParams.get("token");
        const weakReset = await request(app).post("/api/auth/reset").send({ token, password: "password" });
        assert.equal(weakReset.body.code, "weak_password");

        const weakChange = await request(app)
            .post("/api/auth/change-password")
            .set(auth(founder.token))
            .send({ currentPassword: "Secret#123", newPassword: "short1A" });
        assert.equal(weakChange.body.code, "weak_password");
    });
});

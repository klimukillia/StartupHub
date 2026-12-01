// Інтеграційні тести API. Запуск: npm test
// Використовують окрему базу startuphub_test, яка очищується до і після тестів.
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.DISABLE_RATE_LIMIT = "1";

const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");
const connectDB = require("../db");

const TEST_DB = process.env.MONGO_TEST_URI || "mongodb://127.0.0.1:27017/startuphub_test";

before(async () => {
    await connectDB(TEST_DB);
    await mongoose.connection.dropDatabase();
});

after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

async function register(name, email) {
    const res = await request(app)
        .post("/api/auth/register")
        .send({ name, email, password: "Secret#123" });
    assert.equal(res.status, 201);
    return { token: res.body.token, user: res.body.user };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe("Автентифікація", () => {
    test("реєстрація повертає JWT і не повертає пароль", async () => {
        const { token, user } = await register("Anna", "anna@test.com");
        assert.ok(token);
        assert.equal(user.email, "anna@test.com");
        assert.equal(user.password, undefined);
    });

    test("повторна реєстрація з тим самим email → 409", async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send({ name: "X", email: "ANNA@test.com", password: "Secret#123" });
        assert.equal(res.status, 409);
    });

    test("валідація: короткий пароль → 400", async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send({ name: "X", email: "x@test.com", password: "123" });
        assert.equal(res.status, 400);
        assert.equal(res.body.code, "weak_password");
    });

    test("пароль має містити велику й малу літеру, цифру, спецсимвол і ≥ 8 символів", async () => {
        const cases = [
            ["Ab#12345", []],
            ["Пароль#2026", []],
            ["Ab#1234", ["length"]],
            ["ab#12345", ["upper"]],
            ["AB#12345", ["lower"]],
            ["Abc#defg", ["digit"]],
            ["Abc12345", ["symbol"]],
            ["abcdefgh", ["upper", "digit", "symbol"]]
        ];
        for (const [password, failed] of cases) {
            const res = await request(app)
                .post("/api/auth/register")
                .send({ name: "P", email: `p${Math.random().toString(36).slice(2)}@test.com`, password });
            if (failed.length === 0) {
                assert.equal(res.status, 201, password);
            } else {
                assert.equal(res.status, 400, password);
                assert.deepEqual(res.body.failed, failed, password);
            }
        }
    });

    test("вхід з правильним і неправильним паролем", async () => {
        const ok = await request(app).post("/api/auth/login").send({ email: "anna@test.com", password: "Secret#123" });
        assert.equal(ok.status, 200);
        assert.ok(ok.body.token);

        const bad = await request(app).post("/api/auth/login").send({ email: "anna@test.com", password: "wrong" });
        assert.equal(bad.status, 401);
    });

    test("пароль зберігається як bcrypt-хеш", async () => {
        const User = require("../models/User");
        const user = await User.findOne({ email: "anna@test.com" });
        assert.match(user.password, /^\$2[aby]\$/);
    });

    test("/me без токена → 401, з токеном → профіль", async () => {
        assert.equal((await request(app).get("/api/auth/me")).status, 401);
        const login = await request(app).post("/api/auth/login").send({ email: "anna@test.com", password: "Secret#123" });
        const me = await request(app).get("/api/auth/me").set(auth(login.body.token));
        assert.equal(me.status, 200);
        assert.equal(me.body.name, "Anna");
    });
});

describe("Ідеї, інтерес і права доступу", () => {
    let founder, investor, ideaId;

    before(async () => {
        founder = await register("Founder", "founder@test.com");
        investor = await register("Investor", "investor@test.com");
    });

    test("створення ідеї без токена → 401", async () => {
        const res = await request(app).post("/api/ideas").send({ title: "T", description: "D" });
        assert.equal(res.status, 401);
    });

    test("створення ідеї", async () => {
        const res = await request(app)
            .post("/api/ideas")
            .set(auth(founder.token))
            .send({ title: "Smart Farm", description: "IoT for farms", category: "it", price: 1000 });
        assert.equal(res.status, 201);
        assert.equal(res.body.owner.name, "Founder");
        assert.equal(res.body.category, "it");
        ideaId = res.body._id;
    });

    test("список і пошук ідей", async () => {
        const all = await request(app).get("/api/ideas");
        assert.equal(all.status, 200);
        assert.equal(all.body.length, 1);

        const found = await request(app).get("/api/ideas").query({ search: "farm" });
        assert.equal(found.body.length, 1);

        const none = await request(app).get("/api/ideas").query({ search: "nothing-here" });
        assert.equal(none.body.length, 0);
    });

    test("некоректний id → 404", async () => {
        assert.equal((await request(app).get("/api/ideas/abc")).status, 404);
        assert.equal((await request(app).get(`/api/ideas/${new mongoose.Types.ObjectId()}`)).status, 404);
    });

    test("чужий користувач не може редагувати чи видаляти ідею", async () => {
        const put = await request(app).put(`/api/ideas/${ideaId}`).set(auth(investor.token)).send({ title: "Hacked" });
        assert.equal(put.status, 403);
        const del = await request(app).delete(`/api/ideas/${ideaId}`).set(auth(investor.token));
        assert.equal(del.status, 403);
    });

    test("власник може редагувати ідею", async () => {
        const res = await request(app)
            .put(`/api/ideas/${ideaId}`)
            .set(auth(founder.token))
            .send({ title: "Smart Farm 2.0" });
        assert.equal(res.status, 200);
        assert.equal(res.body.title, "Smart Farm 2.0");
    });

    test("інтерес: додати, порахувати, прибрати", async () => {
        let res = await request(app)
            .post(`/api/ideas/${ideaId}/interest`)
            .set(auth(investor.token))
            .send({ type: "invest" });
        assert.equal(res.status, 200);
        assert.deepEqual(res.body.interestCounts, { invest: 1, buy: 0 });
        assert.deepEqual(res.body.myInterests, ["invest"]);
        assert.equal(res.body.interestedUsers[0].name, "Investor");

        res = await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(investor.token)).send({ type: "buy" });
        assert.deepEqual(res.body.interestCounts, { invest: 1, buy: 1 });

        res = await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(investor.token)).send({ type: "invest" });
        assert.deepEqual(res.body.interestCounts, { invest: 0, buy: 1 });
    });

    test("автор не може виявити інтерес до власної ідеї", async () => {
        const res = await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(founder.token)).send({ type: "buy" });
        assert.equal(res.status, 400);
    });

    test("профіль користувача містить його ідеї", async () => {
        const res = await request(app).get(`/api/users/${founder.user._id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.ideas.length, 1);
        assert.equal(res.body.user.name, "Founder");
        // email у публічному профілі не розкривається
        assert.equal(res.body.user.email, undefined);
    });

    test("редагування профілю", async () => {
        const res = await request(app)
            .put("/api/users/me")
            .set(auth(founder.token))
            .send({ bio: "Agro startups", language: "pl" });
        assert.equal(res.status, 200);
        assert.equal(res.body.bio, "Agro startups");
        assert.equal(res.body.language, "pl");
    });

    test("ідеї, якими цікавиться інвестор", async () => {
        const res = await request(app).get("/api/users/me/interests").set(auth(investor.token));
        assert.equal(res.body.length, 1);
        assert.deepEqual(res.body[0].types, ["buy"]);
    });

    describe("Чат", () => {
        let conversationId;
        let outsider;

        before(async () => {
            outsider = await register("Outsider", "outsider@test.com");
        });

        test("створення діалогу повертає той самий діалог повторно", async () => {
            const first = await request(app)
                .post("/api/conversations")
                .set(auth(investor.token))
                .send({ userId: founder.user._id, ideaId });
            assert.equal(first.status, 201);
            conversationId = first.body._id;

            const second = await request(app)
                .post("/api/conversations")
                .set(auth(investor.token))
                .send({ userId: founder.user._id, ideaId });
            assert.equal(second.body._id, conversationId);
        });

        test("не можна писати самому собі", async () => {
            const res = await request(app)
                .post("/api/conversations")
                .set(auth(investor.token))
                .send({ userId: investor.user._id });
            assert.equal(res.status, 400);
        });

        test("надсилання повідомлення і лічильник непрочитаних", async () => {
            const sent = await request(app)
                .post(`/api/conversations/${conversationId}/messages`)
                .set(auth(investor.token))
                .send({ text: "Hello! I want to invest." });
            assert.equal(sent.status, 201);

            const unread = await request(app).get("/api/conversations/unread").set(auth(founder.token));
            assert.equal(unread.body.count, 1);

            const list = await request(app).get("/api/conversations").set(auth(founder.token));
            assert.equal(list.body[0].other.name, "Investor");
            assert.equal(list.body[0].lastMessage, "Hello! I want to invest.");

            const opened = await request(app).get(`/api/conversations/${conversationId}`).set(auth(founder.token));
            assert.equal(opened.body.messages.length, 1);

            const after = await request(app).get("/api/conversations/unread").set(auth(founder.token));
            assert.equal(after.body.count, 0);
        });

        test("сторонній користувач не має доступу до діалогу", async () => {
            const res = await request(app).get(`/api/conversations/${conversationId}`).set(auth(outsider.token));
            assert.equal(res.status, 403);
            const post = await request(app)
                .post(`/api/conversations/${conversationId}/messages`)
                .set(auth(outsider.token))
                .send({ text: "spam" });
            assert.equal(post.status, 403);
        });
    });

    test("власник може видалити ідею", async () => {
        const res = await request(app).delete(`/api/ideas/${ideaId}`).set(auth(founder.token));
        assert.equal(res.status, 200);
        assert.equal((await request(app).get(`/api/ideas/${ideaId}`)).status, 404);
    });
});

describe("Адміністрування", () => {
    let admin, user, ideaId;

    before(async () => {
        const User = require("../models/User");
        admin = await register("Admin", "admin@test.com");
        await User.updateOne({ email: "admin@test.com" }, { isAdmin: true });
        user = await register("Regular", "regular@test.com");
        const idea = await request(app)
            .post("/api/ideas")
            .set(auth(user.token))
            .send({ title: "Spam idea", description: "Spam" });
        ideaId = idea.body._id;
    });

    test("реєстрація не дозволяє стати адміном", async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send({ name: "Hacker", email: "hacker@test.com", password: "Secret#123", isAdmin: true });
        assert.equal(res.body.user.isAdmin, false);
    });

    test("звичайний користувач не має доступу до адмін-API", async () => {
        assert.equal((await request(app).get("/api/admin/stats").set(auth(user.token))).status, 403);
        assert.equal((await request(app).get("/api/admin/users").set(auth(user.token))).status, 403);
        assert.equal((await request(app).get("/api/admin/stats")).status, 401);
    });

    test("адмін бачить статистику, користувачів та ідеї", async () => {
        const stats = await request(app).get("/api/admin/stats").set(auth(admin.token));
        assert.equal(stats.status, 200);
        assert.ok(stats.body.users >= 2);
        assert.equal(stats.body.admins, 1);

        const users = await request(app).get("/api/admin/users").set(auth(admin.token)).query({ search: "regular" });
        assert.equal(users.body.length, 1);
        assert.equal(users.body[0].ideasCount, 1);

        const ideas = await request(app).get("/api/admin/ideas").set(auth(admin.token));
        assert.ok(ideas.body.some((i) => i._id === ideaId));
    });

    test("адмін може редагувати чужу ідею через звичайний API", async () => {
        const res = await request(app).put(`/api/ideas/${ideaId}`).set(auth(admin.token)).send({ title: "Moderated" });
        assert.equal(res.status, 200);
        assert.equal(res.body.title, "Moderated");
    });

    test("блокування: користувач не може увійти і токен перестає діяти", async () => {
        const res = await request(app)
            .patch(`/api/admin/users/${user.user._id}`)
            .set(auth(admin.token))
            .send({ blocked: true });
        assert.equal(res.status, 200);
        assert.equal(res.body.blocked, true);

        const login = await request(app).post("/api/auth/login").send({ email: "regular@test.com", password: "Secret#123" });
        assert.equal(login.status, 403);
        assert.equal(login.body.code, "blocked");

        assert.equal((await request(app).get("/api/auth/me").set(auth(user.token))).status, 403);

        await request(app).patch(`/api/admin/users/${user.user._id}`).set(auth(admin.token)).send({ blocked: false });
        assert.equal((await request(app).get("/api/auth/me").set(auth(user.token))).status, 200);
    });

    test("адмін не може заблокувати чи видалити сам себе", async () => {
        const patch = await request(app)
            .patch(`/api/admin/users/${admin.user._id}`)
            .set(auth(admin.token))
            .send({ blocked: true });
        assert.equal(patch.status, 400);
        const del = await request(app).delete(`/api/admin/users/${admin.user._id}`).set(auth(admin.token));
        assert.equal(del.status, 400);
    });

    test("видалення користувача видаляє і його ідеї", async () => {
        const res = await request(app).delete(`/api/admin/users/${user.user._id}`).set(auth(admin.token));
        assert.equal(res.status, 200);
        assert.equal((await request(app).get(`/api/ideas/${ideaId}`)).status, 404);
        assert.equal((await request(app).get(`/api/users/${user.user._id}`)).status, 404);
    });
});

test("статистика", async () => {
    const res = await request(app).get("/api/stats");
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.users, "number");
});

describe("Сповіщення та push", () => {
    let owner, fan, ideaId;

    before(async () => {
        owner = await register("Owner", "owner-n@test.com");
        fan = await register("Fan", "fan-n@test.com");
        const res = await request(app)
            .post("/api/ideas")
            .set(auth(owner.token))
            .send({ title: "Notify idea", description: "Desc", category: "it" });
        ideaId = res.body._id;
    });

    test("інтерес створює сповіщення автору, скасування — прибирає його", async () => {
        await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(fan.token)).send({ type: "invest" });

        let list = await request(app).get("/api/notifications").set(auth(owner.token));
        assert.equal(list.status, 200);
        assert.equal(list.body.unread, 1);
        assert.equal(list.body.items[0].type, "interest_invest");
        assert.equal(list.body.items[0].actor.name, "Fan");
        assert.equal(list.body.items[0].idea.title, "Notify idea");

        await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(fan.token)).send({ type: "invest" });
        list = await request(app).get("/api/notifications").set(auth(owner.token));
        assert.equal(list.body.unread, 0);
        assert.equal(list.body.items.length, 0);
    });

    test("повідомлення з одного діалогу збираються в одне сповіщення і читаються при відкритті чату", async () => {
        const conv = await request(app)
            .post("/api/conversations")
            .set(auth(fan.token))
            .send({ userId: owner.user._id, ideaId });
        const id = conv.body._id;

        for (const text of ["Привіт", "Ще питання"]) {
            await request(app).post(`/api/conversations/${id}/messages`).set(auth(fan.token)).send({ text });
        }

        let list = await request(app).get("/api/notifications").set(auth(owner.token));
        const msg = list.body.items.find((n) => n.type === "message");
        assert.equal(msg.count, 2);
        assert.equal(msg.text, "Ще питання");
        assert.equal(list.body.unread, 1);

        // відправник сповіщення не отримує
        const own = await request(app).get("/api/notifications").set(auth(fan.token));
        assert.equal(own.body.items.length, 0);

        await request(app).get(`/api/conversations/${id}`).set(auth(owner.token));
        list = await request(app).get("/api/notifications").set(auth(owner.token));
        assert.equal(list.body.unread, 0);
    });

    test("позначити всі прочитаними та чуже сповіщення недоступне", async () => {
        await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(fan.token)).send({ type: "buy" });
        const list = await request(app).get("/api/notifications").set(auth(owner.token));
        assert.equal(list.body.unread, 1);
        const nid = list.body.items.find((n) => !n.read)._id;

        const foreign = await request(app).post(`/api/notifications/${nid}/read`).set(auth(fan.token));
        assert.equal(foreign.status, 404);

        await request(app).post("/api/notifications/read-all").set(auth(owner.token));
        const after = await request(app).get("/api/notifications").set(auth(owner.token));
        assert.equal(after.body.unread, 0);
    });

    test("сповіщення доступні лише з токеном", async () => {
        const res = await request(app).get("/api/notifications");
        assert.equal(res.status, 401);
    });

    test("push: підписка перевіряється і зберігається", async () => {
        const bad = await request(app)
            .post("/api/push/subscribe")
            .set(auth(fan.token))
            .send({ subscription: { endpoint: "http://evil" } });
        assert.equal(bad.status, 400);

        const subscription = {
            endpoint: "https://push.example.com/abc",
            keys: { p256dh: "key", auth: "secret" }
        };
        const ok = await request(app).post("/api/push/subscribe").set(auth(fan.token)).send({ subscription });
        assert.equal(ok.status, 201);

        // той самий пристрій під іншим акаунтом — підписка переходить до нового власника
        await request(app).post("/api/push/subscribe").set(auth(owner.token)).send({ subscription });
        const User = require("../models/User");
        const [f, o] = await Promise.all([
            User.findById(fan.user._id).select("pushSubscriptions"),
            User.findById(owner.user._id).select("pushSubscriptions")
        ]);
        assert.equal(f.pushSubscriptions.length, 0);
        assert.equal(o.pushSubscriptions.length, 1);

        const off = await request(app)
            .post("/api/push/unsubscribe")
            .set(auth(owner.token))
            .send({ endpoint: subscription.endpoint });
        assert.equal(off.status, 200);
    });
});

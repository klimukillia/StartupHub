// Тести захисту: обмеження спроб входу, захисні заголовки, приховування email, документація API.
// Окремий файл (окремий процес), бо тут ліміти запитів УВІМКНЕНІ.
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.LOGIN_RATE_LIMIT = "5";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");
const connectDB = require("../db");

const TEST_DB = "mongodb://127.0.0.1:27017/startuphub_security_test";

before(async () => {
    await connectDB(TEST_DB);
    await mongoose.connection.dropDatabase();
});

after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test("перебір паролів: після 5 невдалих спроб — 429", async () => {
    await request(app).post("/api/auth/register").send({ name: "Victim", email: "victim@test.com", password: "Secret#123" });

    for (let i = 0; i < 5; i++) {
        const res = await request(app).post("/api/auth/login").send({ email: "victim@test.com", password: `wrong${i}` });
        assert.equal(res.status, 401);
    }
    const blocked = await request(app).post("/api/auth/login").send({ email: "victim@test.com", password: "Secret#123" });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.code, "too_many_requests");
    assert.ok(blocked.headers["ratelimit-policy"] || blocked.headers["ratelimit"]);
});

test("захисні заголовки helmet", async () => {
    const res = await request(app).get("/api/stats");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal(res.headers["x-frame-options"], "SAMEORIGIN");
    assert.match(res.headers["content-security-policy"], /default-src 'self'/);
    assert.equal(res.headers["x-powered-by"], undefined);
});

test("email не видно в публічному профілі, але видно власнику", async () => {
    const reg = await request(app).post("/api/auth/register").send({ name: "Private", email: "private@test.com", password: "Secret#123" });
    assert.equal(reg.body.user.email, "private@test.com");

    const pub = await request(app).get(`/api/users/${reg.body.user._id}`);
    assert.equal(pub.body.user.email, undefined);

    const idea = await request(app)
        .post("/api/ideas")
        .set({ Authorization: `Bearer ${reg.body.token}` })
        .send({ title: "Secret owner", description: "D" });
    const list = await request(app).get("/api/ideas");
    const found = list.body.find((i) => i._id === idea.body._id);
    assert.equal(found.owner.email, undefined);
    assert.equal(found.author, undefined);
});

test("завеликий JSON → 413, а не 500", async () => {
    const res = await request(app)
        .post("/api/auth/forgot")
        .set("Content-Type", "application/json")
        .send(JSON.stringify({ email: "x".repeat(200 * 1024) }));
    assert.equal(res.status, 413);
});

test("документація API доступна", async () => {
    const spec = await request(app).get("/api/openapi.json");
    assert.equal(spec.status, 200);
    assert.equal(spec.body.openapi, "3.0.3");
    assert.ok(spec.body.paths["/api/offers"]);

    const ui = await request(app).get("/api/docs/");
    assert.equal(ui.status, 200);
    assert.match(ui.text, /swagger/i);
});

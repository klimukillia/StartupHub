// Тести Socket.IO: доставка повідомлень у реальному часі, «друкує…», онлайн-статус, сповіщення
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
process.env.DISABLE_RATE_LIMIT = "1";

const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const mongoose = require("mongoose");
const request = require("supertest");
const { io: connect } = require("socket.io-client");

const app = require("../app");
const connectDB = require("../db");
const realtime = require("../services/realtime");

const TEST_DB = process.env.MONGO_TEST_URI || "mongodb://127.0.0.1:27017/startuphub_rt_test";

let server;
let url;
const sockets = [];

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function register(name, email) {
    const res = await request(app).post("/api/auth/register").send({ name, email, password: "Secret#123" });
    return { token: res.body.token, user: res.body.user };
}

function openSocket(token) {
    return new Promise((resolve, reject) => {
        const s = connect(url, { auth: { token }, transports: ["websocket"], forceNew: true });
        sockets.push(s);
        s.once("connect", () => resolve(s));
        s.once("connect_error", reject);
    });
}

const once = (socket, event, ms = 2000) =>
    new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no "${event}" in ${ms}ms`)), ms);
        socket.once(event, (data) => {
            clearTimeout(timer);
            resolve(data);
        });
    });

before(async () => {
    await connectDB(TEST_DB);
    await mongoose.connection.dropDatabase();
    server = http.createServer(app);
    realtime.init(server, true);
    await new Promise((r) => server.listen(0, r));
    url = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    sockets.forEach((s) => s.disconnect());
    await new Promise((r) => server.close(r));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

describe("Socket.IO", () => {
    let anna, bob, conversationId, ideaId;

    before(async () => {
        anna = await register("Anna", "anna-rt@test.com");
        bob = await register("Bob", "bob-rt@test.com");
        const idea = await request(app)
            .post("/api/ideas")
            .set(auth(anna.token))
            .send({ title: "RT idea", description: "D", category: "it" });
        ideaId = idea.body._id;
        const conv = await request(app)
            .post("/api/conversations")
            .set(auth(bob.token))
            .send({ userId: anna.user._id, ideaId });
        conversationId = conv.body._id;
    });

    test("без токена підключення відхиляється", async () => {
        await assert.rejects(openSocket("bad-token"));
    });

    test("онлайн-статус: список і подія підключення", async () => {
        const a = await openSocket(anna.token);
        const appeared = once(a, "presence");
        const b = await openSocket(bob.token);
        assert.deepEqual(await appeared, { userId: bob.user._id, online: true });
        assert.ok(b.connected);
    });

    test("повідомлення доставляється співрозмовнику миттєво разом зі сповіщенням", async () => {
        const [a] = sockets.filter((s) => s.connected);
        const gotMessage = once(a, "message:new");
        const gotNotification = once(a, "notification:new");

        await request(app)
            .post(`/api/conversations/${conversationId}/messages`)
            .set(auth(bob.token))
            .send({ text: "Привіт у реальному часі" });

        const msg = await gotMessage;
        assert.equal(msg.conversationId, conversationId);
        assert.equal(msg.message.text, "Привіт у реальному часі");

        const n = await gotNotification;
        assert.equal(n.type, "message");
        assert.equal(n.actor.name, "Bob");
    });

    test("«друкує…» пересилається лише учаснику діалогу", async () => {
        const [a, b] = sockets.filter((s) => s.connected);
        const typing = once(a, "typing");
        b.emit("typing", { conversationId, typing: true });
        assert.deepEqual(await typing, { conversationId, userId: bob.user._id, typing: true });

        // сторонній користувач не може надсилати «друкує» в чужий діалог
        const eve = await register("Eve", "eve-rt@test.com");
        const e = await openSocket(eve.token);
        const leaked = once(a, "typing", 400).then(() => true, () => false);
        e.emit("typing", { conversationId, typing: true });
        assert.equal(await leaked, false);
    });

    test("інтерес до ідеї надходить автору як сповіщення", async () => {
        const [a] = sockets.filter((s) => s.connected);
        const got = once(a, "notification:new");
        await request(app).post(`/api/ideas/${ideaId}/interest`).set(auth(bob.token)).send({ type: "buy" });
        const n = await got;
        assert.equal(n.type, "interest_buy");
        assert.equal(n.idea.title, "RT idea");
    });

    test("відключення повідомляє інших, що користувач не в мережі", async () => {
        const [a, b] = sockets.filter((s) => s.connected);
        const gone = once(a, "presence");
        b.disconnect();
        assert.deepEqual(await gone, { userId: bob.user._id, online: false });
        assert.equal(realtime.isOnline(bob.user._id), false);
    });
});

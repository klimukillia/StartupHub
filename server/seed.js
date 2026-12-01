// Демо-дані для показу проєкту. Запуск: npm run seed
// Скрипт нічого не видаляє: створює відсутніх демо-користувачів, ідеї (з обкладинками), інтерес,
// обране, пропозиції, діалоги та відгуки. Повторний запуск лише доповнює те, чого бракує.
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectDB = require("./db");
const User = require("./models/User");
const Idea = require("./models/Idea");
const Image = require("./models/Image");
const Offer = require("./models/Offer");
const Conversation = require("./models/Conversation");
const Message = require("./models/Message");
const Review = require("./models/Review");
const { USERS, IDEAS, INTERESTS, FAVORITES, OFFERS, CONVERSATIONS, REVIEWS } = require("./seed/data");

// Пароль демо-акаунтів (створюються напряму в базі, тому вимоги до пароля їх не стосуються)
const DEMO_PASSWORD = "demo123";
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);

// Псевдовипадкові, але однакові при кожному запуску числа — для переглядів
function seeded(n) {
    const x = Math.sin(n * 9301 + 49297) * 233280;
    return x - Math.floor(x);
}

function viewsHistory(index) {
    const days = [];
    let total = 0;
    for (let d = 13; d >= 0; d--) {
        const count = Math.round(seeded(index * 31 + d) * (12 + index * 2));
        total += count;
        days.push({ day: daysAgo(d).toISOString().slice(0, 10), count });
    }
    return { views: total + 40 + index * 7, viewsByDay: days };
}

async function coverFor(name, owner) {
    const file = path.join(__dirname, "seed", "covers", `${name}.webp`);
    if (!fs.existsSync(file)) return null;
    const data = fs.readFileSync(file);
    const image = await Image.create({ owner, contentType: "image/webp", data, size: data.length, name: `${name}.webp` });
    return image._id;
}

async function seed() {
    await connectDB(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/startuphub");
    const log = (s) => console.log(s);

    // ----- Користувачі -----
    const users = {};
    for (const { key, ...data } of USERS) {
        let user = await User.findOne({ email: data.email });
        if (!user) {
            user = await User.create({ ...data, emailVerified: true, password: await bcrypt.hash(DEMO_PASSWORD, 10) });
            log(`+ user ${data.email}`);
        } else {
            // існуючим демо-акаунтам доповнюємо нові поля
            if (user.emailVerified === false) user.emailVerified = true;
            if (!user.subscribedCategories?.length && data.subscribedCategories) user.subscribedCategories = data.subscribedCategories;
            await user.save();
        }
        users[key] = user;
    }

    // ----- Ідеї -----
    const ideas = {};
    for (const [index, { owner: ownerKey, cover, ...data }] of IDEAS.entries()) {
        const owner = users[ownerKey];
        const short = data.title.split(" — ")[0];
        let idea = await Idea.findOne({ owner: owner._id, title: new RegExp(`^${short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) });
        if (!idea) {
            const createdAt = daysAgo(20 - index * 2);
            idea = await Idea.create({
                ...data,
                ...viewsHistory(index),
                owner: owner._id,
                author: owner.email,
                image: await coverFor(cover, owner._id),
                createdAt,
                updatedAt: createdAt
            });
            log(`+ idea "${data.title}"`);
        } else {
            // доповнюємо старі демо-ідеї новими полями та обкладинкою
            for (const field of ["stage", "fundingGoal", "team", "website"]) {
                if (data[field] !== undefined && (idea[field] === undefined || idea[field] === null || idea[field] === "" || (field === "stage" && idea.stage === "idea"))) {
                    idea[field] = data[field];
                }
            }
            if (!idea.image) idea.image = await coverFor(cover, owner._id);
            if (!idea.views) Object.assign(idea, viewsHistory(index));
            await idea.save();
        }
        ideas[short] = idea;
    }

    // ----- Інтерес та обране -----
    for (const [userKey, short, type] of INTERESTS) {
        const idea = ideas[short];
        const user = users[userKey];
        if (!idea.interests.some((i) => i.user.equals(user._id) && i.type === type)) {
            idea.interests.push({ user: user._id, type, createdAt: daysAgo(Math.floor(seeded(idea.title.length) * 12)) });
            await idea.save();
        }
    }
    for (const [userKey, short] of FAVORITES) {
        const res = await User.updateOne({ _id: users[userKey]._id }, { $addToSet: { favorites: ideas[short]._id } });
        if (res.modifiedCount) await Idea.updateOne({ _id: ideas[short]._id }, { $inc: { favoritesCount: 1 } });
    }

    // ----- Пропозиції -----
    for (const o of OFFERS) {
        const idea = ideas[o.idea];
        const from = users[o.from];
        if (await Offer.exists({ idea: idea._id, from: from._id, type: o.type })) continue;
        await Offer.create({
            idea: idea._id,
            from: from._id,
            to: idea.owner,
            type: o.type,
            amount: o.amount,
            share: o.share ?? null,
            message: o.message,
            status: o.status,
            respondedAt: o.status === "pending" ? null : daysAgo(1)
        });
        if (o.type === "buy" && o.status === "accepted") {
            // ідею продано — як і в API, інші пропозиції купівлі відхиляються
            await Idea.updateOne({ _id: idea._id }, { sold: true });
            await Offer.updateMany(
                { idea: idea._id, type: "buy", status: "pending", from: { $ne: from._id } },
                { status: "rejected", respondedAt: new Date() }
            );
        }
        log(`+ offer ${o.from} → ${o.idea} (${o.status})`);
    }

    // ----- Діалоги -----
    for (const c of CONVERSATIONS) {
        const [a, b] = c.between.map((k) => users[k]);
        const idea = ideas[c.idea];
        let conversation = await Conversation.findOne({ participants: { $all: [a._id, b._id], $size: 2 }, idea: idea._id });
        if (conversation && (await Message.exists({ conversation: conversation._id }))) continue;
        if (!conversation) conversation = await Conversation.create({ participants: [a._id, b._id], idea: idea._id });

        let time = Date.now() - 3 * DAY;
        for (const [senderKey, text] of c.messages) {
            time += 47 * 60 * 1000;
            const sender = users[senderKey];
            const message = await Message.create({
                conversation: conversation._id,
                sender: sender._id,
                text,
                readBy: [a._id, b._id],
                createdAt: new Date(time),
                updatedAt: new Date(time)
            });
            conversation.lastMessage = text.slice(0, 120);
            conversation.lastMessageAt = message.createdAt;
        }
        await conversation.save();
        log(`+ chat ${c.between.join(" ↔ ")}`);
    }

    // ----- Відгуки -----
    for (const [authorKey, targetKey, rating, text] of REVIEWS) {
        await Review.updateOne(
            { author: users[authorKey]._id, target: users[targetKey]._id },
            { $setOnInsert: { rating, text } },
            { upsert: true }
        );
    }

    log(`\nГотово. Пароль усіх демо-акаунтів: ${DEMO_PASSWORD}`);
    log(USERS.map((u) => `  ${u.email}${u.isAdmin ? " (адмін)" : ""}`).join("\n"));
    await mongoose.disconnect();
}

seed().catch((err) => {
    console.error(err);
    process.exit(1);
});

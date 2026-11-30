// Створення сповіщень: зберігає в БД, надсилає подію через Socket.IO,
// а якщо користувач не в мережі — push-сповіщення на його пристрої
const Notification = require("../models/Notification");
const realtime = require("./realtime");
const { sendPush } = require("./push");

// Тексти push-сповіщень мовою отримувача: [заголовок, текст]
const TEXTS = {
    uk: {
        interest_invest: (n, t) => [`${n} хоче інвестувати`, `в ідею «${t}»`],
        interest_buy: (n, t) => [`${n} хоче придбати ідею`, `«${t}»`]
    },
    pl: {
        interest_invest: (n, t) => [`${n} chce zainwestować`, `w pomysł „${t}”`],
        interest_buy: (n, t) => [`${n} chce kupić pomysł`, `„${t}”`]
    },
    en: {
        interest_invest: (n, t) => [`${n} wants to invest`, `in “${t}”`],
        interest_buy: (n, t) => [`${n} wants to buy the idea`, `“${t}”`]
    }
};

async function serialize(notification) {
    await notification.populate([
        { path: "actor", select: "name" },
        { path: "idea", select: "title" }
    ]);
    return {
        _id: notification._id,
        type: notification.type,
        actor: notification.actor,
        idea: notification.idea,
        conversation: notification.conversation,
        text: notification.text,
        count: notification.count,
        read: notification.read,
        createdAt: notification.createdAt,
        updatedAt: notification.updatedAt
    };
}

async function deliver(recipient, notification) {
    const data = await serialize(notification);
    realtime.emitToUser(recipient._id, "notification:new", data);

    // Користувач не на сайті — надсилаємо push на його пристрої
    if (!realtime.isOnline(recipient._id)) {
        const lang = TEXTS[recipient.language] ? recipient.language : "uk";
        const actorName = data.actor?.name || "StartupHub";
        const isMessage = data.type === "message";
        const [title, body] = isMessage
            ? [actorName, data.text]
            : TEXTS[lang][data.type](actorName, data.idea?.title || "");
        const url = isMessage ? `/messages/${data.conversation}` : `/idea/${data.idea?._id}`;
        const tag = isMessage ? `message:${data.conversation}` : `interest:${data._id}`;
        sendPush(recipient._id, { title, body, url, tag }).catch((err) => console.error("push error:", err.message));
    }
    return data;
}

// Інтерес до ідеї (інвестувати / купити)
async function interestAdded({ owner, actor, idea, kind }) {
    const notification = await Notification.create({
        user: owner._id,
        type: `interest_${kind}`,
        actor: actor._id,
        idea: idea._id
    });
    return deliver(owner, notification);
}

// Інтерес скасовано — прибираємо ще не прочитане сповіщення
async function interestRemoved({ owner, actor, idea, kind }) {
    await Notification.deleteMany({
        user: owner._id,
        type: `interest_${kind}`,
        actor: actor._id,
        idea: idea._id,
        read: false
    });
}

// Нове повідомлення: непрочитані з одного діалогу збираються в одне сповіщення
async function messageReceived({ recipient, actor, conversation, text }) {
    let notification = await Notification.findOne({
        user: recipient._id,
        type: "message",
        conversation: conversation._id,
        read: false
    });
    if (notification) {
        notification.text = text.slice(0, 140);
        notification.count += 1;
        notification.actor = actor._id;
        await notification.save();
    } else {
        notification = await Notification.create({
            user: recipient._id,
            type: "message",
            actor: actor._id,
            idea: conversation.idea?._id || conversation.idea || null,
            conversation: conversation._id,
            text: text.slice(0, 140)
        });
    }
    return deliver(recipient, notification);
}

// Діалог відкрито — сповіщення про нього вже не потрібне
async function conversationRead(userId, conversationId) {
    const res = await Notification.updateMany(
        { user: userId, type: "message", conversation: conversationId, read: false },
        { read: true }
    );
    if (res.modifiedCount) realtime.emitToUser(userId, "notification:read", { conversation: String(conversationId) });
}

module.exports = { interestAdded, interestRemoved, messageReceived, conversationRead, serialize };

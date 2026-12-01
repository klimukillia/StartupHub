// Створення сповіщень: зберігає в БД, надсилає подію через Socket.IO,
// а якщо користувач не в мережі — push-сповіщення на його пристрої
const Notification = require("../models/Notification");
const realtime = require("./realtime");
const { sendPush } = require("./push");

// Тексти push-сповіщень мовою отримувача: [заголовок, текст]
const TEXTS = {
    uk: {
        interest_invest: (n, t) => [`${n} хоче інвестувати`, `в ідею «${t}»`],
        interest_buy: (n, t) => [`${n} хоче придбати ідею`, `«${t}»`],
        offer_new: (n, t) => [`Нова пропозиція від ${n}`, `щодо «${t}»`],
        offer_accepted: (n, t) => [`${n} прийняв(ла) вашу пропозицію`, `«${t}»`],
        offer_rejected: (n, t) => [`${n} відхилив(ла) вашу пропозицію`, `«${t}»`],
        review: (n) => [`${n} залишив(ла) вам відгук`, ""],
        new_idea: (n, t) => [`Нова ідея в категорії, на яку ви підписані`, `«${t}» від ${n}`]
    },
    pl: {
        interest_invest: (n, t) => [`${n} chce zainwestować`, `w pomysł „${t}”`],
        interest_buy: (n, t) => [`${n} chce kupić pomysł`, `„${t}”`],
        offer_new: (n, t) => [`Nowa oferta od ${n}`, `dotyczy „${t}”`],
        offer_accepted: (n, t) => [`${n} przyjął(a) Twoją ofertę`, `„${t}”`],
        offer_rejected: (n, t) => [`${n} odrzucił(a) Twoją ofertę`, `„${t}”`],
        review: (n) => [`${n} wystawił(a) Ci opinię`, ""],
        new_idea: (n, t) => [`Nowy pomysł w obserwowanej kategorii`, `„${t}” od ${n}`]
    },
    en: {
        interest_invest: (n, t) => [`${n} wants to invest`, `in “${t}”`],
        interest_buy: (n, t) => [`${n} wants to buy the idea`, `“${t}”`],
        offer_new: (n, t) => [`New offer from ${n}`, `for “${t}”`],
        offer_accepted: (n, t) => [`${n} accepted your offer`, `“${t}”`],
        offer_rejected: (n, t) => [`${n} declined your offer`, `“${t}”`],
        review: (n) => [`${n} left you a review`, ""],
        new_idea: (n, t) => [`New idea in a category you follow`, `“${t}” by ${n}`]
    }
};

// Куди веде натискання на сповіщення
function linkOf(n) {
    if (n.type === "message") return `/messages/${n.conversation}`;
    if (n.type.startsWith("offer_")) return n.type === "offer_new" ? "/offers" : "/offers?box=outgoing";
    if (n.type === "review") return `/profile/${n.user}`;
    return `/idea/${n.idea?._id}`;
}

async function serialize(notification) {
    await notification.populate([
        { path: "actor", select: "name" },
        { path: "idea", select: "title" },
        { path: "offer", select: "type amount share status" }
    ]);
    return {
        _id: notification._id,
        type: notification.type,
        actor: notification.actor,
        idea: notification.idea,
        conversation: notification.conversation,
        offer: notification.offer,
        text: notification.text,
        count: notification.count,
        user: notification.user,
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
        const url = linkOf(data);
        const tag = isMessage ? `message:${data.conversation}` : `${data.type}:${data._id}`;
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

// Пропозиції угод: нова / прийнята / відхилена
async function offerEvent({ recipient, actor, idea, offer, kind }) {
    const notification = await Notification.create({
        user: recipient._id,
        type: kind,
        actor: actor._id,
        idea: idea._id,
        offer: offer._id
    });
    return deliver(recipient, notification);
}

// Новий відгук про користувача
async function reviewAdded({ recipient, actor, text }) {
    const notification = await Notification.create({
        user: recipient._id,
        type: "review",
        actor: actor._id,
        text: (text || "").slice(0, 140)
    });
    return deliver(recipient, notification);
}

// Нова ідея в категорії — усім, хто підписався на цю категорію (крім автора)
async function newIdeaInCategory({ idea, actor }) {
    const User = require("../models/User");
    const subscribers = await User.find({
        subscribedCategories: idea.category,
        _id: { $ne: actor._id },
        blocked: { $ne: true }
    })
        .select("language")
        .limit(1000);
    for (const recipient of subscribers) {
        const notification = await Notification.create({
            user: recipient._id,
            type: "new_idea",
            actor: actor._id,
            idea: idea._id
        });
        await deliver(recipient, notification);
    }
    return subscribers.length;
}

module.exports = { newIdeaInCategory, offerEvent, reviewAdded, interestAdded, interestRemoved, messageReceived, conversationRead, serialize };

// Демо-дані для показу проєкту. Запуск: npm run seed
// Скрипт не видаляє існуючі дані: створює лише відсутніх демо-користувачів та їхні ідеї.
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectDB = require("./db");
const User = require("./models/User");
const Idea = require("./models/Idea");

const DEMO_PASSWORD = "demo123";

const USERS = [
    { name: "Olena Kovalenko", email: "olena@demo.com", role: "founder", bio: "Засновниця кількох EdTech-проєктів." },
    { name: "Marek Nowak", email: "marek@demo.com", role: "investor", bio: "Angel investor, fintech & e-commerce.", language: "pl" },
    { name: "John Smith", email: "john@demo.com", role: "both", bio: "Product manager and part-time investor.", language: "en" },
    { name: "Administrator", email: "admin@demo.com", role: "both", bio: "Адміністратор платформи.", isAdmin: true }
];

const IDEAS = [
    {
        owner: "olena@demo.com",
        title: "LinguaBuddy — мовний обмін з AI",
        description:
            "Мобільний застосунок, що поєднує людей для мовного обміну, а AI-помічник пропонує теми для розмови та виправляє помилки в реальному часі.",
        category: "education",
        price: 15000
    },
    {
        owner: "olena@demo.com",
        title: "FarmBox — підписка на фермерські продукти",
        description:
            "Щотижнева доставка сезонних продуктів від локальних фермерів. Платформа бере комісію 12% і веде логістику.",
        category: "food",
        price: null
    },
    {
        owner: "john@demo.com",
        title: "SplitTrip — спільний бюджет подорожей",
        description:
            "Сервіс для груп мандрівників: облік спільних витрат, конвертація валют та автоматичний розрахунок боргів.",
        category: "travel",
        price: 8000
    }
];

async function seed() {
    await connectDB(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/startuphub");

    const users = {};
    for (const data of USERS) {
        let user = await User.findOne({ email: data.email });
        if (!user) {
            user = await User.create({ ...data, password: await bcrypt.hash(DEMO_PASSWORD, 10) });
            console.log(`+ user ${data.email}`);
        }
        users[data.email] = user;
    }

    for (const data of IDEAS) {
        const owner = users[data.owner];
        if (await Idea.exists({ title: data.title, owner: owner._id })) continue;
        await Idea.create({ ...data, owner: owner._id, author: owner.email });
        console.log(`+ idea "${data.title}"`);
    }

    // Інвестор Marek цікавиться першою ідеєю
    const first = await Idea.findOne({ title: IDEAS[0].title });
    const marek = users["marek@demo.com"];
    if (first && !first.interests.some((i) => i.user.equals(marek._id))) {
        first.interests.push({ user: marek._id, type: "invest" });
        await first.save();
    }

    console.log(`Done. Demo password for all demo users: ${DEMO_PASSWORD}`);
    await mongoose.disconnect();
}

seed().catch((err) => {
    console.error(err);
    process.exit(1);
});

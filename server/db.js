const mongoose = require("mongoose");
const Idea = require("./models/Idea");
const User = require("./models/User");

async function connectDB(uri) {
    await mongoose.connect(uri);
    await migrateLegacyIdeas();
    // Акаунти, створені до появи підтвердження email, вважаємо підтвердженими
    await User.updateMany({ emailVerified: { $exists: false } }, { $set: { emailVerified: true } });
    // Створюємо індекси (повнотекстовий пошук тощо), якщо їх ще немає
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes().catch(() => {})));
}

// Старі ідеї мали лише поле author (email). Прив'язуємо їх до власника за email.
async function migrateLegacyIdeas() {
    const legacy = await Idea.find({ owner: { $exists: false }, author: { $exists: true, $ne: null } });
    let migrated = 0;
    for (const idea of legacy) {
        const user = await User.findOne({ email: String(idea.author).toLowerCase() });
        if (user) {
            idea.owner = user._id;
            await idea.save();
            migrated++;
        }
    }
    if (migrated) console.log(`Migrated ${migrated} legacy ideas`);
}

module.exports = connectDB;

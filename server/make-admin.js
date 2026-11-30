// Призначає (або знімає) права адміністратора існуючому користувачу.
// Використання:
//   npm run make-admin -- admin@gmail.com          — зробити адміном
//   npm run make-admin -- admin@gmail.com --remove — забрати права адміна
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

async function main() {
    const email = (process.argv[2] || "").trim().toLowerCase();
    const remove = process.argv.includes("--remove");

    if (!email || email.startsWith("--")) {
        console.log("Usage: npm run make-admin -- <email> [--remove]");
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/startuphub");

    const user = await User.findOne({ email });
    if (!user) {
        console.log(`User ${email} not found. Register on the site first.`);
    } else {
        user.isAdmin = !remove;
        user.blocked = false;
        await user.save();
        console.log(`${email}: isAdmin = ${user.isAdmin}`);
    }

    await mongoose.disconnect();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});

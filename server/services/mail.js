// Надсилання листів (відновлення пароля). Якщо SMTP не налаштовано —
// у режимі розробки посилання виводиться в консоль сервера.
const nodemailer = require("nodemailer");

let transporter = null;

const configured = () => Boolean(process.env.SMTP_HOST);

function getTransporter() {
    if (!transporter && configured()) {
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: Number(process.env.SMTP_PORT) === 465,
            auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
        });
    }
    return transporter;
}

const SUBJECTS = {
    uk: "Відновлення пароля StartupHub",
    pl: "Resetowanie hasła StartupHub",
    en: "StartupHub password reset"
};

const BODIES = {
    uk: (name, url) =>
        `Вітаємо, ${name}!\n\nЩоб встановити новий пароль, перейдіть за посиланням (діє 1 годину):\n${url}\n\nЯкщо ви не надсилали запит — просто проігноруйте цей лист.`,
    pl: (name, url) =>
        `Cześć, ${name}!\n\nAby ustawić nowe hasło, otwórz link (ważny 1 godzinę):\n${url}\n\nJeśli to nie Ty — zignoruj tę wiadomość.`,
    en: (name, url) =>
        `Hi ${name}!\n\nTo set a new password, open this link (valid for 1 hour):\n${url}\n\nIf you didn't request this, just ignore this email.`
};

async function sendPasswordReset(user, url) {
    const lang = SUBJECTS[user.language] ? user.language : "uk";
    if (!configured()) {
        console.log(`[mail] SMTP не налаштовано. Посилання для відновлення пароля ${user.email}: ${url}`);
        return false;
    }
    await getTransporter().sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: SUBJECTS[lang],
        text: BODIES[lang](user.name, url)
    });
    return true;
}

const VERIFY_SUBJECTS = {
    uk: "Підтвердіть email у StartupHub",
    pl: "Potwierdź email w StartupHub",
    en: "Confirm your email for StartupHub"
};

const VERIFY_BODIES = {
    uk: (name, url) =>
        `Вітаємо, ${name}!\n\nДякуємо за реєстрацію в StartupHub. Підтвердіть email, перейшовши за посиланням (діє 24 години):\n${url}`,
    pl: (name, url) =>
        `Cześć, ${name}!\n\nDziękujemy za rejestrację w StartupHub. Potwierdź email, otwierając link (ważny 24 godziny):\n${url}`,
    en: (name, url) =>
        `Hi ${name}!\n\nThanks for joining StartupHub. Please confirm your email by opening this link (valid for 24 hours):\n${url}`
};

async function sendVerification(user, url) {
    const lang = VERIFY_SUBJECTS[user.language] ? user.language : "uk";
    if (!configured()) {
        if (process.env.NODE_ENV !== "test") {
            console.log(`[mail] SMTP не налаштовано. Посилання для підтвердження ${user.email}: ${url}`);
        }
        return false;
    }
    await getTransporter().sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: VERIFY_SUBJECTS[lang],
        text: VERIFY_BODIES[lang](user.name, url)
    });
    return true;
}

module.exports = { sendPasswordReset, sendVerification, configured };

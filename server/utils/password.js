// Вимоги до пароля: мінімум 8 символів, велика й маленька літера, цифра і спецсимвол.
// Ті самі правила перевіряє і форма на клієнті (client/client/src/password.js).
const MIN_LENGTH = 8;
const MAX_LENGTH = 64; // bcrypt враховує лише перші 72 байти

const RULES = {
    length: (p) => p.length >= MIN_LENGTH,
    upper: (p) => /\p{Lu}/u.test(p),
    lower: (p) => /\p{Ll}/u.test(p),
    digit: (p) => /\d/.test(p),
    symbol: (p) => /[^\p{L}\p{N}\s]/u.test(p)
};

// Повертає список невиконаних правил (порожній — пароль надійний)
function passwordProblems(password) {
    if (typeof password !== "string") return Object.keys(RULES);
    const failed = Object.keys(RULES).filter((rule) => !RULES[rule](password));
    if (password.length > MAX_LENGTH) failed.push("maxLength");
    return failed;
}

// Відповідь 400 для слабкого пароля; повертає true, якщо відповідь уже надіслано
function rejectWeakPassword(res, password) {
    const failed = passwordProblems(password);
    if (failed.length === 0) return false;
    res.status(400).json({ message: "Password is too weak", code: "weak_password", failed });
    return true;
}

module.exports = { passwordProblems, rejectWeakPassword, MIN_LENGTH, MAX_LENGTH };

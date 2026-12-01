// Вимоги до пароля — ті самі, що на сервері (server/utils/password.js)
export const PASSWORD_RULES = [
    ["length", (p) => p.length >= 8],
    ["upper", (p) => /\p{Lu}/u.test(p)],
    ["lower", (p) => /\p{Ll}/u.test(p)],
    ["digit", (p) => /\d/.test(p)],
    ["symbol", (p) => /[^\p{L}\p{N}\s]/u.test(p)]
];

export const PASSWORD_MAX = 64;

export const isStrongPassword = (p) => PASSWORD_RULES.every(([, test]) => test(p)) && p.length <= PASSWORD_MAX;

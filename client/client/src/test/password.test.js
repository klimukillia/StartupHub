import { describe, expect, test } from "vitest";
import { isStrongPassword, PASSWORD_RULES } from "../password";
import { formatPrice } from "../utils";

const failed = (p) => PASSWORD_RULES.filter(([, ok]) => !ok(p)).map(([name]) => name);

describe("вимоги до пароля (ті самі, що на сервері)", () => {
    test.each([
        ["Ab#12345", []],
        ["Пароль#2026", []],
        ["Ab#1234", ["length"]],
        ["ab#12345", ["upper"]],
        ["AB#12345", ["lower"]],
        ["Abc#defg", ["digit"]],
        ["Abc12345", ["symbol"]],
        ["", ["length", "upper", "lower", "digit", "symbol"]]
    ])("%s → %j", (password, expected) => {
        expect(failed(password)).toEqual(expected);
        expect(isStrongPassword(password)).toBe(expected.length === 0);
    });

    test("занадто довгий пароль не приймається", () => {
        expect(isStrongPassword("Aa1!" + "x".repeat(70))).toBe(false);
    });
});

describe("formatPrice", () => {
    test("порожня ціна", () => {
        expect(formatPrice(null, "uk")).toBeNull();
    });
    test("форматування в доларах", () => {
        expect(formatPrice(15000, "en")).toBe("$15,000");
    });
});

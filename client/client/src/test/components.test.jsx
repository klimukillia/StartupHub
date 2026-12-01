import { describe, expect, test, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// --- моки: поточний користувач і HTTP-клієнт ---
const { auth, api } = vi.hoisted(() => ({
    auth: { user: null },
    api: { get: vi.fn(), post: vi.fn(), put: vi.fn() }
}));
vi.mock("../context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../api", () => ({ default: api, errorKey: (e) => e?.code || "errors.generic" }));

import PasswordInput from "../components/PasswordInput";
import IdeaCard from "../components/IdeaCard";
import SearchBox from "../components/SearchBox";
import OfferDialog from "../components/OfferDialog";
import { Stars } from "../components/ui";

const idea = {
    _id: "i1",
    title: "PayFlow — миттєві виплати",
    description: "Опис",
    category: "fintech",
    price: 5000,
    owner: { _id: "u2", name: "Taras" },
    interestCounts: { invest: 3, buy: 1 },
    views: 42,
    isFavorite: false
};

const inRouter = (ui, path = "/") =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/" element={ui} />
                <Route path="/idea/:id" element={<p>Сторінка ідеї</p>} />
            </Routes>
        </MemoryRouter>
    );

beforeEach(() => {
    auth.user = null;
    Object.values(api).forEach((fn) => fn.mockReset());
});

describe("PasswordInput", () => {
    test("вимоги позначаються під час введення, кнопка показує пароль", async () => {
        function Wrapper() {
            const [v, setV] = React.useState("");
            return <PasswordInput label="Пароль" value={v} onChange={setV} />;
        }
        const React = await import("react");
        render(<Wrapper />);

        const input = screen.getByLabelText("Пароль");
        const rules = screen.getByRole("list");
        expect(within(rules).getAllByRole("listitem").filter((li) => li.classList.contains("ok"))).toHaveLength(0);

        await userEvent.type(input, "abc1");
        const done = within(rules).getAllByRole("listitem").filter((li) => li.classList.contains("ok"));
        expect(done.map((li) => li.textContent)).toEqual([expect.stringContaining("Маленька"), expect.stringContaining("Цифра")]);

        await userEvent.type(input, "Xyz#9");
        expect(within(rules).getAllByRole("listitem").every((li) => li.classList.contains("ok"))).toBe(true);

        expect(input).toHaveAttribute("type", "password");
        await userEvent.click(screen.getByRole("button", { name: "Показати пароль" }));
        expect(input).toHaveAttribute("type", "text");
    });
});

describe("IdeaCard", () => {
    test("показує назву, категорію, ціну і лічильники", () => {
        inRouter(<IdeaCard idea={idea} />);
        expect(screen.getByRole("link", { name: idea.title })).toHaveAttribute("href", "/idea/i1");
        expect(screen.getByText("Фінтех")).toBeInTheDocument();
        expect(screen.getByText(/5\s?000/)).toBeInTheDocument();
        expect(screen.getByText("👁 42")).toBeInTheDocument();
    });

    test("гостю кнопка «в обране» не показується, авторизованому — показується і працює", async () => {
        const { unmount } = inRouter(<IdeaCard idea={idea} />);
        expect(screen.queryByRole("button", { name: "Додати в обране" })).toBeNull();
        unmount();

        auth.user = { _id: "u1", name: "Marek" };
        api.post.mockResolvedValue({ data: { isFavorite: true, favoritesCount: 1 } });
        inRouter(<IdeaCard idea={idea} />);
        const heart = screen.getByRole("button", { name: "Додати в обране" });
        await userEvent.click(heart);
        expect(api.post).toHaveBeenCalledWith("/ideas/i1/favorite");
        expect(screen.getByRole("button", { name: "Прибрати з обраного" })).toHaveAttribute("aria-pressed", "true");
    });

    test("продана ідея позначена «Продано», а на власній ідеї немає серця", () => {
        auth.user = { _id: "u2", name: "Taras" };
        inRouter(<IdeaCard idea={{ ...idea, sold: true }} />);
        expect(screen.getByText("Продано")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /обране/ })).toBeNull();
    });
});

describe("SearchBox", () => {
    test("підказки з’являються під час введення, Enter відкриває вибрану ідею", async () => {
        api.get.mockResolvedValue({ data: [{ _id: "i1", title: "PayFlow", category: "fintech" }, { _id: "i2", title: "PayRoll", category: "it" }] });
        function Wrapper() {
            const [v, setV] = React.useState("");
            return <SearchBox value={v} onChange={setV} />;
        }
        const React = await import("react");
        inRouter(<Wrapper />);

        const box = screen.getByRole("combobox");
        await userEvent.type(box, "pay");
        const options = await screen.findAllByRole("option");
        expect(options).toHaveLength(2);
        expect(api.get).toHaveBeenLastCalledWith("/ideas/suggest", { params: { q: "pay" } });

        await userEvent.keyboard("{ArrowDown}{Enter}");
        expect(await screen.findByText("Сторінка ідеї")).toBeInTheDocument();
    });
});

describe("OfferDialog", () => {
    test("для інвестиції потрібна частка, пропозиція надсилається на сервер", async () => {
        api.post.mockResolvedValue({ data: {} });
        inRouter(<OfferDialog idea={{ ...idea, price: null }} onClose={() => {}} />);

        expect(screen.getByRole("radio", { name: /Інвестиція/ })).toHaveAttribute("aria-checked", "true");
        await userEvent.type(screen.getByLabelText("Сума, $"), "20000");
        await userEvent.type(screen.getByLabelText("Частка, %"), "10");
        await userEvent.click(screen.getByRole("button", { name: "Надіслати" }));

        expect(api.post).toHaveBeenCalledWith("/offers", expect.objectContaining({ ideaId: "i1", type: "invest", amount: 20000, share: 10 }));
        expect(await screen.findByText(/Пропозицію надіслано/)).toBeInTheDocument();
    });
});

describe("Stars", () => {
    test("вибір оцінки", async () => {
        const onChange = vi.fn();
        render(<Stars value={2} onChange={onChange} label="Оцінка" />);
        expect(screen.getByRole("radio", { name: "2" })).toHaveAttribute("aria-checked", "true");
        await userEvent.click(screen.getByRole("radio", { name: "5" }));
        expect(onChange).toHaveBeenCalledWith(5);
    });
});

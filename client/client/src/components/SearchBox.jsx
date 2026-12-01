import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api";

// Пошук з підказками: під час введення показує до 6 назв ідей.
// Стрілки ↑/↓ — вибір, Enter — відкрити ідею, Esc — закрити список.
function SearchBox({ value, onChange }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const listId = useId();
    const [items, setItems] = useState([]);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const rootRef = useRef(null);

    useEffect(() => {
        const q = value.trim();
        if (q.length < 2) return; // короткий запит — список просто не показується (див. showList)
        let alive = true;
        const timer = setTimeout(() => {
            api.get("/ideas/suggest", { params: { q } })
                .then((res) => {
                    if (!alive) return;
                    setItems(res.data);
                    setActive(-1);
                })
                .catch(() => {});
        }, 200);
        return () => {
            alive = false;
            clearTimeout(timer);
        };
    }, [value]);

    useEffect(() => {
        const close = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
        document.addEventListener("pointerdown", close);
        return () => document.removeEventListener("pointerdown", close);
    }, []);

    const go = (item) => {
        setOpen(false);
        navigate(`/idea/${item._id}`);
    };

    const onKeyDown = (e) => {
        if (!open || items.length === 0) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % items.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
        } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            go(items[active]);
        } else if (e.key === "Escape") {
            // лише закриваємо підказки: без preventDefault браузер ще й очищує поле type="search"
            e.preventDefault();
            setOpen(false);
        }
    };

    // підсвічуємо збіг у назві
    const highlight = (title) => {
        const q = value.trim();
        const i = title.toLowerCase().indexOf(q.toLowerCase());
        if (i < 0 || !q) return title;
        return (
            <>
                {title.slice(0, i)}
                <mark>{title.slice(i, i + q.length)}</mark>
                {title.slice(i + q.length)}
            </>
        );
    };

    const showList = open && items.length > 0 && value.trim().length >= 2;

    return (
        <div className="search-box" ref={rootRef}>
            <input
                type="search"
                role="combobox"
                aria-expanded={showList}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                aria-label={t("ideas.search")}
                placeholder={t("ideas.search")}
                value={value}
                onChange={(e) => {
                    onChange(e.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={onKeyDown}
            />
            {showList && (
                <ul className="suggestions" id={listId} role="listbox">
                    {items.map((item, i) => (
                        <li
                            key={item._id}
                            id={`${listId}-${i}`}
                            role="option"
                            aria-selected={i === active}
                            className={i === active ? "active" : ""}
                            onPointerDown={(e) => {
                                e.preventDefault();
                                go(item);
                            }}
                            onMouseEnter={() => setActive(i)}
                        >
                            <span>{highlight(item.title)}</span>
                            <span className="tiny muted">{t(`categories.${item.category || "other"}`)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default SearchBox;

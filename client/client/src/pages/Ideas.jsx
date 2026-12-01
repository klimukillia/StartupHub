import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "../utils";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import IdeaCard from "../components/IdeaCard";
import Loader from "../components/Loader";
import SearchBox from "../components/SearchBox";

const PAGE_SIZE = 12;
const SORTS = ["new", "popular", "views", "price_asc", "price_desc", "relevance"];

// «Може вас зацікавити» — рекомендації за категоріями з обраного, інтересів і підписок
function Recommended() {
    const { t } = useTranslation();
    const [items, setItems] = useState([]);
    useEffect(() => {
        let active = true;
        api.get("/ideas/recommended")
            .then((res) => active && setItems(res.data.items.slice(0, 3)))
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);
    if (items.length === 0) return null;
    return (
        <section className="recommended">
            <h2>✨ {t("ideas.recommended")}</h2>
            <div className="grid">
                {items.map((idea) => (
                    <IdeaCard key={idea._id} idea={idea} />
                ))}
            </div>
            <h2>{t("ideas.allIdeas")}</h2>
        </section>
    );
}

// Фільтри зберігаються в адресі сторінки (?category=it&sort=popular…) — ними можна поділитися
function Ideas() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();

    const tab = user && params.get("tab") === "favorites" ? "favorites" : "all";
    const category = params.get("category") || "";
    const searching = Boolean(params.get("search"));
    // з пошуковим запитом за замовчуванням — «за релевантністю»
    const defaultSort = searching ? "relevance" : "new";
    const sort = SORTS.includes(params.get("sort")) ? params.get("sort") : defaultSort;
    const forSale = params.get("forSale") === "1";
    const minPrice = params.get("minPrice") || "";
    const maxPrice = params.get("maxPrice") || "";

    const [search, setSearch] = useState(params.get("search") || "");
    const [showFilters, setShowFilters] = useState(Boolean(forSale || minPrice || maxPrice));
    const [data, setData] = useState(null); // { items, total, page, pages }
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState("");

    // актуальні параметри URL: відкладений пошук не має затирати фільтр,
    // вибраний уже після того, як користувач почав вводити запит
    const paramsRef = useRef(params);
    useLayoutEffect(() => {
        paramsRef.current = params;
    }, [params]);

    const update = (patch) => {
        const next = new URLSearchParams(paramsRef.current);
        for (const [k, v] of Object.entries(patch)) {
            if (v === "" || v === null || v === false || v === undefined) next.delete(k);
            else next.set(k, v === true ? "1" : v);
        }
        setParams(next, { replace: true });
    };

    // Пошук — із затримкою, щоб не надсилати запит на кожну літеру
    useEffect(() => {
        const timer = setTimeout(() => {
            if ((paramsRef.current.get("search") || "") !== search) update({ search });
        }, 300);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const query = (page) => ({
        page,
        limit: PAGE_SIZE,
        search: params.get("search") || undefined,
        category: category || undefined,
        sort,
        forSale: forSale ? 1 : undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        favorites: tab === "favorites" ? 1 : undefined
    });

    useEffect(() => {
        let active = true;
        api.get("/ideas", { params: query(1) })
            .then((res) => {
                if (!active) return;
                setData(res.data);
                setError("");
            })
            .catch((err) => active && setError(errorKey(err)));
        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params, user]);

    const loadMore = async () => {
        setLoadingMore(true);
        try {
            const res = await api.get("/ideas", { params: query(data.page + 1) });
            setData((prev) => ({ ...res.data, items: [...prev.items, ...res.data.items] }));
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setLoadingMore(false);
        }
    };

    // На вкладці «Обране» прибрана з обраного ідея зникає зі списку
    const onFavoriteChange = (idea) => (res) => {
        if (tab === "favorites" && !res.isFavorite) {
            setData((prev) => ({ ...prev, items: prev.items.filter((i) => i._id !== idea._id), total: prev.total - 1 }));
        }
    };

    const activeFilters = [forSale, minPrice, maxPrice].filter(Boolean).length;
    const items = data?.items || [];

    return (
        <div className="page">
            <div className="page-head">
                <h1>{t("ideas.title")}</h1>
                {user && (
                    <div className="segmented" role="tablist">
                        {["all", "favorites"].map((k) => (
                            <button
                                key={k}
                                type="button"
                                role="tab"
                                aria-selected={tab === k}
                                className={tab === k ? "active" : ""}
                                onClick={() => update({ tab: k === "all" ? "" : k })}
                            >
                                {k === "favorites" ? "♥ " : ""}
                                {t(`ideas.tabs.${k}`)}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="filters">
                <SearchBox value={search} onChange={setSearch} />
                <select value={category} onChange={(e) => update({ category: e.target.value })} aria-label={t("form.category")}>
                    <option value="">{t("ideas.allCategories")}</option>
                    {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                            {t(`categories.${c}`)}
                        </option>
                    ))}
                </select>
                <select value={sort} onChange={(e) => update({ sort: e.target.value === defaultSort ? "" : e.target.value })} aria-label={t("ideas.sort")}>
                    {SORTS.filter((s) => s !== "relevance" || searching).map((s) => (
                        <option key={s} value={s}>
                            {t(`ideas.sorts.${s}`)}
                        </option>
                    ))}
                </select>
                <button
                    type="button"
                    className={`btn btn-outline filters-toggle ${showFilters ? "active" : ""}`}
                    aria-expanded={showFilters}
                    onClick={() => setShowFilters((v) => !v)}
                >
                    ⚙ {t("ideas.filters")}
                    {activeFilters > 0 && <span className="badge">{activeFilters}</span>}
                </button>
            </div>

            {showFilters && (
                <div className="filters-extra card">
                    <label className="checkbox">
                        <input type="checkbox" checked={forSale} onChange={(e) => update({ forSale: e.target.checked })} />
                        {t("ideas.forSale")}
                    </label>
                    <div className="price-range">
                        <span className="small muted">{t("ideas.price")}</span>
                        <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder={t("ideas.min")}
                            value={minPrice}
                            onChange={(e) => update({ minPrice: e.target.value })}
                            aria-label={t("ideas.min")}
                        />
                        <span aria-hidden="true">—</span>
                        <input
                            type="number"
                            min="0"
                            inputMode="numeric"
                            placeholder={t("ideas.max")}
                            value={maxPrice}
                            onChange={(e) => update({ maxPrice: e.target.value })}
                            aria-label={t("ideas.max")}
                        />
                    </div>
                    {activeFilters > 0 && (
                        <button type="button" className="link-button small" onClick={() => update({ forSale: "", minPrice: "", maxPrice: "" })}>
                            {t("ideas.reset")}
                        </button>
                    )}
                </div>
            )}

            {error && <p className="error">{t(error)}</p>}

            {user && tab === "all" && !params.toString() && <Recommended />}

            {data === null && !error ? (
                <Loader />
            ) : items.length === 0 ? (
                <p className="muted">{tab === "favorites" ? t("favorites.empty") : t("ideas.empty")}</p>
            ) : (
                <>
                    <p className="small muted">{t("ideas.found", { count: data.total })}</p>
                    <div className="grid">
                        {items.map((idea) => (
                            <IdeaCard key={idea._id} idea={idea} onFavoriteChange={onFavoriteChange(idea)} />
                        ))}
                    </div>
                    {data.page < data.pages && (
                        <div className="center-text load-more">
                            <button type="button" className="btn btn-outline" disabled={loadingMore} onClick={loadMore}>
                                {loadingMore ? t("common.loading") : t("ideas.loadMore")}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default Ideas;

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "../utils";
import api, { errorKey } from "../api";
import IdeaCard from "../components/IdeaCard";
import Loader from "../components/Loader";


function Ideas() {
    const { t } = useTranslation();
    const [ideas, setIdeas] = useState(null);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [sort, setSort] = useState("new");

    // Запит з невеликою затримкою, щоб не надсилати його на кожну літеру
    useEffect(() => {
        const timer = setTimeout(() => {
            api.get("/ideas", { params: { search: search || undefined, category: category || undefined, sort } })
                .then((res) => {
                    setIdeas(res.data);
                    setError("");
                })
                .catch((err) => setError(errorKey(err)));
        }, 250);
        return () => clearTimeout(timer);
    }, [search, category, sort]);

    return (
        <div className="page">
            <h1>{t("ideas.title")}</h1>

            <div className="filters">
                <input
                    type="search"
                    placeholder={t("ideas.search")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">{t("ideas.allCategories")}</option>
                    {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                            {t(`categories.${c}`)}
                        </option>
                    ))}
                </select>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="new">{t("ideas.sortNew")}</option>
                    <option value="popular">{t("ideas.sortPopular")}</option>
                </select>
            </div>

            {error && <p className="error">{t(error)}</p>}

            {ideas === null && !error ? (
                <Loader />
            ) : ideas && ideas.length === 0 ? (
                <p className="muted">{t("ideas.empty")}</p>
            ) : (
                <div className="grid">
                    {(ideas || []).map((idea) => (
                        <IdeaCard key={idea._id} idea={idea} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default Ideas;

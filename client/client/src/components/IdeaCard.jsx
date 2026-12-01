import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { formatPrice } from "../utils";
import { imageSrc } from "../images";

// Кнопка «в обране» (серце). Показується лише авторизованим і не на власних ідеях.
export function FavoriteButton({ idea, onChange, className = "" }) {
    const { t } = useTranslation();
    const [fav, setFav] = useState(Boolean(idea.isFavorite));
    const [busy, setBusy] = useState(false);

    const toggle = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setBusy(true);
        setFav((v) => !v); // оптимістично
        try {
            const res = await api.post(`/ideas/${idea._id}/favorite`);
            setFav(res.data.isFavorite);
            onChange?.(res.data);
        } catch {
            setFav((v) => !v);
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            className={`fav-button ${fav ? "on" : ""} ${className}`}
            aria-pressed={fav}
            aria-label={fav ? t("favorites.remove") : t("favorites.add")}
            title={fav ? t("favorites.remove") : t("favorites.add")}
            disabled={busy}
            onClick={toggle}
        >
            {fav ? "♥" : "♡"}
        </button>
    );
}

function IdeaCard({ idea, showAuthor = true, hideFavorite = false, onFavoriteChange }) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const price = formatPrice(idea.price, i18n.resolvedLanguage);
    const counts = idea.interestCounts || { invest: 0, buy: 0 };
    const isOwn = user && idea.owner && (idea.owner._id || idea.owner) === user._id;

    return (
        <article className="card idea-card">
            {idea.image && (
                <Link to={`/idea/${idea._id}`} className="idea-cover" tabIndex={-1} aria-hidden="true">
                    <img src={imageSrc(idea.image)} alt="" loading="lazy" />
                </Link>
            )}

            <div className="idea-card-top">
                <span className="chip">{t(`categories.${idea.category || "other"}`)}</span>
                {idea.sold ? (
                    <span className="chip chip-sold">{t("offers.sold")}</span>
                ) : (
                    price && <span className="price">{price}</span>
                )}
                {user && !isOwn && !hideFavorite && <FavoriteButton idea={idea} onChange={onFavoriteChange} />}
            </div>

            <h3>
                <Link to={`/idea/${idea._id}`}>{idea.title}</Link>
            </h3>

            <p className="muted clamp">{idea.description}</p>

            <div className="idea-card-bottom">
                {showAuthor && (
                    <span className="muted small">
                        {t("ideas.by")}: {idea.owner?.name || idea.author || "—"}
                    </span>
                )}
                <span className="counters" title={`${t("idea.investors")} / ${t("idea.buyers")} / ${t("idea.views")}`}>
                    <span>💰 {counts.invest}</span>
                    <span>🤝 {counts.buy}</span>
                    <span>👁 {idea.views || 0}</span>
                </span>
            </div>
        </article>
    );
}

export default IdeaCard;

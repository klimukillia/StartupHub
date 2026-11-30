import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatPrice } from "../utils";

function IdeaCard({ idea, showAuthor = true }) {
    const { t, i18n } = useTranslation();
    const price = formatPrice(idea.price, i18n.resolvedLanguage);
    const counts = idea.interestCounts || { invest: 0, buy: 0 };

    return (
        <article className="card idea-card">
            <div className="idea-card-top">
                <span className="chip">{t(`categories.${idea.category || "other"}`)}</span>
                {price && <span className="price">{price}</span>}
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
                <span className="counters" title={`${t("idea.investors")} / ${t("idea.buyers")}`}>
                    <span>💰 {counts.invest}</span>
                    <span>🤝 {counts.buy}</span>
                </span>
            </div>
        </article>
    );
}

export default IdeaCard;

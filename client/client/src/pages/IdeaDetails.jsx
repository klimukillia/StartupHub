import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";
import { formatPrice } from "../utils";
import { imageSrc } from "../images";
import IdeaCard, { FavoriteButton } from "../components/IdeaCard";
import OfferDialog from "../components/OfferDialog";
import ReportButton from "../components/ReportButton";
import { Avatar } from "../components/ui";

// «Схожі ідеї» внизу сторінки
function SimilarIdeas({ id }) {
    const { t } = useTranslation();
    const [items, setItems] = useState([]);
    useEffect(() => {
        let active = true;
        api.get(`/ideas/${id}/similar`)
            .then((res) => active && setItems(res.data))
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [id]);
    if (items.length === 0) return null;
    return (
        <section>
            <h2>{t("idea.similar")}</h2>
            <div className="grid">
                {items.map((i) => (
                    <IdeaCard key={i._id} idea={i} />
                ))}
            </div>
        </section>
    );
}

// Перегляд зараховується один раз за сесію браузера
function recordView(id) {
    try {
        const key = `viewed:${id}`;
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
    } catch {
        /* приватний режим — просто рахуємо */
    }
    api.post(`/ideas/${id}/view`).catch(() => {});
}

function IdeaDetails() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [idea, setIdea] = useState(null);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState("");
    const [offerOpen, setOfferOpen] = useState(false);

    useEffect(() => {
        recordView(id);
    }, [id]);

    useEffect(() => {
        api.get(`/ideas/${id}`)
            .then((res) => setIdea(res.data))
            .catch((err) => {
                if (err.response?.status === 404) setNotFound(true);
                else setError(errorKey(err));
            });
    }, [id, user]);

    const isOwner = user && idea?.owner && idea.owner._id === user._id;
    const canManage = isOwner || user?.isAdmin;

    const toggleInterest = async (type) => {
        setError("");
        try {
            const res = await api.post(`/ideas/${id}/interest`, { type });
            setIdea(res.data);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    const deleteIdea = async () => {
        if (!window.confirm(t("idea.deleteConfirm"))) return;
        try {
            await api.delete(`/ideas/${id}`);
            navigate("/ideas");
        } catch (err) {
            setError(errorKey(err));
        }
    };

    const startChat = async (userId) => {
        try {
            const res = await api.post("/conversations", { userId, ideaId: id });
            navigate(`/messages/${res.data._id}`);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    if (notFound) {
        return (
            <div className="page narrow center-text">
                <h1>{t("idea.notFound")}</h1>
                <Link to="/ideas" className="btn btn-primary">
                    {t("idea.back")}
                </Link>
            </div>
        );
    }

    if (!idea) return error ? <p className="page error">{t(error)}</p> : <Loader />;

    const price = formatPrice(idea.price, i18n.resolvedLanguage);
    const investors = idea.interestedUsers.filter((u) => u.type === "invest");
    const buyers = idea.interestedUsers.filter((u) => u.type === "buy");

    return (
        <div className="page">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => navigate(-1)}>
                ← {t("idea.back")}
            </button>

            <div className="details-layout">
                <article className="card">
                    {idea.image && (
                        <img className="idea-hero" src={imageSrc(idea.image)} alt={idea.title} />
                    )}
                    <div className="idea-card-top">
                        <span className="chip">{t(`categories.${idea.category || "other"}`)}</span>
                        {idea.sold && <span className="chip chip-sold">{t("offers.sold")}</span>}
                        <span className="small muted">
                            👁 {idea.views || 0} · ♥ {idea.favoritesCount || 0}
                        </span>
                        {user && !isOwner && <FavoriteButton key={idea._id + String(idea.isFavorite)} idea={idea} />}
                    </div>
                    <h1 className="idea-title">{idea.title}</h1>
                    <p className="description">{idea.description}</p>

                    <dl className="meta">
                        <div>
                            <dt>{t("idea.author")}</dt>
                            <dd>
                                {idea.owner ? (
                                    <Link to={`/profile/${idea.owner._id}`} className="user-inline">
                                        <Avatar user={idea.owner} size={24} />
                                        {idea.owner.name}
                                    </Link>
                                ) : (
                                    idea.author || "—"
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt>{t("idea.created")}</dt>
                            <dd>{new Date(idea.createdAt).toLocaleDateString(i18n.resolvedLanguage)}</dd>
                        </div>
                        <div>
                            <dt>{t("idea.price")}</dt>
                            <dd>{price || t("idea.noPrice")}</dd>
                        </div>
                        <div>
                            <dt>{t("form.stage")}</dt>
                            <dd>
                                <span className={`stage stage-${idea.stage || "idea"}`}>{t(`stages.${idea.stage || "idea"}`)}</span>
                            </dd>
                        </div>
                        {idea.fundingGoal ? (
                            <div>
                                <dt>{t("form.fundingGoal")}</dt>
                                <dd>{formatPrice(idea.fundingGoal, i18n.resolvedLanguage)}</dd>
                            </div>
                        ) : null}
                    </dl>

                    {idea.team && (
                        <div className="idea-extra">
                            <h3>👥 {t("form.team")}</h3>
                            <p>{idea.team}</p>
                        </div>
                    )}
                    {idea.website && (
                        <p className="idea-extra">
                            🔗{" "}
                            <a href={idea.website} target="_blank" rel="noopener noreferrer nofollow">
                                {idea.website.replace(/^https?:\/\//, "")}
                            </a>
                        </p>
                    )}

                    {user && !isOwner && (
                        <div className="actions">
                            <ReportButton targetType="idea" targetId={idea._id} />
                        </div>
                    )}

                    {canManage && (
                        <div className="actions">
                            <Link to={`/edit-idea/${id}`} className="btn btn-success">
                                {t("idea.edit")}
                            </Link>
                            <button type="button" className="btn btn-danger" onClick={deleteIdea}>
                                {t("idea.delete")}
                            </button>
                        </div>
                    )}
                </article>

                <aside className="card">
                    <h2>{t("idea.interestTitle")}</h2>

                    <div className="interest-counts">
                        <div>
                            <strong>{idea.interestCounts.invest}</strong>
                            <span>{t("idea.investors")}</span>
                        </div>
                        <div>
                            <strong>{idea.interestCounts.buy}</strong>
                            <span>{t("idea.buyers")}</span>
                        </div>
                    </div>

                    {!user && (
                        <p className="muted">
                            <Link to="/login" state={{ from: `/idea/${id}` }}>
                                {t("nav.login")}
                            </Link>{" "}
                            — {t("idea.loginToInteract")}
                        </p>
                    )}

                    {user && isOwner && (
                        <p className="muted">
                            {t("idea.yourIdea")} · <Link to="/offers">{t("offers.incomingLink")}</Link>
                        </p>
                    )}

                    {user && !isOwner && (
                        <div className="interest-buttons">
                            {["invest", "buy"].map((type) => {
                                const active = idea.myInterests.includes(type);
                                return (
                                    <button
                                        key={type}
                                        type="button"
                                        className={`btn ${active ? "btn-primary" : "btn-outline"}`}
                                        aria-pressed={active}
                                        onClick={() => toggleInterest(type)}
                                    >
                                        {active ? "✓ " : ""}
                                        {t(`idea.${type}`)}
                                    </button>
                                );
                            })}
                            {idea.owner && (
                                <button type="button" className="btn btn-success" onClick={() => setOfferOpen(true)}>
                                    📝 {t("offers.make")}
                                </button>
                            )}
                            {idea.owner && (
                                <button type="button" className="btn btn-ghost" onClick={() => startChat(idea.owner._id)}>
                                    💬 {t("idea.messageAuthor")}
                                </button>
                            )}
                        </div>
                    )}

                    {error && <p className="error">{t(error)}</p>}

                    <h3>{t("idea.interested")}</h3>
                    {idea.interestedUsers.length === 0 ? (
                        <p className="muted">{t("idea.noInterested")}</p>
                    ) : (
                        [
                            ["investors", investors],
                            ["buyers", buyers]
                        ].map(
                            ([key, list]) =>
                                list.length > 0 && (
                                    <div key={key}>
                                        <p className="small muted">{t(`idea.${key}`)}</p>
                                        <ul className="user-list">
                                            {list.map((u) => (
                                                <li key={`${u._id}-${u.type}`}>
                                                    <Link to={`/profile/${u._id}`} className="user-inline">
                                                        <Avatar user={u} size={28} />
                                                        {u.name}
                                                    </Link>
                                                    {isOwner && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-small"
                                                            onClick={() => startChat(u._id)}
                                                        >
                                                            💬 {t("idea.message")}
                                                        </button>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )
                        )
                    )}
                </aside>
            </div>
            <SimilarIdeas id={idea._id} />
            {offerOpen && <OfferDialog idea={idea} onClose={() => setOfferOpen(false)} />}
        </div>
    );
}

export default IdeaDetails;

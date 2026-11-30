import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";
import { formatPrice } from "../utils";

function IdeaDetails() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [idea, setIdea] = useState(null);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState("");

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
                    <span className="chip">{t(`categories.${idea.category || "other"}`)}</span>
                    <h1 className="idea-title">{idea.title}</h1>
                    <p className="description">{idea.description}</p>

                    <dl className="meta">
                        <div>
                            <dt>{t("idea.author")}</dt>
                            <dd>
                                {idea.owner ? (
                                    <Link to={`/profile/${idea.owner._id}`}>{idea.owner.name}</Link>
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
                    </dl>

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

                    {user && isOwner && <p className="muted">{t("idea.yourIdea")}</p>}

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
                                                    <Link to={`/profile/${u._id}`}>{u.name}</Link>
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
        </div>
    );
}

export default IdeaDetails;

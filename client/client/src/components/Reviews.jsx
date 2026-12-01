import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import { Avatar, Stars } from "./ui";

// Відгуки про користувача + форма (лише для тих, хто з ним спілкувався або мав угоду)
function Reviews({ userId, onRating }) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [rating, setRating] = useState(0);
    const [text, setText] = useState("");
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        api.get(`/users/${userId}/reviews`)
            .then((res) => {
                if (!active) return;
                setData(res.data);
                onRating?.(res.data.rating);
                setRating(res.data.myReview?.rating || 0);
                setText(res.data.myReview?.text || "");
            })
            .catch(() => {});
        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId, user, reload]);

    const submit = async (e) => {
        e.preventDefault();
        if (!rating) return setError("reviews.pickRating");
        setError("");
        try {
            await api.post(`/users/${userId}/reviews`, { rating, text });
            setEditing(false);
            setReload((n) => n + 1);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    const remove = async () => {
        if (!window.confirm(t("reviews.confirmDelete"))) return;
        await api.delete(`/users/${userId}/reviews`).catch(() => {});
        setRating(0);
        setText("");
        setReload((n) => n + 1);
    };

    if (!data) return null;
    const isMe = user && user._id === userId;
    const showForm = data.canReview && (!data.myReview || editing);

    return (
        <section>
            <h2>
                ⭐ {t("reviews.title")} ({data.rating.count})
            </h2>

            {data.rating.count > 0 && (
                <p className="rating-summary">
                    <Stars value={data.rating.avg} size="1.3em" />
                    <strong>{data.rating.avg.toFixed(1)}</strong>
                    <span className="muted small">{t("reviews.count", { count: data.rating.count })}</span>
                </p>
            )}

            {showForm && (
                <form className="card form review-form" onSubmit={submit}>
                    <span>{data.myReview ? t("reviews.editYours") : t("reviews.leave")}</span>
                    <Stars value={rating} onChange={setRating} size="1.8em" label={t("reviews.rating")} />
                    <textarea
                        rows={3}
                        maxLength={1000}
                        placeholder={t("reviews.placeholder")}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                    />
                    {error && <p className="error small">{t(error)}</p>}
                    <div className="actions">
                        <button type="submit" className="btn btn-primary btn-small">
                            {t("reviews.submit")}
                        </button>
                        {editing && (
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(false)}>
                                {t("form.cancel")}
                            </button>
                        )}
                    </div>
                </form>
            )}

            {!isMe && user && !data.canReview && <p className="muted small">{t("reviews.notAllowed")}</p>}

            {data.items.length === 0 ? (
                <p className="muted">{t("reviews.empty")}</p>
            ) : (
                <ul className="review-list">
                    {data.items.map((r) => (
                        <li key={r._id} className="card">
                            <div className="review-head">
                                {r.author ? (
                                    <Link to={`/profile/${r.author._id}`} className="user-inline">
                                        <Avatar user={r.author} size={32} />
                                        {r.author.name}
                                    </Link>
                                ) : (
                                    <span className="muted">{t("messages.deletedUser")}</span>
                                )}
                                <Stars value={r.rating} />
                            </div>
                            {r.text && <p>{r.text}</p>}
                            <div className="review-foot tiny muted">
                                {new Date(r.updatedAt).toLocaleDateString(i18n.resolvedLanguage)}
                                {user && r.author?._id === user._id && (
                                    <>
                                        <button type="button" className="link-button tiny" onClick={() => setEditing(true)}>
                                            {t("idea.edit")}
                                        </button>
                                        <button type="button" className="link-button tiny" onClick={remove}>
                                            {t("idea.delete")}
                                        </button>
                                    </>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default Reviews;

import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import { LANGUAGES } from "../i18n";
import IdeaCard from "../components/IdeaCard";
import Loader from "../components/Loader";

function Profile() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const { user, setUser } = useAuth();
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [interests, setInterests] = useState([]);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({});
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const isMe = user && user._id === id;

    useEffect(() => {
        api.get(`/users/${id}`)
            .then((res) => setData(res.data))
            .catch((err) => setError(err.response?.status === 404 ? "common.notFound" : errorKey(err)));
    }, [id]);

    useEffect(() => {
        if (!isMe) return;
        api.get("/users/me/interests")
            .then((res) => setInterests(res.data))
            .catch(() => {});
    }, [isMe]);

    const startEdit = () => {
        setForm({ name: data.user.name, bio: data.user.bio, role: data.user.role, language: i18n.resolvedLanguage });
        setNotice("");
        setEditing(true);
    };

    const save = async (e) => {
        e.preventDefault();
        setError("");
        try {
            const res = await api.put("/users/me", form);
            setUser(res.data);
            setData({ ...data, user: res.data });
            i18n.changeLanguage(res.data.language);
            setEditing(false);
            setNotice("profile.saved");
        } catch (err) {
            setError(errorKey(err));
        }
    };

    const startChat = async () => {
        try {
            const res = await api.post("/conversations", { userId: id });
            navigate(`/messages/${res.data._id}`);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    if (!data) return error ? <p className="page error">{t(error)}</p> : <Loader />;

    const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });
    const profile = data.user;

    return (
        <div className="page">
            <section className="card profile-header">
                <div className="avatar" aria-hidden="true">
                    {profile.name.charAt(0).toUpperCase()}
                </div>

                {editing ? (
                    <form className="form grow" onSubmit={save}>
                        <label>
                            {t("auth.name")}
                            <input value={form.name} onChange={update("name")} required />
                        </label>
                        <label>
                            {t("profile.bio")}
                            <textarea value={form.bio} onChange={update("bio")} rows={4} maxLength={1000} />
                        </label>
                        <div className="form-row">
                            <label>
                                {t("profile.role")}
                                <select value={form.role} onChange={update("role")}>
                                    {["founder", "investor", "both"].map((r) => (
                                        <option key={r} value={r}>
                                            {t(`roles.${r}`)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                {t("profile.language")}
                                <select value={form.language} onChange={update("language")}>
                                    {LANGUAGES.map((l) => (
                                        <option key={l.code} value={l.code}>
                                            {l.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <div className="actions">
                            <button type="submit" className="btn btn-primary">
                                {t("profile.save")}
                            </button>
                            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
                                {t("profile.cancel")}
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="grow">
                        <h1>{profile.name}</h1>
                        <p className="muted small">
                            {t(`roles.${profile.role || "both"}`)} · {isMe && `${profile.email} · `}
                            {t("profile.since")} {new Date(profile.createdAt).toLocaleDateString(i18n.resolvedLanguage)}
                        </p>
                        <p>{profile.bio || <span className="muted">{t("profile.noBio")}</span>}</p>

                        <div className="actions">
                            {isMe && (
                                <button type="button" className="btn btn-outline" onClick={startEdit}>
                                    {t("profile.edit")}
                                </button>
                            )}
                            {user && !isMe && (
                                <button type="button" className="btn btn-primary" onClick={startChat}>
                                    💬 {t("profile.write")}
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </section>

            {notice && <p className="success">{t(notice)}</p>}
            {error && <p className="error">{t(error)}</p>}

            <h2>
                {t("profile.ideas")} ({data.ideas.length})
            </h2>
            {data.ideas.length === 0 ? (
                <p className="muted">{t("profile.noIdeas")}</p>
            ) : (
                <div className="grid">
                    {data.ideas.map((idea) => (
                        <IdeaCard key={idea._id} idea={idea} showAuthor={false} />
                    ))}
                </div>
            )}

            {isMe && (
                <>
                    <h2>{t("profile.interests")}</h2>
                    {interests.length === 0 ? (
                        <p className="muted">{t("profile.noInterests")}</p>
                    ) : (
                        <ul className="card user-list">
                            {interests.map((i) => (
                                <li key={i._id}>
                                    <Link to={`/idea/${i._id}`}>{i.title}</Link>
                                    <span className="small muted">
                                        {i.types.map((type) => t(`idea.${type === "invest" ? "investors" : "buyers"}`)).join(", ")}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </div>
    );
}

export default Profile;

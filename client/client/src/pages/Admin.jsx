import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";

const TABS = ["overview", "users", "ideas"];

function formatDate(value, lang) {
    return value ? new Date(value).toLocaleDateString(lang) : "—";
}

function Overview() {
    const { t } = useTranslation();
    const [stats, setStats] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        api.get("/admin/stats")
            .then((res) => setStats(res.data))
            .catch((err) => setError(errorKey(err)));
    }, []);

    if (error) return <p className="error">{t(error)}</p>;
    if (!stats) return <Loader />;

    const tiles = [
        ["users", stats.users, `+${stats.newUsers} ${t("admin.thisWeek")}`],
        ["ideas", stats.ideas, `+${stats.newIdeas} ${t("admin.thisWeek")}`],
        ["investInterests", stats.interests.invest],
        ["buyInterests", stats.interests.buy],
        ["conversations", stats.conversations],
        ["messages", stats.messages],
        ["admins", stats.admins],
        ["blocked", stats.blocked]
    ];
    const max = Math.max(1, ...stats.byCategory.map((c) => c.count));

    return (
        <>
            <div className="stat-tiles">
                {tiles.map(([key, value, sub]) => (
                    <div className="card stat-tile" key={key}>
                        <span className="muted small">{t(`admin.stats.${key}`)}</span>
                        <strong>{value}</strong>
                        {sub && <span className="tiny muted">{sub}</span>}
                    </div>
                ))}
            </div>

            <h2>{t("admin.byCategory")}</h2>
            <div className="card">
                {stats.byCategory.length === 0 && <p className="muted">{t("ideas.empty")}</p>}
                {stats.byCategory.map((c) => (
                    <div className="bar-row" key={c.category}>
                        <span>{t(`categories.${c.category}`)}</span>
                        <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${(c.count / max) * 100}%` }} />
                        </div>
                        <strong>{c.count}</strong>
                    </div>
                ))}
            </div>
        </>
    );
}

function UsersTab() {
    const { t, i18n } = useTranslation();
    const { user: me } = useAuth();
    const [users, setUsers] = useState(null);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    const load = useCallback(
        () =>
            api.get("/admin/users", { params: { search: search || undefined } })
                .then((res) => setUsers(res.data))
                .catch((err) => setError(errorKey(err))),
        [search]
    );

    useEffect(() => {
        const timer = setTimeout(load, 250);
        return () => clearTimeout(timer);
    }, [load]);

    const update = async (u, changes, confirmKey) => {
        if (confirmKey && !window.confirm(t(confirmKey, { name: u.name }))) return;
        setError("");
        try {
            const res = await api.patch(`/admin/users/${u._id}`, changes);
            setUsers((list) => list.map((x) => (x._id === u._id ? { ...x, ...res.data } : x)));
        } catch (err) {
            setError(errorKey(err));
        }
    };

    const remove = async (u) => {
        if (!window.confirm(t("admin.confirmDeleteUser", { name: u.name, count: u.ideasCount }))) return;
        setError("");
        try {
            await api.delete(`/admin/users/${u._id}`);
            setUsers((list) => list.filter((x) => x._id !== u._id));
        } catch (err) {
            setError(errorKey(err));
        }
    };

    return (
        <>
            <input
                type="search"
                className="admin-search"
                placeholder={t("admin.searchUsers")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
            {error && <p className="error">{t(error)}</p>}
            {!users ? (
                <Loader />
            ) : (
                <div className="table-wrap card">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>{t("auth.name")}</th>
                                <th>{t("auth.email")}</th>
                                <th>{t("profile.role")}</th>
                                <th>{t("profile.ideas")}</th>
                                <th>{t("admin.registered")}</th>
                                <th>{t("admin.status")}</th>
                                <th>{t("admin.actions")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => {
                                const isMe = u._id === me._id;
                                return (
                                    <tr key={u._id} className={u.blocked ? "row-blocked" : ""}>
                                        <td data-label={t("auth.name")}>
                                            <Link to={`/profile/${u._id}`}>{u.name || "—"}</Link>
                                        </td>
                                        <td data-label={t("auth.email")}>{u.email}</td>
                                        <td data-label={t("profile.role")}>{t(`roles.${u.role || "both"}`)}</td>
                                        <td data-label={t("profile.ideas")}>{u.ideasCount}</td>
                                        <td data-label={t("admin.registered")}>{formatDate(u.createdAt, i18n.resolvedLanguage)}</td>
                                        <td data-label={t("admin.status")}>
                                            {u.isAdmin && <span className="chip chip-admin">{t("admin.adminBadge")}</span>}
                                            {u.blocked ? (
                                                <span className="chip chip-danger">{t("admin.blockedBadge")}</span>
                                            ) : (
                                                !u.isAdmin && <span className="chip chip-ok">{t("admin.activeBadge")}</span>
                                            )}
                                        </td>
                                        <td data-label={t("admin.actions")}>
                                            {isMe ? (
                                                <span className="muted small">{t("admin.you")}</span>
                                            ) : (
                                                <div className="row-actions">
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-small"
                                                        onClick={() =>
                                                            update(
                                                                u,
                                                                { blocked: !u.blocked },
                                                                u.blocked ? null : "admin.confirmBlock"
                                                            )
                                                        }
                                                    >
                                                        {u.blocked ? t("admin.unblock") : t("admin.block")}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-small"
                                                        onClick={() =>
                                                            update(
                                                                u,
                                                                { isAdmin: !u.isAdmin },
                                                                u.isAdmin ? "admin.confirmRemoveAdmin" : "admin.confirmMakeAdmin"
                                                            )
                                                        }
                                                    >
                                                        {u.isAdmin ? t("admin.removeAdmin") : t("admin.makeAdmin")}
                                                    </button>
                                                    <button type="button" className="btn btn-danger btn-small" onClick={() => remove(u)}>
                                                        {t("idea.delete")}
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {users.length === 0 && <p className="muted pad">{t("admin.nothingFound")}</p>}
                </div>
            )}
        </>
    );
}

function IdeasTab() {
    const { t, i18n } = useTranslation();
    const [ideas, setIdeas] = useState(null);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            api.get("/admin/ideas", { params: { search: search || undefined } })
                .then((res) => setIdeas(res.data))
                .catch((err) => setError(errorKey(err)));
        }, 250);
        return () => clearTimeout(timer);
    }, [search]);

    const remove = async (idea) => {
        if (!window.confirm(t("admin.confirmDeleteIdea", { title: idea.title }))) return;
        setError("");
        try {
            await api.delete(`/admin/ideas/${idea._id}`);
            setIdeas((list) => list.filter((x) => x._id !== idea._id));
        } catch (err) {
            setError(errorKey(err));
        }
    };

    return (
        <>
            <input
                type="search"
                className="admin-search"
                placeholder={t("ideas.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
            {error && <p className="error">{t(error)}</p>}
            {!ideas ? (
                <Loader />
            ) : (
                <div className="table-wrap card">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>{t("form.title")}</th>
                                <th>{t("idea.author")}</th>
                                <th>{t("form.category")}</th>
                                <th>💰 / 🤝</th>
                                <th>{t("idea.created")}</th>
                                <th>{t("admin.actions")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ideas.map((idea) => (
                                <tr key={idea._id}>
                                    <td data-label={t("form.title")}>
                                        <Link to={`/idea/${idea._id}`}>{idea.title}</Link>
                                    </td>
                                    <td data-label={t("idea.author")}>
                                        {idea.owner ? (
                                            <Link to={`/profile/${idea.owner._id}`}>{idea.owner.name}</Link>
                                        ) : (
                                            idea.author || "—"
                                        )}
                                    </td>
                                    <td data-label={t("form.category")}>{t(`categories.${idea.category || "other"}`)}</td>
                                    <td data-label="💰 / 🤝">
                                        {idea.interestCounts.invest} / {idea.interestCounts.buy}
                                    </td>
                                    <td data-label={t("idea.created")}>{formatDate(idea.createdAt, i18n.resolvedLanguage)}</td>
                                    <td data-label={t("admin.actions")}>
                                        <div className="row-actions">
                                            <Link to={`/edit-idea/${idea._id}`} className="btn btn-ghost btn-small">
                                                {t("idea.edit")}
                                            </Link>
                                            <button type="button" className="btn btn-danger btn-small" onClick={() => remove(idea)}>
                                                {t("idea.delete")}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {ideas.length === 0 && <p className="muted pad">{t("admin.nothingFound")}</p>}
                </div>
            )}
        </>
    );
}

function Admin() {
    const { t } = useTranslation();
    const [tab, setTab] = useState(() => {
        try {
            return TABS.includes(sessionStorage.getItem("adminTab")) ? sessionStorage.getItem("adminTab") : "overview";
        } catch {
            return "overview";
        }
    });

    const selectTab = (value) => {
        setTab(value);
        try {
            sessionStorage.setItem("adminTab", value);
        } catch {
            // ignore
        }
    };

    return (
        <div className="page wide">
            <h1>🛡️ {t("admin.title")}</h1>

            <div className="tabs" role="tablist">
                {TABS.map((key) => (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={tab === key}
                        className={tab === key ? "active" : ""}
                        onClick={() => selectTab(key)}
                    >
                        {t(`admin.tabs.${key}`)}
                    </button>
                ))}
            </div>

            {tab === "overview" && <Overview />}
            {tab === "users" && <UsersTab />}
            {tab === "ideas" && <IdeasTab />}
        </div>
    );
}

export default Admin;

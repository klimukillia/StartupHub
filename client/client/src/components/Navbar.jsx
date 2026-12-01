import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { LANGUAGES } from "../i18n";
import api from "../api";
import TabBar from "./TabBar";
import NotificationBell from "./NotificationBell";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { disablePush } from "../push";
import { currentTheme, setTheme } from "../theme";

function ThemeToggle() {
    const { t } = useTranslation();
    const [theme, setLocal] = useState(currentTheme);
    const next = theme === "dark" ? "light" : "dark";
    return (
        <button
            type="button"
            className="theme-toggle"
            aria-label={t(`theme.${next}`)}
            title={t(`theme.${next}`)}
            onClick={() => setLocal(setTheme(next))}
        >
            {theme === "dark" ? "☀️" : "🌙"}
        </button>
    );
}

function LanguageSwitcher() {
    const { i18n } = useTranslation();
    const { user, setUser } = useAuth();

    const change = (code) => {
        i18n.changeLanguage(code);
        if (user) {
            api.put("/users/me", { language: code })
                .then((res) => setUser(res.data))
                .catch(() => {});
        }
    };

    return (
        <div className="lang-switch" role="group" aria-label="Language">
            {LANGUAGES.map((l) => (
                <button
                    key={l.code}
                    type="button"
                    className={i18n.resolvedLanguage === l.code ? "active" : ""}
                    onClick={() => change(l.code)}
                >
                    {l.label}
                </button>
            ))}
        </div>
    );
}

function Navbar() {
    const { t } = useTranslation();
    const { user, logout } = useAuth();
    const { connected } = useSocket();
    const navigate = useNavigate();
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [unread, setUnread] = useState(0);

    // Закриваємо мобільне меню при переході на іншу сторінку
    const [prevPath, setPrevPath] = useState(location.pathname);
    if (prevPath !== location.pathname) {
        setPrevPath(location.pathname);
        setOpen(false);
    }

    // Лічильник непрочитаних повідомлень: оновлюється за подіями сокета,
    // а без з'єднання — раз на 30 секунд
    const [unreadTick, setUnreadTick] = useState(0);
    const refreshUnread = () => setUnreadTick((n) => n + 1);
    useEffect(() => {
        if (!user) return;
        let active = true;
        const load = () =>
            api.get("/conversations/unread")
                .then((res) => active && setUnread(res.data.count))
                .catch(() => {});
        load();
        const timer = connected ? null : setInterval(load, 30000);
        return () => {
            active = false;
            if (timer) clearInterval(timer);
        };
    }, [user, location.pathname, connected, unreadTick]);

    useSocketEvent("message:new", ({ message }) => message.sender !== user?._id && refreshUnread());
    useSocketEvent("conversation:read", refreshUnread);

    const handleLogout = async () => {
        // на цьому пристрої більше не надсилаємо push для цього акаунта
        await disablePush().catch(() => {});
        logout();
        navigate("/");
    };

    return (
        <>
            <header className="navbar">
                <div className="navbar-inner">
                    <Link to="/" className="logo">
                        Startup<span>Hub</span>
                    </Link>

                    {user && <NotificationBell />}

                    <button
                        type="button"
                        className="burger"
                        aria-label={t("nav.menu")}
                        aria-expanded={open}
                        onClick={() => setOpen((v) => !v)}
                    >
                        ☰
                    </button>

                    <nav className={`nav-links ${open ? "open" : ""}`}>
                        <NavLink to="/ideas" className="tab-dup">{t("nav.ideas")}</NavLink>

                        {user ? (
                            <>
                                <NavLink to="/create-idea" className="tab-dup">{t("nav.create")}</NavLink>
                                <NavLink to="/messages" className="tab-dup">
                                    {t("nav.messages")}
                                    {unread > 0 && <span className="badge">{unread}</span>}
                                </NavLink>
                                <NavLink to="/offers">{t("nav.offers")}</NavLink>
                                <NavLink to={`/profile/${user._id}`} className="tab-dup">{t("nav.profile")}</NavLink>
                                {user.isAdmin && (
                                    <NavLink to="/admin" className="nav-admin">
                                        🛡️ {t("nav.admin")}
                                    </NavLink>
                                )}
                                <button type="button" className="link-button" onClick={handleLogout}>
                                    {t("nav.logout")}
                                </button>
                            </>
                        ) : (
                            <>
                                <NavLink to="/login" className="tab-dup">{t("nav.login")}</NavLink>
                                <NavLink to="/register" className="nav-cta tab-dup">
                                    {t("nav.register")}
                                </NavLink>
                            </>
                        )}

                        <LanguageSwitcher />
                        <ThemeToggle />
                    </nav>
                </div>
            </header>
            <TabBar user={user} unread={unread} />
        </>
    );
}

export default Navbar;

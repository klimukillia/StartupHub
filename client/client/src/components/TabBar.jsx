import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

// Нижня панель навігації — показується лише на телефонах (див. index.css)
const icons = {
    ideas: (
        <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" />
    ),
    create: <path d="M12 5v14M5 12h14" />,
    messages: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
    profile: (
        <>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
        </>
    ),
    login: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
    register: (
        <>
            <circle cx="9" cy="8" r="4" />
            <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
        </>
    )
};

function Icon({ name }) {
    return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {icons[name]}
        </svg>
    );
}

function Tab({ to, icon, label, badge, primary }) {
    return (
        <NavLink to={to} className={primary ? "tab tab-primary" : "tab"}>
            <span className="tab-icon">
                <Icon name={icon} />
                {badge > 0 && <span className="tab-badge">{badge > 99 ? "99+" : badge}</span>}
            </span>
            <span className="tab-label">{label}</span>
        </NavLink>
    );
}

function TabBar({ user, unread }) {
    const { t } = useTranslation();

    return (
        <nav className="tabbar" aria-label={t("nav.menu")}>
            <Tab to="/ideas" icon="ideas" label={t("nav.ideas")} />
            {user ? (
                <>
                    <Tab to="/create-idea" icon="create" label={t("nav.createShort")} primary />
                    <Tab to="/messages" icon="messages" label={t("nav.messages")} badge={unread} />
                    <Tab to={`/profile/${user._id}`} icon="profile" label={t("nav.profile")} />
                </>
            ) : (
                <>
                    <Tab to="/login" icon="login" label={t("nav.login")} />
                    <Tab to="/register" icon="register" label={t("nav.register")} />
                </>
            )}
        </nav>
    );
}

export default TabBar;

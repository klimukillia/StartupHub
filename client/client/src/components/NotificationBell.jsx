import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { disablePush, enablePush, getPushState, showLocalNotification } from "../push";

const FALLBACK_POLL = 60000;

function linkOf(n) {
    if (n.type === "message") return `/messages/${n.conversation}`;
    if (n.type === "offer_new") return "/offers";
    if (n.type === "offer_accepted" || n.type === "offer_rejected") return "/offers?box=outgoing";
    if (n.type === "review") return `/profile/${n.user}`;
    return `/idea/${n.idea?._id}`;
}
const ICONS = {
    interest_invest: "💰",
    interest_buy: "🤝",
    message: "💬",
    offer_new: "📝",
    offer_accepted: "✅",
    offer_rejected: "❌",
    review: "⭐",
    new_idea: "💡"
};
const iconOf = (n) => ICONS[n.type] || "🔔";

function timeAgo(date, lang) {
    const diff = (new Date(date) - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
    const units = [
        ["day", 86400],
        ["hour", 3600],
        ["minute", 60]
    ];
    for (const [unit, sec] of units) {
        if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), unit);
    }
    return rtf.format(0, "second");
}

// Текст сповіщення без імені автора (ім'я виводиться окремо жирним)
function useDescribe() {
    const { t } = useTranslation();
    return (n) => {
        const title = n.idea?.title || "…";
        if (n.type === "interest_invest") return t("notifications.invest", { title });
        if (n.type === "interest_buy") return t("notifications.buy", { title });
        if (n.type.startsWith("offer_")) return t(`notifications.${n.type}`, { title });
        if (n.type === "review") return n.text ? t("notifications.reviewText", { text: n.text }) : t("notifications.review");
        if (n.type === "new_idea") return t("notifications.new_idea", { title });
        return n.count > 1 ? t("notifications.messages", { count: n.count, text: n.text }) : n.text;
    };
}

function NotificationBell() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const describe = useDescribe();
    const { connected } = useSocket();
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const [toast, setToast] = useState(null);
    const [push, setPush] = useState("unsupported");
    const [pushBusy, setPushBusy] = useState(false);
    const rootRef = useRef(null);
    const toastTimer = useRef(null);

    const load = useCallback(
        () =>
            api.get("/notifications")
                .then((res) => {
                    setItems(res.data.items);
                    setUnread(res.data.unread);
                })
                .catch(() => {}),
        []
    );

    useEffect(() => {
        load();
        getPushState().then(setPush).catch(() => {});
        const timer = connected ? null : setInterval(load, FALLBACK_POLL);
        return () => timer && clearInterval(timer);
    }, [load, connected]);

    // Нове сповіщення в реальному часі
    useSocketEvent("notification:new", (n) => {
        const before = items.find((i) => i._id === n._id);
        setItems((prev) => [n, ...prev.filter((i) => i._id !== n._id)].slice(0, 50));
        if (!before || before.read) setUnread((u) => u + 1);

        const name = n.actor?.name || "StartupHub";
        // Відкрита сторінка цього ж чату — не відволікаємо
        if (n.type === "message" && window.location.pathname === `/messages/${n.conversation}`) return;

        if (document.hidden) {
            showLocalNotification({ title: name, body: describe(n), url: linkOf(n), tag: `${n.type}:${n._id}` });
        } else {
            setToast({ ...n, name });
            clearTimeout(toastTimer.current);
            toastTimer.current = setTimeout(() => setToast(null), 5000);
        }
    });

    // Діалог прочитано (на цьому чи іншому пристрої)
    useSocketEvent("notification:read", ({ conversation }) => {
        const affected = items.filter((i) => !i.read && i.conversation === conversation).length;
        if (!affected) return;
        setItems((prev) => prev.map((i) => (i.conversation === conversation ? { ...i, read: true } : i)));
        setUnread((u) => Math.max(0, u - affected));
    });

    // Закриття списку кліком поза ним або клавішею Esc
    useEffect(() => {
        if (!open) return;
        const onClick = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("pointerdown", onClick);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onClick);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    useEffect(() => () => clearTimeout(toastTimer.current), []);

    const openItem = (n) => {
        setOpen(false);
        setToast(null);
        if (!n.read) {
            api.post(`/notifications/${n._id}/read`).catch(() => {});
            setItems((prev) => prev.map((i) => (i._id === n._id ? { ...i, read: true } : i)));
            setUnread((u) => Math.max(0, u - 1));
        }
        navigate(linkOf(n));
    };

    const readAll = () => {
        api.post("/notifications/read-all").catch(() => {});
        setItems((prev) => prev.map((i) => ({ ...i, read: true })));
        setUnread(0);
    };

    const togglePush = async () => {
        setPushBusy(true);
        try {
            setPush(push === "on" ? await disablePush() : await enablePush());
        } catch {
            setPush(await getPushState().catch(() => "off"));
        } finally {
            setPushBusy(false);
        }
    };

    return (
        <div className="bell" ref={rootRef}>
            <button
                type="button"
                className="bell-button"
                aria-label={t("notifications.title")}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
            >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unread > 0 && <span className="tab-badge bell-badge">{unread > 99 ? "99+" : unread}</span>}
            </button>

            {open && (
                <div className="bell-panel" role="dialog" aria-label={t("notifications.title")}>
                    <div className="bell-head">
                        <strong>{t("notifications.title")}</strong>
                        {unread > 0 && (
                            <button type="button" className="link-button small" onClick={readAll}>
                                {t("notifications.readAll")}
                            </button>
                        )}
                    </div>

                    {items.length === 0 ? (
                        <p className="muted pad small">{t("notifications.empty")}</p>
                    ) : (
                        <ul className="bell-list">
                            {items.map((n) => (
                                <li key={n._id}>
                                    <button type="button" className={n.read ? "" : "unread"} onClick={() => openItem(n)}>
                                        <span className="bell-icon" aria-hidden="true">{iconOf(n)}</span>
                                        <span className="bell-text">
                                            <span className="clamp-2">
                                                <strong>{n.actor?.name || t("messages.deletedUser")}</strong>{" "}
                                                {describe(n)}
                                            </span>
                                            <span className="tiny muted">{timeAgo(n.updatedAt, i18n.resolvedLanguage)}</span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {push !== "unsupported" && (
                        <div className="bell-foot">
                            {push === "denied" ? (
                                <span className="tiny muted">{t("notifications.pushDenied")}</span>
                            ) : (
                                <button type="button" className="btn btn-small btn-outline" disabled={pushBusy} onClick={togglePush}>
                                    {push === "on" ? t("notifications.pushOff") : t("notifications.pushOn")}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}

            {toast && !open && (
                <button type="button" className="toast" onClick={() => openItem(toast)}>
                    <span className="bell-icon" aria-hidden="true">{iconOf(toast)}</span>
                    <span className="bell-text">
                        <strong>{toast.name}</strong>
                        <span className="small clamp-2">{describe(toast)}</span>
                    </span>
                </button>
            )}
        </div>
    );
}

export default NotificationBell;

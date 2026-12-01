import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { formatSize, imageSrc, uploadAttachment } from "../images";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";

// Повідомлення приходять миттєво через Socket.IO.
// Якщо з'єднання немає — запасний варіант: періодичне оновлення з сервера.
const FALLBACK_POLL = 10000;
const TYPING_IDLE = 2500; // через скільки мс без натискань вважаємо, що користувач перестав друкувати

function OnlineDot({ online }) {
    return <span className={`online-dot ${online ? "on" : ""}`} aria-hidden="true" />;
}

function ConversationList({ conversations, activeId, onlineUsers, typingIn }) {
    const { t, i18n } = useTranslation();

    if (conversations.length === 0) {
        return <p className="muted pad">{t("messages.empty")}</p>;
    }

    return (
        <ul className="conversation-list">
            {conversations.map((c) => (
                <li key={c._id}>
                    <Link to={`/messages/${c._id}`} className={c._id === activeId ? "active" : ""}>
                        <div className="conv-top">
                            <strong className="conv-name">
                                {c.other && <OnlineDot online={onlineUsers.has(c.other._id)} />}
                                {c.other?.name || t("messages.deletedUser")}
                            </strong>
                            {c.unread > 0 && <span className="badge">{c.unread}</span>}
                        </div>
                        {c.idea && <span className="small accent">💡 {c.idea.title}</span>}
                        {typingIn.has(c._id) ? (
                            <span className="small typing-text">{t("messages.typing")}</span>
                        ) : (
                            <span className="small muted clamp-1">{c.lastMessage || "…"}</span>
                        )}
                        <span className="tiny muted">
                            {new Date(c.lastMessageAt).toLocaleString(i18n.resolvedLanguage, {
                                dateStyle: "short",
                                timeStyle: "short"
                            })}
                        </span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function Chat({ conversationId, typing, onlineUsers }) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const { socket, connected } = useSocket();
    const [chat, setChat] = useState(null);
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    const bottomRef = useRef(null);
    const lastCount = useRef(0);
    const typingTimer = useRef(null);
    const isTyping = useRef(false);

    // Завантаження діалогу; без сокета — періодичне оновлення
    useEffect(() => {
        let active = true;
        const load = () =>
            api.get(`/conversations/${conversationId}`)
                .then((res) => active && setChat(res.data))
                .catch((err) => active && setError(errorKey(err)));
        load();
        const timer = connected ? null : setInterval(load, FALLBACK_POLL);
        return () => {
            active = false;
            if (timer) clearInterval(timer);
        };
    }, [conversationId, connected]);

    // Нове повідомлення в цьому діалозі — додаємо і позначаємо прочитаним
    useSocketEvent("message:new", ({ conversationId: cid, message }) => {
        if (cid !== conversationId) return;
        setChat((prev) =>
            prev && !prev.messages.some((m) => m._id === message._id)
                ? { ...prev, messages: [...prev.messages, message] }
                : prev
        );
        if (message.sender !== user._id) api.post(`/conversations/${conversationId}/read`).catch(() => {});
    });

    // Прокрутка донизу лише коли з'явилися нові повідомлення
    useEffect(() => {
        const count = chat?.messages.length || 0;
        if (count !== lastCount.current) {
            lastCount.current = count;
            bottomRef.current?.scrollIntoView({ block: "end" });
        }
    }, [chat]);

    const setTyping = (value) => {
        if (!socket || isTyping.current === value) return;
        isTyping.current = value;
        socket.emit("typing", { conversationId, typing: value });
    };

    // Повідомляємо співрозмовнику «друкує…», поки користувач набирає текст
    const handleChange = (e) => {
        setText(e.target.value);
        setTyping(e.target.value.length > 0);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), TYPING_IDLE);
    };

    // Вийшли з чату — більше не друкуємо
    useEffect(
        () => () => {
            clearTimeout(typingTimer.current);
            if (isTyping.current && socket) socket.emit("typing", { conversationId, typing: false });
        },
        [socket, conversationId]
    );

    const append = (message) =>
        setChat((prev) =>
            prev.messages.some((m) => m._id === message._id) ? prev : { ...prev, messages: [...prev.messages, message] }
        );

    const send = async (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) return;
        setText("");
        clearTimeout(typingTimer.current);
        setTyping(false);
        try {
            const res = await api.post(`/conversations/${conversationId}/messages`, { text: value });
            append(res.data);
        } catch (err) {
            setText(value);
            setError(errorKey(err));
        }
    };

    // Вкладення: фото або PDF — надсилається окремим повідомленням разом із набраним текстом
    const fileRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const attach = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setError("");
        setUploading(true);
        try {
            const uploaded = await uploadAttachment(file);
            const value = text.trim();
            const res = await api.post(`/conversations/${conversationId}/messages`, {
                text: value,
                attachment: uploaded._id
            });
            setText("");
            append(res.data);
        } catch (err) {
            setError(err.code ? `errors.${err.code}` : errorKey(err));
        } finally {
            setUploading(false);
        }
    };

    // Співрозмовник прочитав — позначаємо наші повідомлення ✓✓
    useSocketEvent("messages:read", ({ conversationId: cid }) => {
        if (cid !== conversationId) return;
        setChat((prev) =>
            prev
                ? { ...prev, messages: prev.messages.map((m) => (m.sender === user._id ? { ...m, readByOther: true } : m)) }
                : prev
        );
    });

    if (error && !chat) return <p className="error pad">{t(error)}</p>;
    if (!chat) return <p className="muted pad">{t("common.loading")}</p>;

    const otherOnline = chat.other && onlineUsers.has(chat.other._id);

    return (
        <div className="chat">
            <div className="chat-header">
                <Link to="/messages" className="back-link" aria-label={t("idea.back")}>
                    ←
                </Link>
                <div>
                    {chat.other ? (
                        <Link to={`/profile/${chat.other._id}`}>
                            <strong>{chat.other.name}</strong>
                        </Link>
                    ) : (
                        <strong>{t("messages.deletedUser")}</strong>
                    )}
                    {chat.other && (
                        <div className={`small presence ${typing ? "typing-text" : otherOnline ? "is-online" : "muted"}`}>
                            {typing ? (
                                t("messages.typing")
                            ) : (
                                <>
                                    <OnlineDot online={otherOnline} />
                                    {otherOnline ? t("messages.online") : t("messages.offline")}
                                </>
                            )}
                        </div>
                    )}
                    {chat.idea && (
                        <div className="small muted">
                            {t("messages.about")}: <Link to={`/idea/${chat.idea._id}`}>{chat.idea.title}</Link>
                        </div>
                    )}
                </div>
            </div>

            <div className="chat-messages">
                {chat.messages.length === 0 && <p className="muted center-text">{t("messages.noMessages")}</p>}
                {chat.messages.map((m) => (
                    <div key={m._id} className={`bubble ${m.sender === user._id ? "mine" : ""}`}>
                        {m.attachment?.kind === "image" && (
                            <a href={imageSrc(m.attachment.url)} target="_blank" rel="noopener noreferrer" className="bubble-image">
                                <img src={imageSrc(m.attachment.url)} alt={t("messages.photo")} loading="lazy" />
                            </a>
                        )}
                        {m.attachment?.kind === "file" && (
                            <a href={imageSrc(m.attachment.url)} target="_blank" rel="noopener noreferrer" className="bubble-file">
                                <span aria-hidden="true">📄</span>
                                <span>
                                    <strong>{m.attachment.name || "PDF"}</strong>
                                    <span className="tiny"> · {formatSize(m.attachment.size || 0)}</span>
                                </span>
                            </a>
                        )}
                        {m.text && <p>{m.text}</p>}
                        <span className="tiny bubble-meta">
                            {new Date(m.createdAt).toLocaleTimeString(i18n.resolvedLanguage, {
                                hour: "2-digit",
                                minute: "2-digit"
                            })}
                            {m.sender === user._id && (
                                <span
                                    className={`ticks ${m.readByOther ? "read" : ""}`}
                                    title={m.readByOther ? t("messages.read") : t("messages.delivered")}
                                    aria-label={m.readByOther ? t("messages.read") : t("messages.delivered")}
                                >
                                    {m.readByOther ? "✓✓" : "✓"}
                                </span>
                            )}
                        </span>
                    </div>
                ))}
                {typing && (
                    <div className="bubble typing-bubble" aria-label={t("messages.typing")}>
                        <span />
                        <span />
                        <span />
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {error && <p className="error pad">{t(error)}</p>}

            <form className="chat-input" onSubmit={send}>
                <button
                    type="button"
                    className="btn btn-ghost attach-button"
                    aria-label={t("messages.attach")}
                    title={t("messages.attach")}
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                >
                    {uploading ? "⏳" : "📎"}
                </button>
                <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={attach} />
                <input
                    value={text}
                    onChange={handleChange}
                    placeholder={t("messages.placeholder")}
                    maxLength={2000}
                    aria-label={t("messages.placeholder")}
                />
                <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
                    {t("messages.send")}
                </button>
            </form>
        </div>
    );
}

function Messages() {
    const { id } = useParams();
    const { t } = useTranslation();
    const { user } = useAuth();
    const { connected, onlineUsers } = useSocket();
    const [conversations, setConversations] = useState([]);
    const [reload, setReload] = useState(0);
    const [typingIn, setTypingIn] = useState(() => new Set()); // id діалогів, де співрозмовник друкує
    const typingTimers = useRef({});

    useEffect(() => {
        let active = true;
        const load = () =>
            api.get("/conversations")
                .then((res) => active && setConversations(res.data))
                .catch(() => {});
        load();
        const timer = connected ? null : setInterval(load, FALLBACK_POLL);
        return () => {
            active = false;
            if (timer) clearInterval(timer);
        };
    }, [id, reload, connected]);

    const stopTyping = (conversationId) => {
        clearTimeout(typingTimers.current[conversationId]);
        setTypingIn((prev) => {
            if (!prev.has(conversationId)) return prev;
            const next = new Set(prev);
            next.delete(conversationId);
            return next;
        });
    };

    // Нове повідомлення — піднімаємо діалог нагору і оновлюємо лічильник
    useSocketEvent("message:new", ({ conversationId, message, lastMessage, lastMessageAt }) => {
        stopTyping(conversationId);
        if (!conversations.some((c) => c._id === conversationId)) {
            setReload((n) => n + 1); // новий діалог — завантажуємо список заново
            return;
        }
        const incoming = message.sender !== user._id && conversationId !== id;
        setConversations((prev) => {
            const existing = prev.find((c) => c._id === conversationId);
            if (!existing) return prev;
            const updated = {
                ...existing,
                lastMessage,
                lastMessageAt,
                unread: incoming ? existing.unread + 1 : existing.unread
            };
            return [updated, ...prev.filter((c) => c._id !== conversationId)];
        });
    });

    useSocketEvent("conversation:read", ({ conversationId }) =>
        setConversations((prev) => prev.map((c) => (c._id === conversationId ? { ...c, unread: 0 } : c)))
    );


    useSocketEvent("typing", ({ conversationId, typing }) => {
        if (!typing) return stopTyping(conversationId);
        setTypingIn((prev) => new Set(prev).add(conversationId));
        // страховка: якщо подія «перестав друкувати» загубилася
        clearTimeout(typingTimers.current[conversationId]);
        typingTimers.current[conversationId] = setTimeout(() => stopTyping(conversationId), 6000);
    });

    // Відкритий діалог вважаємо прочитаним у списку
    const visible = conversations.map((c) => (c._id === id && c.unread ? { ...c, unread: 0 } : c));

    return (
        <div className="page wide">
            <h1 className="hide-mobile-when-chat">{t("messages.title")}</h1>
            <div className={`messenger card ${id ? "has-chat" : ""}`}>
                <aside className="messenger-list">
                    <ConversationList
                        conversations={visible}
                        activeId={id}
                        onlineUsers={onlineUsers}
                        typingIn={typingIn}
                    />
                </aside>
                <section className="messenger-chat">
                    {id ? (
                        <Chat key={id} conversationId={id} typing={typingIn.has(id)} onlineUsers={onlineUsers} />
                    ) : (
                        <p className="muted pad center-text">{t("messages.select")}</p>
                    )}
                </section>
            </div>
        </div>
    );
}

export default Messages;

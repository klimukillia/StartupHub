import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

// Адреса Socket.IO: за замовчуванням той самий сайт (Vite проксує /socket.io на backend).
// Якщо backend розміщено окремо — береться з VITE_SOCKET_URL або з VITE_API_URL.
function socketUrl() {
    if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
    const api = import.meta.env.VITE_API_URL;
    return api && /^https?:\/\//.test(api) ? new URL(api).origin : undefined;
}

const SocketContext = createContext({ socket: null, connected: false, onlineUsers: new Set() });

export function SocketProvider({ children }) {
    const { user } = useAuth();
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const [onlineUsers, setOnlineUsers] = useState(() => new Set());
    const userId = user?._id;

    useEffect(() => {
        if (!userId) return;
        const s = io(socketUrl(), {
            auth: (cb) => cb({ token: localStorage.getItem("token") }),
            transports: ["websocket", "polling"]
        });

        s.on("connect", () => setConnected(true));
        s.on("disconnect", () => setConnected(false));
        s.on("presence:list", (ids) => setOnlineUsers(new Set(ids)));
        s.on("presence", ({ userId: id, online }) =>
            setOnlineUsers((prev) => {
                const next = new Set(prev);
                if (online) next.add(id);
                else next.delete(id);
                return next;
            })
        );

        // eslint-disable-next-line react-hooks/set-state-in-effect -- підключення до зовнішньої системи
        setSocket(s);
        return () => {
            s.disconnect();
            setSocket(null);
            setConnected(false);
            setOnlineUsers(new Set());
        };
    }, [userId]);

    return (
        <SocketContext.Provider value={{ socket: userId ? socket : null, connected, onlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocket() {
    return useContext(SocketContext);
}

// Підписка на подію сокета; обробник може змінюватися без перепідписки
// eslint-disable-next-line react-refresh/only-export-components
export function useSocketEvent(event, handler) {
    const { socket } = useSocket();
    const ref = useRef(handler);
    useEffect(() => {
        ref.current = handler;
    });
    useEffect(() => {
        if (!socket) return;
        const listener = (...args) => ref.current(...args);
        socket.on(event, listener);
        return () => socket.off(event, listener);
    }, [socket, event]);
}

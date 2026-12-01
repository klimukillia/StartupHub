import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../api";
import i18n from "../i18n";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("userEmail");
        setUser(null);
    }, []);

    // При старті відновлюємо сесію за збереженим токеном
    useEffect(() => {
        if (!localStorage.getItem("token")) return;
        api.get("/auth/me")
            .then((res) => setUser(res.data))
            .catch(() => logout())
            .finally(() => setLoading(false));
    }, [logout]);

    useEffect(() => {
        window.addEventListener("auth:logout", logout);
        return () => window.removeEventListener("auth:logout", logout);
    }, [logout]);

    const saveSession = (data) => {
        localStorage.setItem("token", data.token);
        localStorage.setItem("userEmail", data.user.email);
        setUser(data.user);
    };

    const login = async (email, password) => {
        const res = await api.post("/auth/login", { email, password });
        saveSession(res.data);
        if (res.data.user.language) i18n.changeLanguage(res.data.user.language);
        return res.data.user;
    };

    const register = async (payload) => {
        const res = await api.post("/auth/register", { ...payload });
        saveSession(res.data);
        // мову, обрану до реєстрації, зберігаємо в профілі
        api.put("/users/me", { language: i18n.resolvedLanguage }).catch(() => {});
        return res.data.user;
    };

    return (
        <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, startSession: saveSession }}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    return useContext(AuthContext);
}

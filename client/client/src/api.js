import axios from "axios";

// Адреса API. За замовчуванням — "/api" (Vite проксує на backend). Можна змінити через VITE_API_URL
export const API_URL = import.meta.env.VITE_API_URL || "/api";

const api = axios.create({ baseURL: API_URL });

// Додаємо JWT-токен до кожного запиту
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Якщо токен прострочений — виходимо з акаунта
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && localStorage.getItem("token")) {
            localStorage.removeItem("token");
            window.dispatchEvent(new Event("auth:logout"));
        }
        return Promise.reject(error);
    }
);

// Повертає ключ перекладу для помилки з сервера
export function errorKey(error) {
    const code = error?.response?.data?.code;
    if (code) return `errors.${code}`;
    if (!error?.response) return "errors.network";
    return "errors.generic";
}

export default api;

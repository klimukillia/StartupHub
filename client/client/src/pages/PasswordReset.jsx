import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import PasswordInput from "../components/PasswordInput";
import { isStrongPassword } from "../password";

// «Забули пароль?» — запит посилання на email
export function ForgotPassword() {
    const { t } = useTranslation();
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [devUrl, setDevUrl] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
            const res = await api.post("/auth/forgot", { email });
            setSent(true);
            setDevUrl(res.data.devResetUrl || "");
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="page narrow">
            <div className="card">
                <h1>{t("password.forgotTitle")}</h1>
                {sent ? (
                    <>
                        <p>✉️ {t("password.sent")}</p>
                        {devUrl && (
                            <p className="dev-note small">
                                {t("password.devNote")}{" "}
                                <a href={new URL(devUrl).pathname + new URL(devUrl).search}>{t("password.devLink")}</a>
                            </p>
                        )}
                    </>
                ) : (
                    <form className="form" onSubmit={submit}>
                        <p className="muted">{t("password.forgotHint")}</p>
                        <label>
                            {t("auth.email")}
                            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                        </label>
                        {error && <p className="error">{t(error)}</p>}
                        <button type="submit" className="btn btn-primary" disabled={busy}>
                            {t("password.sendLink")}
                        </button>
                    </form>
                )}
                <p className="muted center-text">
                    <Link to="/login">← {t("nav.login")}</Link>
                </p>
            </div>
        </div>
    );
}

// Новий пароль за посиланням з листа (/reset-password?token=…)
export function ResetPassword() {
    const { t } = useTranslation();
    const [params] = useSearchParams();
    const { startSession } = useAuth();
    const navigate = useNavigate();
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const token = params.get("token") || "";

    const submit = async (e) => {
        e.preventDefault();
        if (!isStrongPassword(password)) return setError("errors.weak_password");
        if (password !== confirm) return setError("password.mismatch");
        setError("");
        setBusy(true);
        try {
            const res = await api.post("/auth/reset", { token, password });
            startSession(res.data);
            navigate("/ideas", { replace: true });
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="page narrow">
            <div className="card">
                <h1>{t("password.resetTitle")}</h1>
                <form className="form" onSubmit={submit}>
                    <PasswordInput label={t("password.new")} value={password} onChange={setPassword} />
                    <PasswordInput label={t("password.repeat")} value={confirm} onChange={setConfirm} showRules={false} />
                    {error && (
                        <p className="error">
                            {t(error)} {error === "errors.reset_invalid" && <Link to="/forgot-password">{t("password.requestNew")}</Link>}
                        </p>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={busy || !token}>
                        {t("password.save")}
                    </button>
                </form>
            </div>
        </div>
    );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { errorKey } from "../api";

function Register() {
    const { t } = useTranslation();
    const { register } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({ name: "", email: "", password: "", role: "both" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

    const handleRegister = async (e) => {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
            await register(form);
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
                <h1>{t("auth.registerTitle")}</h1>

                <form className="form" onSubmit={handleRegister}>
                    <label>
                        {t("auth.name")}
                        <input value={form.name} onChange={update("name")} required autoComplete="name" />
                    </label>

                    <label>
                        {t("auth.email")}
                        <input type="email" value={form.email} onChange={update("email")} required autoComplete="email" />
                    </label>

                    <label>
                        {t("auth.password")}
                        <input
                            type="password"
                            value={form.password}
                            onChange={update("password")}
                            minLength={6}
                            required
                            autoComplete="new-password"
                        />
                        <small className="muted">{t("auth.passwordHint")}</small>
                    </label>

                    <label>
                        {t("auth.role")}
                        <select value={form.role} onChange={update("role")}>
                            {["founder", "investor", "both"].map((r) => (
                                <option key={r} value={r}>
                                    {t(`roles.${r}`)}
                                </option>
                            ))}
                        </select>
                    </label>

                    {error && <p className="error">{t(error)}</p>}

                    <button type="submit" className="btn btn-primary" disabled={busy}>
                        {t("auth.submitRegister")}
                    </button>
                </form>

                <p className="muted center-text">
                    {t("auth.haveAccount")} <Link to="/login">{t("nav.login")}</Link>
                </p>
            </div>
        </div>
    );
}

export default Register;

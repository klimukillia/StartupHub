import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { errorKey } from "../api";

function Login() {
    const { t } = useTranslation();
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setBusy(true);
        try {
            await login(email, password);
            navigate(location.state?.from || "/ideas", { replace: true });
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="page narrow">
            <div className="card">
                <h1>{t("auth.loginTitle")}</h1>

                <form className="form" onSubmit={handleLogin}>
                    <label>
                        {t("auth.email")}
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                    </label>

                    <label>
                        {t("auth.password")}
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="current-password"
                        />
                    </label>

                    <Link to="/forgot-password" className="small forgot-link">
                        {t("password.forgotLink")}
                    </Link>

                    {error && <p className="error">{t(error)}</p>}

                    <button type="submit" className="btn btn-primary" disabled={busy}>
                        {t("auth.submitLogin")}
                    </button>
                </form>

                <p className="muted center-text">
                    {t("auth.noAccount")} <Link to="/register">{t("nav.register")}</Link>
                </p>
            </div>
        </div>
    );
}

export default Login;

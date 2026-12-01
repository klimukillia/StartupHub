import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";

// Сторінка за посиланням з листа: /verify-email?token=…
function VerifyEmail() {
    const { t } = useTranslation();
    const [params] = useSearchParams();
    const { user, setUser } = useAuth();
    const [state, setState] = useState("loading"); // loading | ok | error
    const [error, setError] = useState("");
    const sent = useRef(false);

    useEffect(() => {
        if (sent.current) return; // StrictMode викликає ефект двічі, а токен одноразовий
        sent.current = true;
        api.post("/auth/verify", { token: params.get("token") || "" })
            .then(() => setState("ok"))
            .catch((err) => {
                setError(errorKey(err));
                setState("error");
            });
    }, [params]);

    // якщо користувач увійшов — оновлюємо його статус без перезавантаження
    useEffect(() => {
        if (state === "ok" && user && user.emailVerified === false) setUser({ ...user, emailVerified: true });
    }, [state, user, setUser]);

    return (
        <div className="page narrow center-text">
            <div className="card">
                {state === "loading" && <p>{t("common.loading")}</p>}
                {state === "ok" && (
                    <>
                        <h1>✅ {t("verify.done")}</h1>
                        <p className="muted">{t("verify.doneText")}</p>
                        <Link to="/ideas" className="btn btn-primary">
                            {t("landing.browse")}
                        </Link>
                    </>
                )}
                {state === "error" && (
                    <>
                        <h1>⚠️ {t("verify.failed")}</h1>
                        <p className="error">{t(error)}</p>
                        {user && <ResendButton />}
                    </>
                )}
            </div>
        </div>
    );
}

export function ResendButton({ className = "btn btn-outline btn-small" }) {
    const { t } = useTranslation();
    const [state, setState] = useState("idle");
    const [devUrl, setDevUrl] = useState("");

    const resend = async () => {
        setState("sending");
        try {
            const res = await api.post("/auth/resend-verification");
            setDevUrl(res.data.devVerifyUrl || "");
            setState("sent");
        } catch {
            setState("error");
        }
    };

    if (state === "sent") {
        return (
            <span className="small">
                ✉️ {t("verify.resent")}
                {devUrl && (
                    <>
                        {" "}
                        <a href={new URL(devUrl).pathname + new URL(devUrl).search}>{t("verify.devLink")}</a>
                    </>
                )}
            </span>
        );
    }
    return (
        <button type="button" className={className} disabled={state === "sending"} onClick={resend}>
            {state === "error" ? t("errors.generic") : t("verify.resend")}
        </button>
    );
}

export default VerifyEmail;

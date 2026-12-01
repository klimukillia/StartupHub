import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { ResendButton } from "../pages/VerifyEmail";

// Нагадування підтвердити email (для нових акаунтів). Можна сховати до кінця сесії.
function VerifyBanner() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { pathname } = useLocation();
    const [hidden, setHidden] = useState(() => {
        try {
            return sessionStorage.getItem("verifyBannerHidden") === "1";
        } catch {
            return false;
        }
    });

    if (!user || user.emailVerified !== false || hidden || pathname === "/verify-email") return null;

    const hide = () => {
        setHidden(true);
        try {
            sessionStorage.setItem("verifyBannerHidden", "1");
        } catch {
            /* приватний режим */
        }
    };

    return (
        <div className="verify-banner" role="status">
            <span>
                ✉️ {t("verify.banner", { email: user.email })}
            </span>
            <ResendButton className="btn btn-small btn-outline" />
            <button type="button" className="install-close" aria-label={t("pwa.later")} onClick={hide}>
                ✕
            </button>
        </div>
    );
}

export default VerifyBanner;

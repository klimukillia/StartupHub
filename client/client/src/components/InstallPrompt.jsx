import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const DISMISS_KEY = "pwa-install-dismissed";

const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent);

function wasDismissed() {
    try {
        return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
        return false;
    }
}

// Банер «Встановити застосунок»: на Android/Chrome — системне вікно встановлення,
// на iPhone — підказка «Поділитися → На початковий екран»
function InstallPrompt() {
    const { t } = useTranslation();
    const [deferred, setDeferred] = useState(null);
    const [hidden, setHidden] = useState(() => isStandalone() || wasDismissed());
    const [showIos] = useState(() => isIos() && !isStandalone());

    useEffect(() => {
        const onPrompt = (e) => {
            e.preventDefault();
            setDeferred(e);
        };
        const onInstalled = () => {
            setDeferred(null);
            setHidden(true);
        };
        window.addEventListener("beforeinstallprompt", onPrompt);
        window.addEventListener("appinstalled", onInstalled);
        return () => {
            window.removeEventListener("beforeinstallprompt", onPrompt);
            window.removeEventListener("appinstalled", onInstalled);
        };
    }, []);

    if (hidden || (!deferred && !showIos)) return null;

    const dismiss = () => {
        setHidden(true);
        try {
            localStorage.setItem(DISMISS_KEY, "1");
        } catch {
            /* приватний режим — просто ховаємо */
        }
    };

    const install = async () => {
        deferred.prompt();
        const { outcome } = await deferred.userChoice;
        setDeferred(null);
        if (outcome === "accepted") setHidden(true);
    };

    return (
        <div className="install-banner" role="dialog" aria-label={t("pwa.installTitle")}>
            <img src="/pwa-64x64.png" alt="" width="40" height="40" />
            <div className="install-text">
                <strong>{t("pwa.installTitle")}</strong>
                <span>{deferred ? t("pwa.installText") : t("pwa.iosHint")}</span>
            </div>
            <div className="install-actions">
                {deferred && (
                    <button type="button" className="btn btn-primary btn-small" onClick={install}>
                        {t("pwa.install")}
                    </button>
                )}
                <button type="button" className="install-close" aria-label={t("pwa.later")} onClick={dismiss}>
                    ✕
                </button>
            </div>
        </div>
    );
}

export default InstallPrompt;

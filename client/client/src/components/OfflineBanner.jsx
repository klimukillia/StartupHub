import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

// Повідомлення про відсутність інтернету (застосунок показує збережені дані)
function OfflineBanner() {
    const { t } = useTranslation();
    const [offline, setOffline] = useState(() => !navigator.onLine);

    useEffect(() => {
        const on = () => setOffline(false);
        const off = () => setOffline(true);
        window.addEventListener("online", on);
        window.addEventListener("offline", off);
        return () => {
            window.removeEventListener("online", on);
            window.removeEventListener("offline", off);
        };
    }, []);

    if (!offline) return null;
    return (
        <div className="offline-banner" role="status">
            {t("pwa.offline")}
        </div>
    );
}

export default OfflineBanner;

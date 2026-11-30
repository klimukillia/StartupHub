import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

function NotFound() {
    const { t } = useTranslation();
    return (
        <div className="page narrow center-text">
            <h1>404</h1>
            <p className="muted">{t("common.notFound")}</p>
            <Link to="/" className="btn btn-primary">
                {t("common.goHome")}
            </Link>
        </div>
    );
}

export default NotFound;

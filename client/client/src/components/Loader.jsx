import { useTranslation } from "react-i18next";

function Loader() {
    const { t } = useTranslation();
    return (
        <div className="loader" role="status">
            <span className="spinner" aria-hidden="true" />
            {t("common.loading")}
        </div>
    );
}

export default Loader;

import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";

// Пропускає лише адміністраторів
function AdminRoute({ children }) {
    const { user, loading } = useAuth();
    const { t } = useTranslation();
    const location = useLocation();

    if (loading) return <Loader />;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    if (!user.isAdmin) return <p className="page error">{t("errors.forbidden")}</p>;
    return children;
}

export default AdminRoute;

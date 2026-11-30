import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";

// Пропускає на сторінку лише авторизованих користувачів
function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <Loader />;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return children;
}

export default ProtectedRoute;

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { useAuth } from "../context/AuthContext";
import IdeaForm from "../components/IdeaForm";
import Loader from "../components/Loader";

function EditIdea() {
    const { id } = useParams();
    const { t } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [idea, setIdea] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        api.get(`/ideas/${id}`)
            .then((res) => setIdea(res.data))
            .catch((err) => setError(errorKey(err)));
    }, [id]);

    const handleSave = async (data) => {
        setError("");
        try {
            await api.put(`/ideas/${id}`, data);
            navigate(`/idea/${id}`);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    if (!idea) return error ? <p className="page error">{t(error)}</p> : <Loader />;

    if (idea.owner?._id !== user._id && !user.isAdmin) {
        return <p className="page error">{t("errors.forbidden")}</p>;
    }

    return (
        <div className="page narrow">
            <div className="card">
                <h1>{t("form.editTitle")}</h1>
                <IdeaForm
                    initial={idea}
                    submitLabel={t("form.save")}
                    onSubmit={handleSave}
                    onCancel={() => navigate(`/idea/${id}`)}
                />
                {error && <p className="error">{t(error)}</p>}
            </div>
        </div>
    );
}

export default EditIdea;

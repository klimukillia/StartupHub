import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import IdeaForm from "../components/IdeaForm";

function CreateIdea() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [error, setError] = useState("");

    const handleCreate = async (data) => {
        setError("");
        try {
            const res = await api.post("/ideas", data);
            navigate(`/idea/${res.data._id}`);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    return (
        <div className="page narrow">
            <div className="card">
                <h1>{t("form.createTitle")} 🚀</h1>
                <IdeaForm submitLabel={t("form.create")} onSubmit={handleCreate} />
                {error && <p className="error">{t(error)}</p>}
            </div>
        </div>
    );
}

export default CreateIdea;

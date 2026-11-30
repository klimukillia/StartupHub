import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "../utils";


// Спільна форма для створення та редагування ідеї
function IdeaForm({ initial = {}, submitLabel, onSubmit, onCancel }) {
    const { t } = useTranslation();
    const [title, setTitle] = useState(initial.title || "");
    const [description, setDescription] = useState(initial.description || "");
    const [category, setCategory] = useState(initial.category || "other");
    const [price, setPrice] = useState(initial.price ?? "");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await onSubmit({ title, description, category, price: price === "" ? null : Number(price) });
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="form" onSubmit={handleSubmit}>
            <label>
                {t("form.title")}
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required />
            </label>

            <label>
                {t("form.description")}
                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={7}
                    maxLength={10000}
                    required
                />
            </label>

            <div className="form-row">
                <label>
                    {t("form.category")}
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                                {t(`categories.${c}`)}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    {t("form.price")}
                    <input type="number" min="0" step="1" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
            </div>

            <div className="actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                    {submitLabel}
                </button>
                {onCancel && (
                    <button type="button" className="btn btn-ghost" onClick={onCancel}>
                        {t("form.cancel")}
                    </button>
                )}
            </div>
        </form>
    );
}

export default IdeaForm;

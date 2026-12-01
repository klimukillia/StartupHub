import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CATEGORIES, STAGES } from "../utils";
import { ImagePicker } from "./ui";

// Спільна форма для створення та редагування ідеї
function IdeaForm({ initial = {}, submitLabel, onSubmit, onCancel }) {
    const { t } = useTranslation();
    const [form, setForm] = useState({
        title: initial.title || "",
        description: initial.description || "",
        category: initial.category || "other",
        price: initial.price ?? "",
        stage: initial.stage || "idea",
        fundingGoal: initial.fundingGoal ?? "",
        team: initial.team || "",
        website: initial.website || ""
    });
    const [image, setImage] = useState(initial.image || null);
    const [saving, setSaving] = useState(false);

    const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
    const numberOrNull = (v) => (v === "" ? null : Number(v));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await onSubmit({
                ...form,
                price: numberOrNull(form.price),
                fundingGoal: numberOrNull(form.fundingGoal),
                image
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="form" onSubmit={handleSubmit}>
            <div className="field">
                <span>{t("images.cover")}</span>
                <ImagePicker value={image} onChange={setImage} />
            </div>

            <label>
                {t("form.title")}
                <input value={form.title} onChange={set("title")} maxLength={150} required />
            </label>

            <label>
                {t("form.description")}
                <textarea value={form.description} onChange={set("description")} rows={7} maxLength={10000} required />
            </label>

            <div className="form-row">
                <label>
                    {t("form.category")}
                    <select value={form.category} onChange={set("category")}>
                        {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                                {t(`categories.${c}`)}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    {t("form.stage")}
                    <select value={form.stage} onChange={set("stage")}>
                        {STAGES.map((s) => (
                            <option key={s} value={s}>
                                {t(`stages.${s}`)}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <div className="form-row">
                <label>
                    {t("form.price")}
                    <input type="number" min="0" step="1" value={form.price} onChange={set("price")} />
                </label>

                <label>
                    {t("form.fundingGoal")}
                    <input type="number" min="0" step="1" value={form.fundingGoal} onChange={set("fundingGoal")} />
                </label>
            </div>

            <label>
                {t("form.team")}
                <textarea value={form.team} onChange={set("team")} rows={2} maxLength={1000} placeholder={t("form.teamHint")} />
            </label>

            <label>
                {t("form.website")}
                <input
                    type="url"
                    value={form.website}
                    onChange={set("website")}
                    maxLength={300}
                    placeholder="https://"
                    pattern="https?://.+"
                />
            </label>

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

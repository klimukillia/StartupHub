import { useState } from "react";
import { useTranslation } from "react-i18next";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { CATEGORIES } from "../utils";

// Підписка на категорії: сповіщення (і push) про нові ідеї в обраних категоріях
function CategorySubscriptions() {
    const { t } = useTranslation();
    const { user, setUser } = useAuth();
    const [saving, setSaving] = useState(false);
    const selected = new Set(user?.subscribedCategories || []);

    const toggle = async (category) => {
        const next = new Set(selected);
        if (next.has(category)) next.delete(category);
        else next.add(category);
        setSaving(true);
        try {
            const res = await api.put("/users/me", { subscribedCategories: [...next] });
            setUser(res.data);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="card subscriptions">
            <h3>🔔 {t("subscriptions.title")}</h3>
            <p className="small muted">{t("subscriptions.hint")}</p>
            <div className="chip-toggles" role="group" aria-label={t("subscriptions.title")}>
                {CATEGORIES.map((c) => (
                    <button
                        key={c}
                        type="button"
                        className={`chip-toggle ${selected.has(c) ? "on" : ""}`}
                        aria-pressed={selected.has(c)}
                        disabled={saving}
                        onClick={() => toggle(c)}
                    >
                        {selected.has(c) ? "✓ " : "+ "}
                        {t(`categories.${c}`)}
                    </button>
                ))}
            </div>
        </section>
    );
}

export default CategorySubscriptions;

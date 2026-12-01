import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { PASSWORD_MAX, PASSWORD_RULES } from "../password";

// Поле нового пароля: кнопка «показати», індикатор надійності і список вимог, що оновлюється під час введення
function PasswordInput({ label, value, onChange, autoComplete = "new-password", showRules = true }) {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const rulesId = useId();
    const inputId = useId();

    const passed = PASSWORD_RULES.filter(([, test]) => test(value)).length;
    const level = value ? Math.ceil((passed / PASSWORD_RULES.length) * 3) : 0; // 0..3

    return (
        // підпис пов'язаний лише з полем (а не зі списком вимог), щоб екранні читачі озвучували коротку назву
        <div className="password-field">
            <label htmlFor={inputId}>{label}</label>
            <span className="password-input">
                <input
                    id={inputId}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    autoComplete={autoComplete}
                    maxLength={PASSWORD_MAX}
                    aria-describedby={showRules ? rulesId : undefined}
                    required
                />
                <button
                    type="button"
                    className="password-eye"
                    aria-label={visible ? t("password.hide") : t("password.show")}
                    title={visible ? t("password.hide") : t("password.show")}
                    onClick={() => setVisible((v) => !v)}
                >
                    {visible ? "🙈" : "👁"}
                </button>
            </span>

            {showRules && (
                <>
                    <span className={`strength strength-${level}`} aria-hidden="true">
                        <span />
                        <span />
                        <span />
                    </span>
                    <ul className="password-rules" id={rulesId} aria-live="polite">
                        {PASSWORD_RULES.map(([rule, test]) => {
                            const ok = test(value);
                            return (
                                <li key={rule} className={ok ? "ok" : ""}>
                                    <span aria-hidden="true">{ok ? "✓" : "○"}</span> {t(`password.rules.${rule}`)}
                                    <span className="sr-only">{ok ? ` — ${t("password.ruleOk")}` : ""}</span>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
        </div>
    );
}

export default PasswordInput;

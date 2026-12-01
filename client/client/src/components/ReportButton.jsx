import { useState } from "react";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { Modal } from "./ui";

const REASONS = ["spam", "fraud", "offensive", "other"];

// Кнопка «Поскаржитися» на ідею або користувача
function ReportButton({ targetType, targetId }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("spam");
    const [text, setText] = useState("");
    const [state, setState] = useState("idle"); // idle | sending | sent
    const [error, setError] = useState("");

    const submit = async (e) => {
        e.preventDefault();
        setState("sending");
        setError("");
        try {
            await api.post("/reports", { targetType, targetId, reason, text });
            setState("sent");
        } catch (err) {
            setError(errorKey(err));
            setState("idle");
        }
    };

    const close = () => {
        setOpen(false);
        setState("idle");
        setText("");
    };

    return (
        <>
            <button type="button" className="btn btn-ghost btn-small report-button" onClick={() => setOpen(true)}>
                🚩 {t("report.button")}
            </button>
            {open && (
                <Modal title={t(`report.title_${targetType}`)} onClose={close}>
                    {state === "sent" ? (
                        <>
                            <p>✅ {t("report.sent")}</p>
                            <button type="button" className="btn btn-primary" onClick={close}>
                                OK
                            </button>
                        </>
                    ) : (
                        <form className="form" onSubmit={submit}>
                            <fieldset className="radio-list">
                                <legend>{t("report.reason")}</legend>
                                {REASONS.map((r) => (
                                    <label key={r} className="radio">
                                        <input
                                            type="radio"
                                            name="reason"
                                            value={r}
                                            checked={reason === r}
                                            onChange={() => setReason(r)}
                                        />
                                        {t(`report.reasons.${r}`)}
                                    </label>
                                ))}
                            </fieldset>
                            <label>
                                {t("report.details")}
                                <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
                            </label>
                            {error && <p className="error">{t(error)}</p>}
                            <div className="actions">
                                <button type="submit" className="btn btn-danger" disabled={state === "sending"}>
                                    {t("report.submit")}
                                </button>
                                <button type="button" className="btn btn-ghost" onClick={close}>
                                    {t("form.cancel")}
                                </button>
                            </div>
                        </form>
                    )}
                </Modal>
            )}
        </>
    );
}

export default ReportButton;

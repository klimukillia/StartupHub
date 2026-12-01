import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import { Modal } from "./ui";
import { formatPrice } from "../utils";

// Форма пропозиції: інвестиція (сума + частка) або купівля ідеї (сума)
function OfferDialog({ idea, onClose }) {
    const { t, i18n } = useTranslation();
    const [type, setType] = useState(idea.price && !idea.sold ? "buy" : "invest");
    const [amount, setAmount] = useState(idea.price || "");
    const [share, setShare] = useState("");
    const [message, setMessage] = useState("");
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e) => {
        e.preventDefault();
        setSending(true);
        setError("");
        try {
            await api.post("/offers", {
                ideaId: idea._id,
                type,
                amount: Number(amount),
                share: type === "invest" ? Number(share) : undefined,
                message
            });
            setSent(true);
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setSending(false);
        }
    };

    return (
        <Modal title={t("offers.make")} onClose={onClose}>
            {sent ? (
                <>
                    <p>✅ {t("offers.sent")}</p>
                    <div className="actions">
                        <Link to="/offers?box=outgoing" className="btn btn-primary">
                            {t("offers.myOffers")}
                        </Link>
                        <button type="button" className="btn btn-ghost" onClick={onClose}>
                            OK
                        </button>
                    </div>
                </>
            ) : (
                <form className="form" onSubmit={submit}>
                    <p className="muted small">«{idea.title}»</p>

                    <div className="segmented" role="radiogroup" aria-label={t("offers.type")}>
                        {["invest", "buy"].map((k) => (
                            <button
                                key={k}
                                type="button"
                                role="radio"
                                aria-checked={type === k}
                                className={type === k ? "active" : ""}
                                disabled={k === "buy" && idea.sold}
                                onClick={() => setType(k)}
                            >
                                {k === "invest" ? "💰 " : "🤝 "}
                                {t(`offers.types.${k}`)}
                            </button>
                        ))}
                    </div>

                    <div className="form-row">
                        <label>
                            {t("offers.amount")}
                            <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                            />
                        </label>
                        {type === "invest" && (
                            <label>
                                {t("offers.share")}
                                <input
                                    type="number"
                                    min="0.01"
                                    max="100"
                                    step="0.01"
                                    required
                                    value={share}
                                    onChange={(e) => setShare(e.target.value)}
                                />
                            </label>
                        )}
                    </div>
                    {type === "buy" && idea.price && (
                        <p className="small muted">
                            {t("offers.askingPrice")}: {formatPrice(idea.price, i18n.resolvedLanguage)}
                        </p>
                    )}

                    <label>
                        {t("offers.message")}
                        <textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
                    </label>

                    {error && <p className="error">{t(error)}</p>}
                    <div className="actions">
                        <button type="submit" className="btn btn-primary" disabled={sending}>
                            {t("offers.send")}
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={onClose}>
                            {t("form.cancel")}
                        </button>
                    </div>
                </form>
            )}
        </Modal>
    );
}

export default OfferDialog;

import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { errorKey } from "../api";
import Loader from "../components/Loader";
import { Avatar } from "../components/ui";
import { useSocketEvent } from "../context/SocketContext";
import { formatPrice } from "../utils";

const STATUS_ICON = { pending: "⏳", accepted: "✅", rejected: "❌", withdrawn: "↩️" };

function OfferCard({ offer, onChange }) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const other = offer.incoming ? offer.from : offer.to;

    const act = async (action) => {
        if (action === "accept" && !window.confirm(t(`offers.confirmAccept_${offer.type}`))) return;
        setBusy(true);
        setError("");
        try {
            const res = await api.post(`/offers/${offer._id}/${action}`);
            onChange(res.data);
        } catch (err) {
            setError(errorKey(err));
        } finally {
            setBusy(false);
        }
    };

    const chat = async () => {
        try {
            const res = await api.post("/conversations", { userId: other._id, ideaId: offer.idea?._id });
            navigate(`/messages/${res.data._id}`);
        } catch (err) {
            setError(errorKey(err));
        }
    };

    return (
        <article className={`card offer-card status-${offer.status}`}>
            <div className="offer-head">
                <span className="chip">
                    {offer.type === "invest" ? "💰" : "🤝"} {t(`offers.types.${offer.type}`)}
                </span>
                <span className={`offer-status ${offer.status}`}>
                    {STATUS_ICON[offer.status]} {t(`offers.status.${offer.status}`)}
                </span>
            </div>

            <h3>{offer.idea ? <Link to={`/idea/${offer.idea._id}`}>{offer.idea.title}</Link> : "—"}</h3>

            <div className="offer-amount">
                <strong>{formatPrice(offer.amount, i18n.resolvedLanguage)}</strong>
                {offer.type === "invest" && offer.share && (
                    <span className="muted"> {t("offers.forShare", { share: offer.share })}</span>
                )}
            </div>

            {offer.message && <p className="offer-message">“{offer.message}”</p>}

            <div className="offer-foot">
                {other ? (
                    <Link to={`/profile/${other._id}`} className="user-inline">
                        <Avatar user={other} size={28} />
                        <span>
                            <span className="tiny muted">{offer.incoming ? t("offers.from") : t("offers.to")}</span>
                            <br />
                            {other.name}
                        </span>
                    </Link>
                ) : (
                    <span className="muted">{t("messages.deletedUser")}</span>
                )}
                <span className="tiny muted">
                    {new Date(offer.createdAt).toLocaleString(i18n.resolvedLanguage, { dateStyle: "short", timeStyle: "short" })}
                </span>
            </div>

            <div className="actions">
                {offer.status === "pending" && offer.incoming && (
                    <>
                        <button type="button" className="btn btn-success btn-small" disabled={busy} onClick={() => act("accept")}>
                            {t("offers.accept")}
                        </button>
                        <button type="button" className="btn btn-danger btn-small" disabled={busy} onClick={() => act("reject")}>
                            {t("offers.reject")}
                        </button>
                    </>
                )}
                {offer.status === "pending" && !offer.incoming && (
                    <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => act("withdraw")}>
                        {t("offers.withdraw")}
                    </button>
                )}
                {other && (
                    <button type="button" className="btn btn-ghost btn-small" onClick={chat}>
                        💬 {t("idea.message")}
                    </button>
                )}
            </div>
            {error && <p className="error small">{t(error)}</p>}
        </article>
    );
}

function Offers() {
    const { t } = useTranslation();
    const [params, setParams] = useSearchParams();
    const box = params.get("box") === "outgoing" ? "outgoing" : "incoming";
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        api.get("/offers", { params: { box } })
            .then((res) => active && setData(res.data))
            .catch((err) => active && setError(errorKey(err)));
        return () => {
            active = false;
        };
    }, [box, reload]);

    // нова пропозиція або відповідь на нашу — оновлюємо список
    useSocketEvent("notification:new", (n) => n.type.startsWith("offer_") && setReload((x) => x + 1));

    const replace = (offer) =>
        setData((prev) => ({
            ...prev,
            items: prev.items.map((o) => (o._id === offer._id ? offer : o)),
            pendingIncoming: offer.incoming && offer.status !== "pending" ? Math.max(0, prev.pendingIncoming - 1) : prev.pendingIncoming
        }));

    return (
        <div className="page">
            <div className="page-head">
                <h1>{t("offers.title")}</h1>
                <div className="segmented" role="tablist">
                    {["incoming", "outgoing"].map((k) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={box === k}
                            className={box === k ? "active" : ""}
                            onClick={() => setParams(k === "incoming" ? {} : { box: k }, { replace: true })}
                        >
                            {t(`offers.${k}`)}
                            {k === "incoming" && data?.pendingIncoming > 0 && <span className="badge">{data.pendingIncoming}</span>}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className="error">{t(error)}</p>}
            {!data && !error ? (
                <Loader />
            ) : data?.items.length === 0 ? (
                <p className="muted">{t(`offers.empty_${box}`)}</p>
            ) : (
                <div className="grid">
                    {data?.items.map((o) => (
                        <OfferCard key={o._id} offer={o} onChange={replace} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default Offers;

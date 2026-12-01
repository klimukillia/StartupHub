// Дрібні спільні компоненти інтерфейсу: аватар, зірки рейтингу, модальне вікно, вибір зображення
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { imageSrc, uploadImage } from "../images";

export function Avatar({ user, size = 40 }) {
    const name = user?.name || "?";
    const initials = name
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
    // стабільний колір фону з імені
    const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

    return user?.avatar ? (
        <img className="avatar" src={imageSrc(user.avatar)} alt="" width={size} height={size} loading="lazy" />
    ) : (
        <span
            className="avatar avatar-initials"
            style={{ width: size, height: size, fontSize: size * 0.4, background: `hsl(${hue} 45% 38%)` }}
            aria-hidden="true"
        >
            {initials}
        </span>
    );
}

export function Stars({ value = 0, onChange, size = "1em", label }) {
    const [hover, setHover] = useState(0);
    const shown = hover || value;
    const interactive = Boolean(onChange);

    return (
        <span
            className={`stars ${interactive ? "interactive" : ""}`}
            role={interactive ? "radiogroup" : "img"}
            aria-label={label || `${value} / 5`}
            style={{ fontSize: size }}
            onMouseLeave={() => setHover(0)}
        >
            {[1, 2, 3, 4, 5].map((n) =>
                interactive ? (
                    <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={value === n}
                        aria-label={`${n}`}
                        className={n <= shown ? "on" : ""}
                        onMouseEnter={() => setHover(n)}
                        onClick={() => onChange(n)}
                    >
                        ★
                    </button>
                ) : (
                    <span key={n} className={n <= Math.round(shown) ? "on" : ""}>
                        ★
                    </span>
                )
            )}
        </span>
    );
}

export function Modal({ title, onClose, children }) {
    const ref = useRef(null);

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        ref.current?.querySelector("input, textarea, select, button")?.focus();
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    return (
        <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal card" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
                <div className="modal-head">
                    <h2>{title}</h2>
                    <button type="button" className="install-close" aria-label="✕" onClick={onClose}>
                        ✕
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

// Вибір і завантаження зображення з попереднім переглядом
export function ImagePicker({ value, onChange, round = false, label }) {
    const { t } = useTranslation();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const inputRef = useRef(null);

    const pick = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setError("");
        setBusy(true);
        try {
            onChange(await uploadImage(file));
        } catch (err) {
            setError(err.code === "invalid_image" || err.response?.status === 400 ? "errors.invalid_image" : "errors.generic");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className={`image-picker ${round ? "round" : ""}`}>
            {value ? (
                <img src={imageSrc(value)} alt="" className="image-preview" />
            ) : (
                <div className="image-preview placeholder" aria-hidden="true">
                    🖼️
                </div>
            )}
            <div className="image-picker-actions">
                <button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => inputRef.current?.click()}>
                    {busy ? t("common.loading") : label || (value ? t("images.change") : t("images.upload"))}
                </button>
                {value && !busy && (
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => onChange(null)}>
                        {t("images.remove")}
                    </button>
                )}
                <input ref={inputRef} type="file" accept="image/*" hidden onChange={pick} />
            </div>
            {error && <p className="error small">{t(error)}</p>}
        </div>
    );
}

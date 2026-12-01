import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api";

// Стовпчикова діаграма за днями (одна серія → один колір, назва в заголовку, підказка при наведенні)
function DailyBars({ title, data, field, lang }) {
    const max = Math.max(1, ...data.map((d) => d[field]));
    const total = data.reduce((s, d) => s + d[field], 0);
    const fmt = (day) => new Date(day).toLocaleDateString(lang, { day: "numeric", month: "short" });

    return (
        <figure className="chart">
            <figcaption>
                <span>{title}</span>
                <strong>{total}</strong>
            </figcaption>
            <div className="bars" role="list">
                {data.map((d) => (
                    <div
                        key={d.day}
                        className="bar-slot"
                        role="listitem"
                        tabIndex={0}
                        aria-label={`${fmt(d.day)}: ${d[field]}`}
                    >
                        <div className="bar" style={{ height: `${(d[field] / max) * 100}%` }} />
                        <span className="bar-tip">
                            {fmt(d.day)}: <strong>{d[field]}</strong>
                        </span>
                    </div>
                ))}
            </div>
            <div className="bars-axis tiny muted">
                <span>{fmt(data[0].day)}</span>
                <span>{fmt(data[data.length - 1].day)}</span>
            </div>
        </figure>
    );
}

// Статистика автора: перегляди, інтерес, обране — підсумки, динаміка за 14 днів і таблиця по ідеях
function AuthorStats() {
    const { t, i18n } = useTranslation();
    const [stats, setStats] = useState(null);

    useEffect(() => {
        api.get("/users/me/stats")
            .then((res) => setStats(res.data))
            .catch(() => {});
    }, []);

    if (!stats || stats.totals.ideas === 0) return null;
    const lang = i18n.resolvedLanguage;

    return (
        <section>
            <h2>📊 {t("stats.title")}</h2>
            <div className="stat-tiles">
                {[
                    ["views", "👁"],
                    ["invest", "💰"],
                    ["buy", "🤝"],
                    ["favorites", "♥"]
                ].map(([key, icon]) => (
                    <div key={key} className="card stat-tile">
                        <span className="small muted">
                            {icon} {t(`stats.${key}`)}
                        </span>
                        <strong>{stats.totals[key]}</strong>
                    </div>
                ))}
            </div>

            <div className="charts">
                <div className="card">
                    <DailyBars title={t("stats.viewsDaily")} data={stats.daily} field="views" lang={lang} />
                </div>
                <div className="card">
                    <DailyBars title={t("stats.interestsDaily")} data={stats.daily} field="interests" lang={lang} />
                </div>
            </div>

            <div className="card table-wrap">
                <table className="stats-table">
                    <thead>
                        <tr>
                            <th>{t("stats.idea")}</th>
                            <th>👁</th>
                            <th>💰</th>
                            <th>🤝</th>
                            <th>♥</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stats.perIdea.map((i) => (
                            <tr key={i._id}>
                                <td>
                                    <Link to={`/idea/${i._id}`}>{i.title}</Link>
                                </td>
                                <td>{i.views}</td>
                                <td>{i.invest}</td>
                                <td>{i.buy}</td>
                                <td>{i.favorites}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default AuthorStats;

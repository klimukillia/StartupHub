import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import IdeaCard from "../components/IdeaCard";

function Landing() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [latest, setLatest] = useState([]);

    useEffect(() => {
        api.get("/stats").then((res) => setStats(res.data)).catch(() => {});
        api.get("/ideas", { params: { sort: "popular" } })
            .then((res) => setLatest(res.data.slice(0, 3)))
            .catch(() => {});
    }, []);

    return (
        <div className="page">
            <section className="hero">
                <h1>
                    Startup<span>Hub</span>
                </h1>
                <p className="hero-title">{t("landing.title")}</p>
                <p className="muted hero-sub">{t("landing.subtitle")}</p>
                <div className="actions center">
                    <Link to="/ideas" className="btn btn-primary">
                        {t("landing.browse")}
                    </Link>
                    {!user && (
                        <Link to="/register" className="btn btn-ghost">
                            {t("landing.start")}
                        </Link>
                    )}
                </div>

                {stats && (
                    <div className="stats">
                        <div>
                            <strong>{stats.ideas}</strong>
                            <span>{t("landing.stats.ideas")}</span>
                        </div>
                        <div>
                            <strong>{stats.users}</strong>
                            <span>{t("landing.stats.users")}</span>
                        </div>
                        <div>
                            <strong>{stats.interests}</strong>
                            <span>{t("landing.stats.interests")}</span>
                        </div>
                    </div>
                )}
            </section>

            <section className="features">
                {[
                    ["💡", "f1"],
                    ["📈", "f2"],
                    ["💬", "f3"]
                ].map(([icon, key]) => (
                    <div className="card feature" key={key}>
                        <div className="feature-icon">{icon}</div>
                        <h3>{t(`landing.${key}t`)}</h3>
                        <p className="muted">{t(`landing.${key}`)}</p>
                    </div>
                ))}
            </section>

            {latest.length > 0 && (
                <section>
                    <h2>{t("ideas.sortPopular")}</h2>
                    <div className="grid">
                        {latest.map((idea) => (
                            <IdeaCard key={idea._id} idea={idea} />
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default Landing;

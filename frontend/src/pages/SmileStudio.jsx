import { useEffect, useState } from "react";
import {
  Smile,
  Brain,
  Lightbulb,
  CalendarDays,
  RefreshCw,
  Package,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Sparkles,
  Loader2,
  Database,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";

import "./SmileStudio.css";

const icons = {
  "Daily Smile": Smile,
  "Daily Quiz": Brain,
  "Daily Mystery": Lightbulb,
  "Sunday Master Mystery": Sparkles,
  "Mind Games Quiz": Database,
};

const formatDate = (date) => {
  if (!date) return "Not scheduled";

  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export default function SmileStudio() {
  const { user, loading: authLoading } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isAdmin =
    user?.email?.trim().toLowerCase() ===
    "paisaura.official@gmail.com";

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await api.get(
        "/admin/content/overview"
      );

      setDashboard(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load content inventory."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadDashboard();
    }
  }, [authLoading, isAdmin]);

  if (authLoading || loading) {
    return (
      <div className="ss-loading">
        <Loader2 className="ss-spin" size={30} />
        <p>Preparing your Smile Studio...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="ss-loading">
        <AlertTriangle size={30} />
        <h2>Access Restricted</h2>
        <p>This dashboard is only available to administrators.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ss-loading">
        <AlertTriangle size={30} />
        <p>{error}</p>
        <button onClick={loadDashboard}>Try Again</button>
      </div>
    );
  }

  const totals = dashboard?.totals || {};
  const items = dashboard?.items || [];

  const stats = [
    {
      label: "Total Content",
      value: totals.total || 0,
      icon: Package,
    },
    {
      label: "Available",
      value: totals.available || 0,
      icon: CheckCircle2,
    },
    {
      label: "Currently Published",
      value: totals.published || 0,
      icon: Sparkles,
    },
    {
      label: "Upcoming",
      value: totals.upcoming || 0,
      icon: CalendarDays,
    },
  ];

  return (
    <main className="smile-studio">
      <header className="ss-header">
        <div>
          <span className="ss-eyebrow">
            HEYCHAM ADMIN CONTROL
          </span>

          <h1>
            Smile Studio <Smile size={30} />
          </h1>

          <p>
            Your content command center. Keep every
            experience fresh and ready.
          </p>
        </div>

        <button
          className="ss-refresh"
          onClick={loadDashboard}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </header>

      <section className="ss-welcome">
        <div>
          <span>CONTENT MANAGEMENT</span>
          <h2>Everything is better with fresh content.</h2>
          <p>
            Monitor your content inventory and plan
            upcoming publishing.
          </p>
        </div>

        <div className="ss-welcome-icon">
          <Sparkles size={45} />
        </div>
      </section>

      <section className="ss-stats">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article className="ss-stat-card" key={stat.label}>
              <div className="ss-stat-icon">
                <Icon size={21} />
              </div>

              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
            </article>
          );
        })}
      </section>

      <section className="ss-section-heading">
        <div>
          <span>INVENTORY OVERVIEW</span>
          <h2>Your Content Library</h2>
        </div>

        <span className="ss-live">
          <i />
          Live Database
        </span>
      </section>

      <section className="ss-inventory">
        {items.map((item) => {
          const Icon = icons[item.type] || Database;

          return (
            <article className="ss-content-card" key={item.type}>
              <div className="ss-card-top">
                <div className="ss-content-icon">
                  <Icon size={23} />
                </div>

                <span
                  className={`ss-status ${item.status}`}
                >
                  {item.status === "healthy"
                    ? "Healthy"
                    : item.status === "low_stock"
                    ? "Low Stock"
                    : "Out of Stock"}
                </span>
              </div>

              <h3>{item.type}</h3>

              <div className="ss-content-total">
                <strong>{item.total}</strong>
                <span>Total items</span>
              </div>

              <div className="ss-progress">
                <div>
                  <span>Available</span>
                  <strong>{item.available}</strong>
                </div>

                <div>
                  <span>Published</span>
                  <strong>{item.published}</strong>
                </div>

                <div>
                  <span>Upcoming</span>
                  <strong>{item.upcoming}</strong>
                </div>

                <div>
                  <span>Used / Assigned</span>
                  <strong>
                    {item.type === "Daily Quiz" ||
                    item.type === "Mind Games Quiz"
                      ? "Not tracked"
                      : item.used}
                  </strong>
                </div>
              </div>

              <div className="ss-next-date">
                <Clock3 size={16} />

                <div>
                  <span>Next Scheduled Content</span>
                  <strong>
                    {formatDate(item.nextPublishAt)}
                  </strong>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="ss-note">
        <AlertTriangle size={20} />

        <div>
          <strong>Inventory reminder</strong>
          <p>
            Low Stock means five or fewer available
            items. Out of Stock means the collection
            currently has no content.
          </p>
        </div>
      </section>

      <footer className="ss-footer">
        <Database size={15} />
        Live MongoDB inventory · Updated{" "}
        {formatDate(dashboard?.generatedAt)}
      </footer>
    </main>
  );
}
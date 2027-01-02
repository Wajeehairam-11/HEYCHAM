import { useCallback, useEffect, useState } from "react";
import {
  Lightbulb,
  Sparkles,
  RefreshCw,
  BookOpen,
  ArrowUpRight,
  AlertCircle,
  Smile,
  Heart,
} from "lucide-react";

import api from "../services/api";

export default function DailyDose() {
  const [smile, setSmile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadDailySmile = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    }

    try {
      const response = await api.get("/daily-smile/today");

      if (response.data?.success && response.data?.available) {
        setSmile(response.data.data);
      } else {
        setSmile(null);
      }

      setError(false);
    } catch (err) {
      console.error("Daily Smile:", err);

      // Keep existing content visible if background refresh fails.
      setError((previousError) => smile ? previousError : true);
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, [smile]);

  useEffect(() => {
    loadDailySmile(true);

    const interval = setInterval(() => {
      loadDailySmile(false);
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, [loadDailySmile]);

  if (loading) {
    return (
      <section className="daily-dose daily-dose-loading">
        <div className="dose-loading-icon">
          <Lightbulb size={23} />
        </div>

        <div className="dose-loading-content">
          <span className="dose-eyebrow">A LITTLE HAPPINESS</span>
          <strong>Finding today's smile...</strong>
        </div>

        <RefreshCw className="daily-dose-spinner" size={19} />
      </section>
    );
  }

  if (error && !smile) {
    return (
      <section className="daily-dose daily-dose-error">
        <div className="dose-error-icon">
          <AlertCircle size={22} />
        </div>

        <div className="dose-error-content">
          <h3>Today's smile is taking a little break.</h3>
          <p>We couldn't load today's content. Try again.</p>
        </div>

        <button
          type="button"
          className="dose-retry-button"
          onClick={() => loadDailySmile(true)}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Retry
        </button>
      </section>
    );
  }

  if (!smile) {
    return (
      <section className="daily-dose daily-dose-error">
        <div className="dose-error-icon">
          <Smile size={23} />
        </div>

        <div className="dose-error-content">
          <h3>A new smile is getting ready!</h3>
          <p>Something lovely will be waiting here soon.</p>
        </div>
      </section>
    );
  }

  const isFact = smile.type === "fact_comedy";
  const isComedy = smile.type === "daily_comedy";

  return (
    <section className="daily-dose">
      <div className="dose-decoration dose-decoration-one" />
      <div className="dose-decoration dose-decoration-two" />

      <div className="dose-topline">
        <div className="dose-label">
          <span className="dose-label-icon">
            <Sparkles size={14} />
          </span>

          <span>YOUR DAILY SMILE</span>
        </div>

        <span className="dose-edition">
          A LITTLE HAPPINESS
        </span>
      </div>

      <div className="dose-main">
        <div className="dose-illustration">
          <div className="dose-illustration-glow" />

          <div className="dose-bulb">
            {isFact ? (
              <Lightbulb size={36} strokeWidth={1.6} />
            ) : isComedy ? (
              <Smile size={36} strokeWidth={1.6} />
            ) : (
              <Heart size={36} strokeWidth={1.6} />
            )}
          </div>

          <Sparkles className="dose-sparkle dose-sparkle-one" size={17} />
          <Sparkles className="dose-sparkle dose-sparkle-two" size={13} />

          <span className="dose-orbit" />
        </div>

        <div className="dose-content">
          <span className="dose-category">
            <BookOpen size={13} />
            {smile.category || "Daily Smile"}
          </span>

          <h3>
            {isFact
              ? "Did You Know?"
              : isComedy
              ? "Daily Giggle"
              : "A Little Positivity"}
            <span>!</span>
          </h3>

          <h4 className="daily-dose-title">
            {smile.title}
          </h4>

          <p className="daily-dose-fact">
            {smile.content}
          </p>

          {isFact && smile.factExplanation && (
            <p className="daily-dose-explanation">
              {smile.factExplanation}
            </p>
          )}
        </div>
      </div>

      <div className="dose-bottom">
        <span>
          <Sparkles size={14} />
          A little smile makes a big difference.
        </span>

        <span className="dose-brand-mark">
          HEYCHAM <ArrowUpRight size={14} />
        </span>
      </div>
    </section>
  );
}
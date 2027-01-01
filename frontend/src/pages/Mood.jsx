import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Smile,
  RefreshCw,
  Trash2,
  Clock3,
  Heart,
  LoaderCircle,
  Sparkles,
  Save,
  MessageCircle,
  AlertCircle,
} from "lucide-react";
import "./Mood.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const MOODS = [
  { label: "Happy", emoji: "😊", color: "#F5D9A8" },
  { label: "Excited", emoji: "🤩", color: "#F6C9A9" },
  { label: "Calm", emoji: "😌", color: "#C9DDD0" },
  { label: "Loved", emoji: "🥰", color: "#F2C9D2" },
  { label: "Grateful", emoji: "🙏", color: "#E9D8B8" },
  { label: "Tired", emoji: "😴", color: "#D8D0E8" },
  { label: "Sad", emoji: "😔", color: "#C9D8E8" },
  { label: "Anxious", emoji: "😰", color: "#D8D3C4" },
  { label: "Angry", emoji: "😤", color: "#E8C2B9" },
  { label: "Bored", emoji: "🥱", color: "#D8D8D0" },
  { label: "Motivated", emoji: "🔥", color: "#F3D0A9" },
  { label: "Confused", emoji: "😵‍💫", color: "#D9CBE5" },
];

const getToken = () => localStorage.getItem("heycham_token");

const apiRequest = async (method, endpoint, data = null) => {
  const token = getToken();

  return axios({
    method,
    url: `${API_BASE}${endpoint}`,
    data,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
};

const formatExpiry = (date) => {
  if (!date) return "";

  const remaining = new Date(date).getTime() - Date.now();

  if (remaining <= 0) return "Expired";

  const hours = Math.floor(remaining / (1000 * 60 * 60));
  const minutes = Math.floor((remaining / (1000 * 60)) % 60);

  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${minutes}m remaining`;
};

function Mood() {
  const [ownMood, setOwnMood] = useState(null);
  const [friendsMoods, setFriendsMoods] = useState([]);

  const [selectedMood, setSelectedMood] = useState("");
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState("24h");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchMoods = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiRequest("get", "/profile/moods");
      const data = response.data;

      setOwnMood(data.ownMood || null);
      setFriendsMoods(data.friendsMoods || []);

      if (data.ownMood) {
        setSelectedMood(data.ownMood.label || "");
        setNote(data.ownMood.note || "");
      } else {
        setSelectedMood("");
        setNote("");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load moods. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMoods();
  }, [fetchMoods]);

  const handleSaveMood = async () => {
    if (!selectedMood) {
      setError("Please select a mood first.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const moodDetails = MOODS.find(
        (mood) => mood.label === selectedMood
      );

      await apiRequest("patch", "/profile/mood", {
        label: selectedMood,
        emoji: moodDetails?.emoji || "",
        note: note.trim(),
        duration,
      });

      setSuccess("Your mood has been updated!");
      await fetchMoods();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update your mood."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMood = async () => {
    if (!window.confirm("Are you sure you want to remove your mood?")) {
      return;
    }

    try {
      setDeleting(true);
      setError("");
      setSuccess("");

      await apiRequest("delete", "/profile/mood");

      setOwnMood(null);
      setSelectedMood("");
      setNote("");
      setSuccess("Your mood has been removed.");
      await fetchMoods();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to remove your mood."
      );
    } finally {
      setDeleting(false);
    }
  };

  const getAvatar = (person) => {
    return (
      person?.avatar ||
      person?.profilePicture ||
      ""
    );
  };

  const getName = (person) => {
    return person?.name || person?.username || "User";
  };

  const getUsername = (person) => {
    return person?.username ? `@${person.username}` : "";
  };

  if (loading) {
    return (
      <div className="mood-loading">
        <LoaderCircle className="mood-spinner" size={30} />
        <p>Loading moods...</p>
      </div>
    );
  }

  return (
    <main className="mood-page">
      <section className="mood-heading">
        <div>
          <span className="mood-eyebrow">
            <Sparkles size={15} /> EXPRESS YOURSELF
          </span>

          <h1>What's your mood?</h1>

          <p>
            Let your friends know how you're feeling today.
          </p>
        </div>

        <button
          className="mood-refresh"
          onClick={fetchMoods}
          title="Refresh moods"
        >
          <RefreshCw size={17} />
        </button>
      </section>

      {error && (
        <div className="mood-alert mood-error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="mood-alert mood-success">
          <Heart size={17} />
          {success}
        </div>
      )}

      <section className="mood-editor">
        <div className="mood-section-heading">
          <div>
            <span className="mood-step">01</span>
            <h2>Choose your vibe</h2>
          </div>
          <span className="mood-small-text">
            Pick one mood
          </span>
        </div>

        <div className="mood-options">
          {MOODS.map((mood) => (
            <button
              key={mood.label}
              type="button"
              className={`mood-option ${
                selectedMood === mood.label ? "selected" : ""
              }`}
              onClick={() => {
                setSelectedMood(mood.label);
                setError("");
                setSuccess("");
              }}
              style={{
                "--mood-color": mood.color,
              }}
            >
              <span className="mood-option-emoji">
                {mood.emoji}
              </span>
              <span>{mood.label}</span>
            </button>
          ))}
        </div>

        <div className="mood-form-divider" />

        <div className="mood-section-heading">
          <div>
            <span className="mood-step">02</span>
            <h2>Add a little note</h2>
          </div>
          <span className="mood-small-text">Optional</span>
        </div>

        <div className="mood-note-wrapper">
          <MessageCircle size={18} />

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 100))}
            placeholder="What's making you feel this way?"
            maxLength={100}
          />

          <span>{note.length}/100</span>
        </div>

        <div className="mood-duration-section">
          <div className="mood-duration-label">
            <Clock3 size={17} />
            <span>How long should your mood stay?</span>
          </div>

          <div className="mood-duration-options">
            {[
              { value: "6h", label: "6 Hours" },
              { value: "12h", label: "12 Hours" },
              { value: "24h", label: "24 Hours" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                className={
                  duration === item.value ? "active" : ""
                }
                onClick={() => setDuration(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mood-actions">
          <button
            className="mood-save-button"
            onClick={handleSaveMood}
            disabled={!selectedMood || saving}
          >
            {saving ? (
              <LoaderCircle size={18} className="mood-spinner" />
            ) : (
              <Save size={18} />
            )}
            {ownMood ? "Update Mood" : "Share My Mood"}
          </button>

          {ownMood && (
            <button
              className="mood-delete-button"
              onClick={handleDeleteMood}
              disabled={deleting}
            >
              {deleting ? (
                <LoaderCircle size={17} className="mood-spinner" />
              ) : (
                <Trash2 size={17} />
              )}
              Remove
            </button>
          )}
        </div>
      </section>

      {ownMood && (
        <section className="my-current-mood">
          <div className="current-mood-top">
            <div>
              <span className="mood-eyebrow">YOUR CURRENT MOOD</span>
              <h3>You're feeling {ownMood.label}</h3>
            </div>

            <span className="current-mood-emoji">
              {ownMood.emoji}
            </span>
          </div>

          {ownMood.note && (
            <p className="current-mood-note">
              "{ownMood.note}"
            </p>
          )}

          <div className="current-mood-expiry">
            <Clock3 size={15} />
            {formatExpiry(ownMood.expiresAt)}
          </div>
        </section>
      )}

      <section className="friends-moods-section">
        <div className="friends-moods-heading">
          <div>
            <span className="mood-eyebrow">YOUR CIRCLE</span>
            <h2>Friends' Moods</h2>
            <p>See what your friends are feeling.</p>
          </div>

          <span className="friends-mood-count">
            {friendsMoods.length}
          </span>
        </div>

        {friendsMoods.length === 0 ? (
          <div className="mood-empty-state">
            <div className="mood-empty-icon">
              <Smile size={30} />
            </div>

            <h3>No moods to see yet</h3>

            <p>
              When people you follow share their moods,
              they'll appear here.
            </p>
          </div>
        ) : (
          <div className="friends-mood-grid">
            {friendsMoods.map((item, index) => {
              const person = item.user || item;
              const mood = item.mood || item;
              const avatar = getAvatar(person);

              return (
                <article
                  className="friend-mood-card"
                  key={person._id || person.id || index}
                >
                  <div className="friend-mood-user">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={getName(person)}
                        className="friend-mood-avatar"
                      />
                    ) : (
                      <div className="friend-mood-avatar placeholder">
                        {getName(person).charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="friend-mood-identity">
                      <h3>{getName(person)}</h3>
                      <span>{getUsername(person)}</span>
                    </div>
                  </div>

                  <div className="friend-mood-content">
                    <span className="friend-mood-emoji">
                      {mood.emoji}
                    </span>

                    <div>
                      <strong>{mood.label}</strong>
                      {mood.note && <p>{mood.note}</p>}
                    </div>
                  </div>

                  <div className="friend-mood-expiry">
                    <Clock3 size={14} />
                    {formatExpiry(mood.expiresAt)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default Mood;
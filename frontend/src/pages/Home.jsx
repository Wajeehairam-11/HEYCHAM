import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import DailyDose from "../components/DailyDose";
import "../components/DailyDose.css";
import "../App.css";
import "./Stories.css";
import "./Home.css";

const API_BASE =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getToken = () => localStorage.getItem("heycham_token");

function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [groups, setGroups] = useState([]);
  const [friendsMoods, setFriendsMoods] = useState([]);

  const [loading, setLoading] = useState(true);
  const [moodsLoading, setMoodsLoading] = useState(true);

  const currentUserId = user?._id || user?.id;

  // LOAD STORIES
  useEffect(() => {
    let cancelled = false;

    async function loadStories() {
      try {
        const response = await fetch(`${API_BASE}/stories`, {
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        });

        const data = await response.json();

        if (response.ok && data.success && !cancelled) {
          setGroups(data.stories || []);
        }
      } catch (error) {
        console.error("Unable to load stories:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadStories();

    return () => {
      cancelled = true;
    };
  }, []);

  // LOAD FRIENDS' MOODS
  useEffect(() => {
    let cancelled = false;

    async function loadFriendsMoods() {
      try {
        const response = await fetch(`${API_BASE}/profile/moods`, {
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        });

        const data = await response.json();

        if (response.ok && !cancelled) {
          setFriendsMoods(data.friendsMoods || []);
        }
      } catch (error) {
        console.error("Unable to load friends' moods:", error);
      } finally {
        if (!cancelled) setMoodsLoading(false);
      }
    }

    loadFriendsMoods();

    return () => {
      cancelled = true;
    };
  }, []);

  const myGroup = groups.find(
    (group) => String(group.user?._id) === String(currentUserId)
  );

  const friends = groups.filter(
    (group) => String(group.user?._id) !== String(currentUserId)
  );

  const formatExpiry = (date) => {
    if (!date) return "";

    const remaining = new Date(date).getTime() - Date.now();

    if (remaining <= 0) return "Expired";

    const hours = Math.floor(remaining / (1000 * 60 * 60));

    if (hours > 0) return `${hours}h left`;

    const minutes = Math.floor(remaining / (1000 * 60));

    return `${minutes}m left`;
  };

  const getName = (person) =>
    person?.name || person?.username || "User";

  const getAvatar = (person) =>
    person?.avatar || person?.profilePicture || "";

  return (
    <div className="home-page-content">

      {/* STORIES SECTION */}
      <section className="stories-section">
        <div className="section-heading">
          <div>
            <h2>Your World</h2>
            <p>Little moments from your circle.</p>
          </div>

          <button
            className="view-all"
            onClick={() => navigate("/stories")}
          >
            View all
          </button>
        </div>

        <div className="stories-list">
          <div className="story-item add-story">
            <button
              className="story-circle stories-home-avatar"
              onClick={() =>
                myGroup &&
                navigate(`/stories?user=${currentUserId}`)
              }
              title="View your story"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="Your profile" />
              ) : (
                <span>{user?.name?.charAt(0) || "Y"}</span>
              )}
            </button>

            <button
              className="home-story-add-button"
              onClick={() => navigate("/stories?create=true")}
              title="Create story"
            >
              <Plus size={15} />
            </button>

            <span>Your moment</span>
          </div>

          {loading ? (
            <div className="story-empty">Loading moments...</div>
          ) : friends.length === 0 ? (
            <div className="story-empty">
              Stories from your connections will appear here.
            </div>
          ) : (
            friends.map((group) => (
              <button
                className="story-item"
                key={group.user._id}
                onClick={() =>
                  navigate(`/stories?user=${group.user._id}`)
                }
              >
                <div
                  className={`story-circle stories-home-avatar ${
  group.hasCloseFriendsStory
    ? "home-story-close-friends"
    : group.hasUnseen
      ? "home-story-unseen"
      : "home-story-seen"
}`}
                >
                  {group.user.avatar ? (
                    <img src={group.user.avatar} alt="" />
                  ) : (
                    <span>
                      {group.user.name?.charAt(0) || "?"}
                    </span>
                  )}
                </div>

                <span>
                  {group.user.name || group.user.username}
                </span>
              </button>
            ))
          )}
        </div>
      </section>

      {/* FRIENDS' MOODS SECTION */}
      <section className="home-moods-section">

        <div className="home-moods-heading">
          <div>
            <span className="home-moods-eyebrow">
              A LITTLE FEELING
            </span>

            <h2>Friends' Moods</h2>

            <p>What's happening in your circle today?</p>
          </div>

          <button
            className="home-moods-view"
            onClick={() => navigate("/mood")}
          >
            Explore
          </button>
        </div>

        {moodsLoading ? (
          <div className="home-moods-empty">
            Loading moods...
          </div>
        ) : friendsMoods.length === 0 ? (
          <div className="home-moods-empty">
            <span className="home-moods-empty-emoji">🌷</span>

            <div>
              <h3>Nothing floating around yet</h3>
              <p>
                Your friends' shared moods will appear here.
              </p>
            </div>
          </div>
        ) : (
          <div className="home-moods-list">
            {friendsMoods.map((item, index) => {
              const person = item.user || item;
              const mood = item.mood || item;

              const avatar = getAvatar(person);
              const name = getName(person);

              return (
                <article
                  className="home-mood-card"
                  key={person._id || person.id || index}
                >
                  <div className="home-mood-user">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={name}
                        className="home-mood-avatar"
                      />
                    ) : (
                      <div className="home-mood-avatar home-mood-placeholder">
                        {name.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="home-mood-identity">
                      <h3>{name}</h3>

                      {person.username && (
                        <span>@{person.username}</span>
                      )}
                    </div>
                  </div>

                  <div className="home-mood-content">
                    <span className="home-mood-emoji">
                      {mood.emoji}
                    </span>

                    <div>
                      <strong>{mood.label}</strong>

                      {mood.note && (
                        <p>{mood.note}</p>
                      )}
                    </div>
                  </div>

                  {mood.expiresAt && (
                    <div className="home-mood-expiry">
                      {formatExpiry(mood.expiresAt)}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* DAILY DOSE */}
      <DailyDose />

    </div>
  );
}

export default Home;
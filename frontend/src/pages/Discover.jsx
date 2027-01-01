import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Compass,
  Loader2,
  UserRound,
  X,
  Users,
  BadgeCheck,
  ArrowUpRight,
} from "lucide-react";

import API from "../services/api";
import "../App.css";

function Discover() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const value = query.trim();

    if (value.length < 2) {
      setUsers([]);
      setSearched(false);
      setError("");
      setLoading(false);
      return;
    }

    let active = true;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API.get("/profile/search", {
          params: { q: value },
        });

        if (!active) return;

        setUsers(response.data.users || []);
        setSearched(true);
      } catch (err) {
        if (!active) return;

        setUsers([]);
        setError(
          err.response?.data?.message ||
          "Unable to search users. Please try again."
        );
        setSearched(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const openProfile = (username) => {
    navigate(`/user/${encodeURIComponent(username)}`);
  };

  const clearSearch = () => {
    setQuery("");
    setUsers([]);
    setError("");
    setSearched(false);
  };

  const getFollowLabel = (person) => {
    if (person.followStatus === "following") return "Following";
    if (person.followStatus === "requested") return "Requested";
    return "View Profile";
  };

  return (
    <div className="discover-page">
      <div className="discover-container">

        {/* HEADER */}
        <header className="discover-header">
          <div className="discover-header-content">
            <span className="discover-eyebrow">
              YOUR COMMUNITY
            </span>

            <h1>Discover People</h1>

            <p>
              Find interesting people and build new connections.
            </p>
          </div>

          <div className="discover-header-icon">
            <Compass size={27} />
          </div>
        </header>

        {/* SEARCH */}
        <div className="discover-search">
          <Search size={21} />

          <input
            type="search"
            placeholder="Search by name or username..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search people"
          />

          {query && (
            <button
              type="button"
              className="discover-clear"
              onClick={clearSearch}
              aria-label="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* RESULTS */}
        <section className="discover-results">

          {/* DEFAULT STATE */}
          {!query.trim() && (
            <div className="discover-empty discover-empty-default">
              <div className="discover-empty-icon">
                <Users size={34} />
              </div>

              <h3>Find your people</h3>

              <p>
                Search for friends using their name or username
                and discover new connections.
              </p>
            </div>
          )}

          {/* MINIMUM CHARACTERS */}
          {query.trim().length === 1 && (
            <div className="discover-empty">
              <Search size={30} />

              <h3>Keep typing</h3>

              <p>
                Enter at least 2 characters to search.
              </p>
            </div>
          )}

          {/* LOADING */}
          {loading && (
            <div className="discover-empty">
              <Loader2
                size={30}
                className="discover-spinner"
              />

              <p>Finding people...</p>
            </div>
          )}

          {/* ERROR */}
          {!loading && error && (
            <div className="discover-empty discover-error">
              <h3>Something went wrong</h3>
              <p>{error}</p>

              <button
                type="button"
                onClick={() => setQuery((value) => value)}
              >
                Try again
              </button>
            </div>
          )}

          {/* NO RESULTS */}
          {!loading &&
            !error &&
            searched &&
            users.length === 0 && (
              <div className="discover-empty">
                <UserRound size={35} />

                <h3>No people found</h3>

                <p>
                  We couldn't find anyone matching "{query}".
                  Try another name or username.
                </p>
              </div>
            )}

          {/* USER RESULTS */}
          {!loading && !error && users.length > 0 && (
            <>
              <div className="discover-result-top">
                <div>
                  <span className="discover-eyebrow">
                    SEARCH RESULTS
                  </span>

                  <h3>People you found</h3>
                </div>

                <span className="discover-result-count">
                  {users.length} {users.length === 1 ? "Person" : "People"}
                </span>
              </div>

              <div className="discover-user-list">
                {users.map((person) => (
                  <article
                    className="discover-user-card"
                    key={person._id}
                  >
                    {/* AVATAR */}
                    <button
  type="button"
  className={`discover-user-avatar ${
    person.hasActiveStory ? "has-story" : ""
  }`}
  onClick={() => openProfile(person.username)}
>
                      {person.avatar ? (
                        <img
                          src={person.avatar}
                          alt={person.username}
                        />
                      ) : (
                        (person.name || person.username || "?")
                          .charAt(0)
                          .toUpperCase()
                      )}
                    </button>

                    {/* USER INFO */}
                    <button
                      type="button"
                      className="discover-user-info"
                      onClick={() => openProfile(person.username)}
                    >
                      <strong>
                        {person.name || person.username}

                        {person.isVerified && (
                          <BadgeCheck
                            size={16}
                            className="discover-verified"
                          />
                        )}
                      </strong>

                      <span>@{person.username}</span>

                      {person.bio && (
                        <p>{person.bio}</p>
                      )}

                      <small>
                        {person.followersCount || 0} followers
                        {person.isPrivate && " · Private account"}
                      </small>
                    </button>

                    {/* PROFILE ACTION */}
                    <button
                      type="button"
                      className={`discover-profile-btn ${
                        person.followStatus === "following"
                          ? "is-following"
                          : person.followStatus === "requested"
                          ? "is-requested"
                          : ""
                      }`}
                      onClick={() => openProfile(person.username)}
                    >
                      <span>{getFollowLabel(person)}</span>
                      <ArrowUpRight size={16} />
                    </button>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default Discover;
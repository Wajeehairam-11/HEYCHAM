import { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  MessageCircle,
  UserPlus,
  UserCheck,
  Loader2,
  Camera,
  Clock,
  MoreHorizontal,
  Ban,
  Flag,
  VolumeX,
  PhoneOff,
  UserMinus,
  Info,
  Share2,
  QrCode,
  Link,
  EyeOff,
  Gamepad2,
  X,
  ShieldAlert,
  Play,
ChevronLeft,
ChevronRight,
} from "lucide-react";

import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../App.css";

function PublicProfile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user: loggedInUser } = useAuth();

  const menuRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [hasActiveStory, setHasActiveStory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [blockLoading, setBlockLoading] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [showUnblockConfirm, setShowUnblockConfirm] = useState(false);
  const [error, setError] = useState("");
const [connections, setConnections] = useState([]);
const [connectionsType, setConnectionsType] = useState("");
const [connectionsLoading, setConnectionsLoading] = useState(false);
const [connectionsError, setConnectionsError] = useState("");

const [publicHighlights, setPublicHighlights] = useState([]);
const [highlightsLoading, setHighlightsLoading] = useState(false);
const [activeHighlight, setActiveHighlight] = useState(null);
const [activeHighlightIndex, setActiveHighlightIndex] = useState(0);

  useEffect(() => {
  setPublicHighlights([]);
  setActiveHighlight(null);
  fetchProfile();
  fetchPublicHighlights();
}, [username]);

  // CLOSE MENU WHEN CLICKING OUTSIDE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get(
        `/profile/${encodeURIComponent(username)}`
      );

      setProfile(response.data.user);

      setHasActiveStory(false);
fetchActiveStoryStatus(response.data.user?._id);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load this profile."
      );
    } finally {
      setLoading(false);
    }
  };

  // CHECK ACTIVE STORY ACCESS
const fetchActiveStoryStatus = async (userId) => {
  try {
    const response = await API.get("/stories");

    const storyGroups = response.data.stories || [];

    const profileHasStory = storyGroups.some(
      (group) =>
        group.user?._id?.toString() === userId?.toString()
    );

    setHasActiveStory(profileHasStory);
  } catch (err) {
    setHasActiveStory(false);

    console.error(
      "Active story status error:",
      err.response?.data?.message || err.message
    );
  }
};

  const fetchPublicHighlights = async () => {
  try {
    setHighlightsLoading(true);

    const response = await API.get(
      `/stories/highlights/profile/${encodeURIComponent(username)}`
    );

    setPublicHighlights(response.data.highlights || []);

  } catch (err) {
    setPublicHighlights([]);

    console.error(
      "Public highlights error:",
      err.response?.data?.message || err.message
    );

  } finally {
    setHighlightsLoading(false);
  }
};

  // FETCH FOLLOWERS / FOLLOWING
const openConnections = async (type) => {
  if (connectionsLoading) return;

  try {
    setConnectionsType(type);
    setConnections([]);
    setConnectionsError("");
    setConnectionsLoading(true);

    const response = await API.get(
      `/profile/${encodeURIComponent(profile.username)}/${type}`
    );

    setConnections(response.data.users || []);
  } catch (err) {
    setConnectionsError(
      err.response?.data?.message ||
      "Unable to load this list."
    );
  } finally {
    setConnectionsLoading(false);
  }
};

const closeConnections = () => {
  setConnectionsType("");
  setConnections([]);
  setConnectionsError("");
};

// OPEN SELECTED USER PROFILE
const openUserProfile = (user) => {
  closeConnections();

  navigate(
    `/profile/${encodeURIComponent(
      user.usernameDisplay || user.username
    )}`
  );
};

  // FOLLOW / UNFOLLOW
  const handleFollow = async () => {
    if (!profile || followLoading) return;

    try {
      setFollowLoading(true);

      const status = profile.followStatus;

      if (status === "following") {
        await API.delete(
          `/profile/${encodeURIComponent(profile.username)}/follow`
        );

        setProfile((prev) => ({
          ...prev,
          isFollowing: false,
          followStatus: "not_following",
          followersCount: Math.max(0, prev.followersCount - 1),
        }));
      } else if (status === "requested") {
        await API.delete(`/profile/requests/${profile._id}`);

        setProfile((prev) => ({
          ...prev,
          followStatus: "not_following",
        }));
      } else {
        const response = await API.post(
          `/profile/${encodeURIComponent(profile.username)}/follow`
        );

        const newStatus = response.data.status;

        setProfile((prev) => ({
          ...prev,
          isFollowing: newStatus === "following",
          followStatus: newStatus,
          followersCount:
            newStatus === "following"
              ? prev.followersCount + 1
              : prev.followersCount,
        }));
      }
    } catch (err) {
      alert(
        err.response?.data?.message || "Unable to update follow status."
      );
    } finally {
      setFollowLoading(false);
    }
  };

  // BLOCK USER
  const handleBlock = async () => {
    if (!profile || blockLoading) return;

    try {
      setBlockLoading(true);

      await API.post(
        `/profile/${encodeURIComponent(profile.username)}/block`
      );

      setShowBlockConfirm(false);
      setMenuOpen(false);

      navigate("/home");
    } catch (err) {
      alert(
        err.response?.data?.message || "Unable to block this user."
      );
    } finally {
      setBlockLoading(false);
    }
  };

  // UNBLOCK USER
const handleUnblock = async () => {
  if (!profile || blockLoading) return;

  try {
    setBlockLoading(true);

    await API.delete(
      `/profile/${encodeURIComponent(profile.username)}/block`
    );

    setShowUnblockConfirm(false);
    setMenuOpen(false);

    await fetchProfile();

    
  } catch (err) {
    alert(
      err.response?.data?.message || "Unable to unblock this user."
    );
  } finally {
    setBlockLoading(false);
  }
};

  // COPY PROFILE URL
  const handleCopyProfile = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);

      setMenuOpen(false);
      alert("Profile link copied!");
    } catch {
      alert("Unable to copy profile link.");
    }
  };

  const openPublicHighlight = (highlight) => {
  if (!highlight.stories?.length) return;

  setActiveHighlight(highlight);
  setActiveHighlightIndex(0);
};

const closePublicHighlight = () => {
  setActiveHighlight(null);
  setActiveHighlightIndex(0);
};

const nextPublicHighlightStory = () => {
  if (!activeHighlight) return;

  if (activeHighlightIndex < activeHighlight.stories.length - 1) {
    setActiveHighlightIndex(index => index + 1);
  } else {
    closePublicHighlight();
  }
};

const previousPublicHighlightStory = () => {
  if (activeHighlightIndex > 0) {
    setActiveHighlightIndex(index => index - 1);
  }
};

const currentHighlightStory =
  activeHighlight?.stories?.[activeHighlightIndex];

  useEffect(() => {
  if (!activeHighlight || !currentHighlightStory) return;

  const duration =
    currentHighlightStory.type === "video" ? 15000 : 5000;

  const timer = setTimeout(() => {
    nextPublicHighlightStory();
  }, duration);

  return () => clearTimeout(timer);
}, [activeHighlight, activeHighlightIndex]);

  // SHARE PROFILE
  const handleShareProfile = async () => {
    const shareData = {
      title: `${profile.name || profile.username} on HEYCHAM`,
      text: `Check out @${profile.username} on HEYCHAM!`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        alert("Profile link copied!");
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        alert("Unable to share profile.");
      }
    }

    setMenuOpen(false);
  };

  // LOADING STATE
if (loading) {
  return (
    <div className="public-profile-status">
      <Loader2 className="profile-spinner" size={28} />
      <p>Loading profile...</p>
    </div>
  );
}

// ERROR STATE
if (error || !profile) {
  return (
    <div className="public-profile-status">
      <ShieldAlert size={35} />
      <p>{error || "Profile not found."}</p>
      <button onClick={() => navigate(-1)}>Go Back</button>
    </div>
  );
}

  // MENU OPTIONS
  const menuOptions = [
    {
  label: profile.isBlockedByMe ? "Unblock User" : "Block User",
  icon: profile.isBlockedByMe ? UserCheck : Ban,
  danger: !profile.isBlockedByMe,
  action: () => {
    setMenuOpen(false);

    if (profile.isBlockedByMe) {
      setShowUnblockConfirm(true);
    } else {
      setShowBlockConfirm(true);
    }
  },
},
    {
      label: "Report User",
      icon: Flag,
      action: () => {
        setMenuOpen(false);
        alert("Report feature will be connected to the backend next.");
      },
    },
    {
      label: "Mute Messages",
      icon: VolumeX,
      action: () => {
        setMenuOpen(false);
        alert("Message mute feature is not connected yet.");
      },
    },
    {
      label: "Mute Calls",
      icon: PhoneOff,
      action: () => {
        setMenuOpen(false);
        alert("Call mute feature is not connected yet.");
      },
    },
    {
      label: "Remove Follower",
      icon: UserMinus,
      action: () => {
        setMenuOpen(false);
        alert("Remove follower feature will be implemented next.");
      },
    },
    {
      label: "About This Account",
      icon: Info,
      action: () => {
        setMenuOpen(false);
        alert("Account information will be displayed here.");
      },
    },
    {
      label: "Share This Profile",
      icon: Share2,
      action: handleShareProfile,
    },
    {
      label: "Share Profile QR",
      icon: QrCode,
      action: () => {
        setMenuOpen(false);
        alert("Profile QR feature will be implemented next.");
      },
    },
    {
      label: "Copy Profile URL",
      icon: Link,
      action: handleCopyProfile,
    },
    {
      label: "Hide Story From This User",
      icon: EyeOff,
      action: () => {
        setMenuOpen(false);
        alert("Story privacy feature will be implemented next.");
      },
    },
    {
      label: "See Shared Games & Activities",
      icon: Gamepad2,
      action: () => {
        setMenuOpen(false);
        alert("Shared games and activities will appear here.");
      },
    },
  ];

  if (loading) {
    return (
      <div className="public-profile-status">
        <Loader2 className="profile-spinner" size={28} />
        <p>Loading profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="public-profile-status">
        <ShieldAlert size={35} />
        <p>{error || "Profile not found."}</p>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  const isOwnProfile =
    profile.isOwnProfile ||
    profile._id === loggedInUser?._id ||
    profile._id === loggedInUser?.id;

  const followStatus = profile.followStatus || "not_following";

  return (
    <div className="public-profile-page">
      <div className="public-profile-container">

        {/* HEADER */}
        <div className="public-profile-header">
          <button
            className="public-back-btn"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <ArrowLeft size={21} />
          </button>

          <div className="public-header-title">
            <h2>{profile.name || profile.username}</h2>
            <span>@{profile.username}</span>
          </div>

          {!isOwnProfile && (
            <div className="public-menu-wrapper" ref={menuRef}>
              <button
                className="public-more-btn"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Profile options"
              >
                <MoreHorizontal size={25} />
              </button>

              {menuOpen && (
                <div className="public-options-menu">
                  <div className="public-menu-heading">
                    <span>Profile Options</span>

                    <button onClick={() => setMenuOpen(false)}>
                      <X size={17} />
                    </button>
                  </div>

                  {menuOptions.map((option) => {
                    const Icon = option.icon;

                    return (
                      <button
                        key={option.label}
                        className={`public-menu-item ${
                          option.danger ? "danger" : ""
                        }`}
                        onClick={option.action}
                      >
                        <Icon size={18} />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
{/* PROFILE INFORMATION */}
<section className="public-profile-card">

  <div className="public-profile-top">
   <button
  type="button"
  className={`public-avatar-story ${
    hasActiveStory ? "has-story" : ""
  }`}
  onClick={() => {
    if (hasActiveStory) {
      navigate(`/stories?user=${profile._id}`);
    }
  }}
  disabled={!hasActiveStory}
  aria-label="View profile story"
>
  <div className="public-avatar">
    {profile.avatar ? (
      <img src={profile.avatar} alt={profile.username} />
    ) : (
      <span>
        {(profile.name || profile.username)
          .charAt(0)
          .toUpperCase()}
      </span>
    )}
  </div>
</button>

    <div className="public-profile-info">
      <h2>
        {profile.name || profile.username}
        {profile.isVerified && (
          <span className="public-verified">✓</span>
        )}
      </h2>

      <p>@{profile.username}</p>

      {profile.isPrivate && (
        <span className="profile-private-label">
          Private Account
        </span>
      )}
    </div>
  </div>

  {profile.bio && (
    <p className="public-profile-bio">{profile.bio}</p>
  )}

{/* FOLLOWERS & FOLLOWING */}
<div className="public-profile-stats public-profile-stats-two">
  <button
    type="button"
    className="public-stat-item public-stat-button"
    onClick={() => openConnections("followers")}
  >
    <strong>{profile.followersCount || 0}</strong>
    <span>Followers</span>
  </button>

  <button
    type="button"
    className="public-stat-item public-stat-button"
    onClick={() => openConnections("following")}
  >
    <strong>{profile.followingCount || 0}</strong>
    <span>Following</span>
  </button>
</div>

  {/* ACTION BUTTONS */}
  <div className="public-profile-actions">
    {isOwnProfile ? (
      <button
        className="public-edit-btn"
        onClick={() => navigate("/profile")}
      >
        Edit Profile
      </button>
    ) : profile.isBlockedByMe ? (
      <div className="public-blocked-message">
        <Ban size={17} />
        <span>You blocked this account</span>
      </div>
    ) : (
      <>
        <button
          className={`public-follow-btn ${
            followStatus === "following" ||
            followStatus === "requested"
              ? "following"
              : ""
          }`}
          onClick={handleFollow}
          disabled={followLoading}
        >
          {followLoading ? (
            <Loader2 size={17} className="profile-spinner" />
          ) : followStatus === "following" ? (
            <>
              <UserCheck size={17} />
              Following
            </>
          ) : followStatus === "requested" ? (
            <>
              <Clock size={17} />
              Requested
            </>
          ) : (
            <>
              <UserPlus size={17} />
              Follow
            </>
          )}
        </button>

        <button
          className="public-message-btn"
          onClick={() => navigate(`/chats?user=${profile._id}`)}
        >
          <MessageCircle size={17} />
          Message
        </button>
      </>
    )}
  </div>

</section>

{/* PUBLIC STORY HIGHLIGHTS */}
<section className="public-highlights-section">

  <h3>Story Highlights</h3>

  {highlightsLoading ? (
    <div className="public-highlights-empty">
      <Loader2 size={22} className="profile-spinner" />
      <span>Loading highlights...</span>
    </div>
  ) : publicHighlights.length === 0 ? (
    <div className="public-highlights-empty">
      No highlights available
    </div>
  ) : (
    <div className="public-highlights-list">

      {publicHighlights.map(highlight => (
        <button
          type="button"
          className="public-highlight-item"
          key={highlight._id}
          onClick={() => openPublicHighlight(highlight)}
        >

          <div className="public-highlight-cover">

            {highlight.cover ? (
              <img
                src={highlight.cover}
                alt={highlight.title}
              />
            ) : (
              <div className="public-highlight-fallback">
                <Play size={25} />
              </div>
            )}

          </div>

          <span>{highlight.title}</span>

        </button>
      ))}

    </div>
  )}

</section>

{/* POSTS SECTION */}
<section className="public-posts-section">
  <div className="public-posts-heading">
    <h3>Posts</h3>
  </div>

  <div className="public-empty-posts">
    <div className="public-empty-icon">
      <Camera size={30} />
    </div>

    <h3>No posts yet</h3>

    <p>
      Posts shared by this user will appear here.
    </p>
  </div>
</section>
      </div>

      {/* PUBLIC HIGHLIGHT VIEWER */}
{activeHighlight && currentHighlightStory && (
  <div className="public-highlight-viewer">

    <div className="public-highlight-viewer-card">

      <header className="public-highlight-viewer-header">

        <div className="public-highlight-viewer-user">

          <div className="public-highlight-viewer-avatar">
            {profile.avatar ? (
              <img src={profile.avatar} alt="" />
            ) : (
              (profile.name || profile.username)
                .charAt(0)
                .toUpperCase()
            )}
          </div>

          <div>
            <strong>@{profile.username}</strong>
            <small>{activeHighlight.title}</small>
          </div>

        </div>

        <button
          type="button"
          onClick={closePublicHighlight}
          aria-label="Close highlight"
        >
          <X />
        </button>

      </header>

      <div className="public-highlight-progress">

        {activeHighlight.stories.map((story, index) => (
          <div key={story._id || index}>
            <span
              style={{
                width: index < activeHighlightIndex
                  ? "100%"
                  : index === activeHighlightIndex
                    ? "100%"
                    : "0%"
              }}
            />
          </div>
        ))}

      </div>

      <div className="public-highlight-media">

        {currentHighlightStory.type === "video" ? (
          <video
            key={currentHighlightStory._id}
            src={currentHighlightStory.media?.[0]?.url}
            autoPlay
            muted
            playsInline
            controls
            onEnded={nextPublicHighlightStory}
          />
        ) : (
          <img
            key={currentHighlightStory._id}
            src={currentHighlightStory.media?.[0]?.url}
            alt={currentHighlightStory.caption || "Highlight"}
          />
        )}

        <button
          type="button"
          className="public-highlight-left"
          onClick={previousPublicHighlightStory}
          aria-label="Previous story"
        >
          <ChevronLeft />
        </button>

        <button
          type="button"
          className="public-highlight-right"
          onClick={nextPublicHighlightStory}
          aria-label="Next story"
        >
          <ChevronRight />
        </button>

        {currentHighlightStory.caption && (
          <div className="public-highlight-caption">
            {currentHighlightStory.caption}
          </div>
        )}

      </div>

    </div>

  </div>
)}

      {/* FOLLOWERS / FOLLOWING MODAL */}
{connectionsType && (
  <div
    className="public-modal-overlay"
    onClick={closeConnections}
  >
    <div
      className="public-connections-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="public-connections-header">
        <h3>
          {connectionsType === "followers"
            ? "Followers"
            : "Following"}
        </h3>

        <button
          type="button"
          onClick={closeConnections}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div className="public-connections-body">
        {connectionsLoading ? (
          <div className="public-connections-status">
            <Loader2
              size={25}
              className="profile-spinner"
            />
            <p>Loading...</p>
          </div>
        ) : connectionsError ? (
          <div className="public-connections-status">
            <ShieldAlert size={28} />
            <p>{connectionsError}</p>
          </div>
        ) : connections.length === 0 ? (
          <div className="public-connections-status">
            <p>
              {connectionsType === "followers"
                ? "No followers yet."
                : "Not following anyone yet."}
            </p>
          </div>
        ) : (
          connections.map((person) => (
            <button
              type="button"
              className="public-connection-user"
              key={person._id}
              onClick={() => openUserProfile(person)}
            >
              <div className="public-connection-avatar">
                {person.avatar ? (
                  <img
                    src={person.avatar}
                    alt={person.username}
                  />
                ) : (
                  <span>
                    {(person.name || person.username)
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
              </div>

              <div className="public-connection-info">
                <strong>
                  {person.name || person.username}
                  {person.isVerified && (
                    <span className="public-verified">✓</span>
                  )}
                </strong>

                <span>
                  @{person.usernameDisplay || person.username}
                </span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  </div>
)}

      {/* BLOCK CONFIRMATION MODAL */}
      {showBlockConfirm && (
        <div
          className="public-modal-overlay"
          onClick={() => setShowBlockConfirm(false)}
        >
          <div
            className="public-block-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="public-block-icon">
              <Ban size={27} />
            </div>

            <h3>Block @{profile.username}?</h3>

            <p>
              They won't be able to find your profile or interact
              with you. Existing connections will also be removed.
            </p>

            <button
              className="public-confirm-block"
              onClick={handleBlock}
              disabled={blockLoading}
            >
              {blockLoading ? (
                <Loader2 size={17} className="profile-spinner" />
              ) : (
                "Block User"
              )}
            </button>

            <button
              className="public-cancel-block"
              onClick={() => setShowBlockConfirm(false)}
              disabled={blockLoading}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* UNBLOCK CONFIRMATION MODAL */}
{showUnblockConfirm && (
  <div
    className="public-modal-overlay"
    onClick={() => setShowUnblockConfirm(false)}
  >
    <div
      className="public-block-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="public-block-icon">
        <UserCheck size={27} />
      </div>

      <h3>Unblock @{profile.username}?</h3>

      <p>
        This user will be able to find your profile and interact
        with you again. Your previous follow relationship will
        not be restored automatically.
      </p>

      <button
        className="public-confirm-block"
        onClick={handleUnblock}
        disabled={blockLoading}
      >
        {blockLoading ? (
          <Loader2 size={17} className="profile-spinner" />
        ) : (
          "Unblock User"
        )}
      </button>

      <button
        className="public-cancel-block"
        onClick={() => setShowUnblockConfirm(false)}
        disabled={blockLoading}
      >
        Cancel
      </button>
    </div>
  </div>
)}
    </div>
  );
}

export default PublicProfile;
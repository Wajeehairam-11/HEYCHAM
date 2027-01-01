import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Edit3,
  Camera,
  Settings,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Mail,
  AtSign,
  Image as ImageIcon,
  Play,
  Heart,
  Eye,
  Save,
  Users,
  MoreHorizontal,
Pencil,
Trash2,
} from "lucide-react";

import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Profile.css";

function Profile() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const timerRef = useRef(null);

  const [profile, setProfile] = useState(user || {});
  const [highlights, setHighlights] = useState([]);
const highlightCoverInputRef = useRef(null);
const [selectedHighlightId, setSelectedHighlightId] = useState(null);
const [coverUploading, setCoverUploading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
const [editingHighlight, setEditingHighlight] = useState(null);
const [editHighlightTitle, setEditHighlightTitle] = useState("");
const [highlightSaving, setHighlightSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // EMAIL CHANGE
const [newEmail, setNewEmail] = useState("");
const [emailOtp, setEmailOtp] = useState("");
const [emailOtpSent, setEmailOtpSent] = useState(false);
const [emailSending, setEmailSending] = useState(false);
const [emailVerifying, setEmailVerifying] = useState(false);

  const [connections, setConnections] = useState([]);
const [connectionsType, setConnectionsType] = useState("");
const [connectionsLoading, setConnectionsLoading] = useState(false);
const [connectionsError, setConnectionsError] = useState("");

  const [form, setForm] = useState({
    name: user?.name || user?.fullName || "",
    username: user?.username || "",
    bio: user?.bio || "",
  });

  const [activeHighlight, setActiveHighlight] = useState(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  // LOAD PROFILE
const profileLoadedRef = useRef(false);
const highlightsLoadedRef = useRef(false);

const loadProfile = useCallback(async () => {
  try {
    const response = await API.get("/profile/me");
    const data = response.data.user;

    if (!data) throw new Error("Profile data not found.");

    setProfile(data);

    setForm({
      name: data.name || data.fullName || "",
      username: data.username || "",
      bio: data.bio || "",
    });

    updateUser(data);
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to load your profile."
    );
  } finally {
    setLoading(false);
  }
}, [updateUser]);

// LOAD REAL HIGHLIGHTS
const loadHighlights = useCallback(async (showLoader = false) => {
  try {
    if (showLoader) setHighlightsLoading(true);

    const response = await API.get("/stories/highlights");

    setHighlights(response.data.highlights || []);
  } catch (err) {
    console.error("Highlights loading error:", err);
  } finally {
    setHighlightsLoading(false);
  }
}, []);

// INITIAL LOAD
useEffect(() => {
  if (!profileLoadedRef.current) {
    profileLoadedRef.current = true;
    loadProfile();
  }

  if (!highlightsLoadedRef.current) {
    highlightsLoadedRef.current = true;
    loadHighlights(true);
  }
}, [loadProfile, loadHighlights]);

// REFRESH HIGHLIGHTS AFTER STORY IS ADDED
useEffect(() => {
  const refresh = () => loadHighlights(false);

  window.addEventListener("heycham:highlights-updated", refresh);

  return () => {
    window.removeEventListener("heycham:highlights-updated", refresh);
  };
}, [loadHighlights]);

  // PROFILE FORM
  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
     const response = await API.patch("/profile/me", form);

console.log("SENT NAME:", form.name);
console.log("SAVED NAME:", response.data.user?.name);
console.log("PROFILE RESPONSE:", response.data);

      setProfile(response.data.user);
      updateUser(response.data.user);

      setEditing(false);
      setSuccess("Profile updated successfully.");

      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  // SEND EMAIL CHANGE OTP
const handleSendEmailOtp = async () => {
  const email = newEmail.trim().toLowerCase();

  if (!email) {
    setError("Please enter your new email address.");
    return;
  }

  setEmailSending(true);
  setError("");
  setSuccess("");

  try {
    const response = await API.post("/profile/email-change/request", {
      email,
    });

    setEmailOtpSent(true);
    setSuccess(
      response.data.message || "Verification OTP sent to your new email."
    );
  } catch (err) {
    setError(
      err.response?.data?.message || "Unable to send verification OTP."
    );
  } finally {
    setEmailSending(false);
  }
};


// VERIFY EMAIL CHANGE OTP
const handleVerifyEmailOtp = async () => {
  if (!/^\d{6}$/.test(emailOtp.trim())) {
    setError("Please enter a valid 6-digit OTP.");
    return;
  }

  setEmailVerifying(true);
  setError("");
  setSuccess("");

  try {
    await API.post("/profile/email-change/verify", {
      otp: emailOtp.trim(),
    });

    const updatedProfile = {
      ...profile,
      email: newEmail.trim().toLowerCase(),
    };

    setProfile(updatedProfile);
    updateUser(updatedProfile);

    setNewEmail("");
    setEmailOtp("");
    setEmailOtpSent(false);

    setSuccess("Email address updated successfully.");
  } catch (err) {
    setError(
      err.response?.data?.message || "Email verification failed."
    );
  } finally {
    setEmailVerifying(false);
  }
};

  const handleHighlightCover = async (e) => {
  const file = e.target.files?.[0];

  if (!file || !selectedHighlightId) return;

  const formData = new FormData();
  formData.append("cover", file);

  try {
    setCoverUploading(true);

    await API.put(
      `/stories/highlights/${selectedHighlightId}/cover`,
      formData
    );

    await loadHighlights(false);
  } catch (err) {
    setError(
      err.response?.data?.message || "Unable to update highlight cover."
    );
  } finally {
    setCoverUploading(false);
    setSelectedHighlightId(null);
    e.target.value = "";
  }
};

// OPEN EDIT HIGHLIGHT
const openEditHighlight = () => {
  if (!activeHighlight) return;

  setEditingHighlight(activeHighlight);
  setEditHighlightTitle(activeHighlight.title || "");
  setHighlightMenuOpen(false);
};

// SAVE HIGHLIGHT TITLE
const handleUpdateHighlight = async () => {
  const title = editHighlightTitle.trim();

  if (!title) {
    setError("Highlight title cannot be empty.");
    return;
  }

  try {
    setHighlightSaving(true);

    await API.patch(
      `/stories/highlights/${editingHighlight._id}`,
      { title }
    );

    await loadHighlights(false);

    setActiveHighlight((prev) =>
      prev?._id === editingHighlight._id
        ? { ...prev, title }
        : prev
    );

    setEditingHighlight(null);
    setSuccess("Highlight updated successfully.");
    setTimeout(() => setSuccess(""), 3000);
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to update highlight."
    );
  } finally {
    setHighlightSaving(false);
  }
};

// DELETE COMPLETE HIGHLIGHT
const handleDeleteHighlight = async () => {
  if (!activeHighlight) return;

  const confirmed = window.confirm(
    `Delete "${activeHighlight.title}" highlight?`
  );

  if (!confirmed) return;

  try {
    await API.delete(
      `/stories/highlights/${activeHighlight._id}`
    );

    setHighlights((prev) =>
      prev.filter((item) => item._id !== activeHighlight._id)
    );

    closeHighlight();

    setHighlightMenuOpen(false);
    setSuccess("Highlight deleted successfully.");
    setTimeout(() => setSuccess(""), 3000);
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to delete highlight."
    );
  }
};

// REMOVE INDIVIDUAL STORY
const handleRemoveHighlightStory = async (story) => {
  if (!editingHighlight) return;

  const storyId = story.originalStory || story._id;

  const confirmed = window.confirm(
    "Remove this story from the highlight?"
  );

  if (!confirmed) return;

  try {
    await API.delete(
      `/stories/highlights/${editingHighlight._id}/stories/${storyId}`
    );

    const updatedHighlights = await API.get("/stories/highlights");
    const freshHighlights = updatedHighlights.data.highlights || [];

    setHighlights(freshHighlights);

    const updatedHighlight = freshHighlights.find(
      (item) => item._id === editingHighlight._id
    );

    if (!updatedHighlight || !updatedHighlight.stories?.length) {
      setEditingHighlight(null);
      closeHighlight();
      return;
    }

    setEditingHighlight(updatedHighlight);
    setActiveHighlight(updatedHighlight);

    setActiveStoryIndex((prev) =>
      Math.min(prev, updatedHighlight.stories.length - 1)
    );

    setSuccess("Story removed from highlight.");
    setTimeout(() => setSuccess(""), 3000);
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to remove story."
    );
  }
};

  const handleEdit = () => {
    setForm({
      name: profile?.name || profile?.fullName || "",
      username: profile?.username || "",
      bio: profile?.bio || "",
    });

    setError("");
    setSuccess("");
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);

    setForm({
      name: profile?.name || profile?.fullName || "",
      username: profile?.username || "",
      bio: profile?.bio || "",
    });

    setError("");
  };

  // PROFILE PHOTO UPLOAD
  const handleAvatar = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("avatar", file);

    setUploading(true);
    setError("");

    try {
      const response = await API.post(
        "/profile/avatar",
        formData
      );

      setProfile(response.data.user);
      updateUser(response.data.user);

      setSuccess("Profile photo updated successfully.");

      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to upload profile photo."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // REMOVE PROFILE PHOTO
const handleRemoveAvatar = async () => {
  if (!profile?.avatar) return;

  const confirmed = window.confirm(
    "Are you sure you want to remove your profile photo?"
  );

  if (!confirmed) return;

  try {
    setUploading(true);
    setError("");

    const response = await API.delete("/profile/avatar");

    setProfile(response.data.user);
    updateUser(response.data.user);

    setSuccess("Profile photo removed successfully.");

    setTimeout(() => setSuccess(""), 3000);

  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to remove profile photo."
    );
  } finally {
    setUploading(false);
  }
};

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
  } catch (error) {
    setConnectionsError(
      error.response?.data?.message || "Unable to load this list."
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

const openUserProfile = (person) => {
  const username = person?.usernameDisplay || person?.username;

  if (!username) return;

  closeConnections();

  navigate(`/user/${encodeURIComponent(username)}`);
};

  // PROFILE COUNTS - REAL DATA ONLY
  
  const followersCount =
    profile?.followersCount ??
    profile?.followers?.length ??
    0;

  const followingCount =
    profile?.followingCount ??
    profile?.following?.length ??
    0;

  const displayName =
    profile?.name ||
    profile?.fullName ||
    profile?.username ||
    "User";

  const initials = displayName.charAt(0).toUpperCase();

  // HIGHLIGHT VIEWER
  const currentHighlightStory =
    activeHighlight?.stories?.[activeStoryIndex];

  const closeHighlight = () => {
    clearTimeout(timerRef.current);

    setActiveHighlight(null);
    setActiveStoryIndex(0);
  };

  const nextHighlightStory = () => {
    if (!activeHighlight?.stories?.length) return;

    if (
      activeStoryIndex <
      activeHighlight.stories.length - 1
    ) {
      setActiveStoryIndex((prev) => prev + 1);
    } else {
      closeHighlight();
    }
  };

  const previousHighlightStory = () => {
    if (activeStoryIndex > 0) {
      setActiveStoryIndex((prev) => prev - 1);
    }
  };

  useEffect(() => {
    if (!activeHighlight || !currentHighlightStory) return;

    clearTimeout(timerRef.current);

    const duration =
      currentHighlightStory.type === "video" ? 15000 : 5000;

    timerRef.current = setTimeout(
      nextHighlightStory,
      duration
    );

    return () => clearTimeout(timerRef.current);
  }, [activeHighlight, activeStoryIndex]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!activeHighlight) return;

      if (e.key === "Escape") closeHighlight();
      if (e.key === "ArrowRight") nextHighlightStory();
      if (e.key === "ArrowLeft") previousHighlightStory();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeHighlight, activeStoryIndex]);

  const openHighlight = (highlight) => {
    if (!highlight?.stories?.length) return;

    setActiveHighlight(highlight);
    setActiveStoryIndex(0);
  };

  if (loading) {
    return (
      <div className="ig-profile-loading">
        <LoaderCircle className="ig-spin" size={30} />
        <span>Loading your profile...</span>
      </div>
    );
  }

  return (
    <div className="ig-profile-page">

      <main className="ig-profile-container">

        {/* PROFILE HEADER */}

        <section className="ig-profile-header">

          <div className="ig-profile-avatar-column">

            <div className="ig-profile-avatar-wrapper">

              <div className={`ig-profile-avatar ${highlights.length > 0 ? "has-story" : ""}`}>

                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={displayName}
                  />
                ) : (
                  <span>{initials}</span>
                )}

              </div>

              <button
                className="ig-avatar-edit"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                title="Change profile photo"
              >
                {uploading ? (
                  <LoaderCircle
                    size={17}
                    className="ig-spin"
                  />
                ) : (
                  <Camera size={17} />
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleAvatar}
              />

            </div>

          </div>

          <div className="ig-profile-information">

            <div className="ig-profile-topline">

              <h1>@{profile?.usernameDisplay || profile?.username || "username"}</h1>

              <button
                className="ig-edit-button"
                onClick={handleEdit}
              >
                <Edit3 size={16} />
                Edit profile
              </button>

              <button
                className="ig-settings-button"
                onClick={() => navigate("/settings")}
                title="Settings"
              >
                <Settings size={19} />
              </button>

            </div>

            <div className="ig-profile-stats">
  <button
    type="button"
    onClick={() => openConnections("followers")}
    className="ig-profile-stat-btn"
  >
    <strong>{followersCount}</strong>
    <span>followers</span>
  </button>

  <button
    type="button"
    onClick={() => openConnections("following")}
    className="ig-profile-stat-btn"
  >
    <strong>{followingCount}</strong>
    <span>following</span>
  </button>
</div>

            <div className="ig-profile-bio">

              <h2>{displayName}</h2>

              <p>
                {profile?.bio ||
                  "Add a little introduction about yourself."}
              </p>

              {profile?.email && (
                <div className="ig-profile-email">
                  <Mail size={14} />
                  {profile.email}
                </div>
              )}

            </div>

          </div>

        </section>

        {/* FEEDBACK */}

        {error && (
          <div className="ig-profile-feedback error">
            {error}
            <button onClick={() => setError("")}>
              <X size={15} />
            </button>
          </div>
        )}

        {success && (
          <div className="ig-profile-feedback success">
            {success}
          </div>
        )}

        {/* EDIT PROFILE */}

        {editing && (
          <section className="ig-edit-panel">

            <div className="ig-edit-heading">
              <h3>Edit Profile</h3>

              <button onClick={handleCancel}>
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              {/* PROFILE PHOTO OPTIONS */}
<div className="ig-edit-avatar-section">

  <div className="ig-edit-avatar-preview">
    {profile?.avatar ? (
      <img src={profile.avatar} alt="Profile" />
    ) : (
      <span>{initials}</span>
    )}
  </div>

  <div className="ig-edit-avatar-actions">

    <strong>Profile Photo</strong>

    <button
      type="button"
      onClick={() => fileInputRef.current?.click()}
      disabled={uploading}
    >
      <Camera size={15} />
      {uploading ? "Please wait..." : "Change Photo"}
    </button>

    {profile?.avatar && (
      <button
        type="button"
        onClick={handleRemoveAvatar}
        disabled={uploading}
        className="ig-remove-avatar-btn"
      >
        <Trash2 size={15} />
        Remove Photo
      </button>
    )}

  </div>
</div>

{/* CHANGE EMAIL */}
<div className="ig-email-change-section">
  <label>Current Email</label>

  <div className="ig-current-email">
    <Mail size={15} />
    <span>{profile?.email || "No email available"}</span>
  </div>

  <label>New Email Address</label>

  <div className="ig-email-input-row">
    <input
      type="email"
      value={newEmail}
      onChange={(e) => {
        setNewEmail(e.target.value);
        setEmailOtpSent(false);
        setEmailOtp("");
      }}
      placeholder="Enter your new email"
      disabled={emailSending || emailVerifying}
    />

    <button
      type="button"
      onClick={handleSendEmailOtp}
      disabled={emailSending || emailVerifying || !newEmail.trim()}
    >
      {emailSending ? "Sending..." : "Send OTP"}
    </button>
  </div>

  {emailOtpSent && (
    <>
      <label>Enter 6-digit OTP</label>

      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        value={emailOtp}
        onChange={(e) =>
          setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
        }
        placeholder="Enter verification OTP"
        disabled={emailVerifying}
      />

      <button
        type="button"
        className="ig-save-btn"
        onClick={handleVerifyEmailOtp}
        disabled={emailVerifying || emailOtp.length !== 6}
      >
        {emailVerifying ? "Verifying..." : "Verify & Change Email"}
      </button>
    </>
  )}
</div>

              <label>Display Name</label>

              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                maxLength={60}
                required
              />

              <label>Username</label>

              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                minLength={3}
                maxLength={20}
                required
              />

              <label>Bio</label>

              <textarea
                name="bio"
                value={form.bio}
                onChange={handleChange}
                maxLength={160}
                rows={3}
                placeholder="Write something about yourself..."
              />

              <div className="ig-bio-counter">
                {form.bio.length}/160
              </div>

              <div className="ig-edit-actions">

                <button
                  type="button"
                  onClick={handleCancel}
                  className="ig-cancel-btn"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="ig-save-btn"
                >
                  {saving ? (
                    <LoaderCircle
                      size={16}
                      className="ig-spin"
                    />
                  ) : (
                    <Save size={16} />
                  )}

                  {saving ? "Saving..." : "Save Changes"}
                </button>

              </div>

            </form>

          </section>
        )}

        {/* STORY HIGHLIGHTS */}

        <section className="ig-highlights-section">

          <div className="ig-highlights-list">
<input
  type="file"
  accept="image/*"
  ref={highlightCoverInputRef}
  onChange={handleHighlightCover}
  style={{ display: "none" }}
/>

            {highlightsLoading ? (
              <div className="ig-highlights-loading">
                <LoaderCircle
                  size={20}
                  className="ig-spin"
                />
              </div>
            ) : (
              highlights.map((highlight) => {

                const cover =
                  highlight.cover ||
                  highlight.stories?.[0]?.media?.[0]?.url;

               return (
  <div
    className="ig-highlight-item"
    key={highlight._id}
    onClick={() => openHighlight(highlight)}
  >
    <button
      type="button"
      className="ig-highlight-cover-edit"
      title="Change highlight cover"
      disabled={coverUploading}
      onClick={(e) => {
        e.stopPropagation();
        setSelectedHighlightId(highlight._id);
        highlightCoverInputRef.current?.click();
      }}
    >
      <Camera size={13} />
    </button>

    <div className="ig-highlight-circle">
      {cover ? (
        <img src={cover} alt={highlight.title} />
      ) : (
        <ImageIcon size={25} />
      )}
    </div>

    <span>{highlight.title}</span>
  </div>
);
              })
            )}

            {!highlightsLoading && highlights.length === 0 && (
              <div className="ig-no-highlights">
                <div className="ig-empty-highlight">
                  <Plus size={28} />
                </div>

                <span>New</span>
              </div>
            )}

          </div>

        </section>


        <div className="ig-profile-footer">
          HEYCHAM · Your space, your moments.
        </div>

      </main>

      {connectionsType && (
  <div
    className="connections-overlay"
    onClick={closeConnections}
  >
    <div
      className="connections-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="connections-header">
        <h3>
          {connectionsType === "followers"
            ? "Followers"
            : "Following"}
        </h3>

        <button onClick={closeConnections}>
          <X size={20} />
        </button>
      </div>

      <div className="connections-list">
        {connectionsLoading ? (
          <p className="connections-message">Loading...</p>
        ) : connectionsError ? (
          <p className="connections-message">
            {connectionsError}
          </p>
        ) : connections.length === 0 ? (
          <p className="connections-message">
            No {connectionsType} yet.
          </p>
        ) : (
          connections.map((person) => (
            <button
              type="button"
              className="connection-user"
              key={person._id}
              onClick={() => openUserProfile(person)}
            >
              <div className="connection-avatar">
                {person.avatar ? (
                  <img src={person.avatar} alt="" />
                ) : (
                  <span>
                    {(person.name || person.username)
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
              </div>

              <div className="connection-user-info">
                <strong>
                  {person.name || person.username}
                  {person.isVerified && " ✓"}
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

      {/* HIGHLIGHT STORY VIEWER */}

      {activeHighlight && currentHighlightStory && (

        <div className="ig-highlight-overlay">

          <div className="ig-highlight-viewer">

            <div className="ig-highlight-progress">

              {activeHighlight.stories.map((_, index) => (
                <div
                  className="ig-progress-track"
                  key={index}
                >
                  <div
                    className="ig-progress-fill"
                    style={{
                      width:
                        index < activeStoryIndex
                          ? "100%"
                          : index === activeStoryIndex
                            ? "100%"
                            : "0%",
                      animation:
                        index === activeStoryIndex
                          ? `${currentHighlightStory.type === "video"
                            ? "igStoryProgress 15s linear forwards"
                            : "igStoryProgress 5s linear forwards"}`
                          : "none",
                    }}
                  />
                </div>
              ))}

            </div>

            <div className="ig-viewer-header">

              <div className="ig-viewer-owner">

                <div className="ig-viewer-avatar">
                  {profile?.avatar ? (
                    <img src={profile.avatar} alt="" />
                  ) : (
                    initials
                  )}
                </div>

                <div>
                  <strong>{profile?.usernameDisplay || profile?.username}</strong>
                  <span>{activeHighlight.title}</span>
                </div>

              </div>

              <div className="ig-highlight-menu-wrapper">
  <button
    type="button"
    className="ig-highlight-menu-btn"
    onClick={() => setHighlightMenuOpen((prev) => !prev)}
    title="Highlight options"
  >
    <MoreHorizontal size={23} />
  </button>

  {highlightMenuOpen && (
    <div className="ig-highlight-dropdown">
      <button onClick={openEditHighlight}>
        <Pencil size={16} />
        Edit Highlight
      </button>

      <button
        className="danger"
        onClick={handleDeleteHighlight}
      >
        <Trash2 size={16} />
        Delete Highlight
      </button>
    </div>
  )}

  {/* EDIT HIGHLIGHT MODAL */}
{editingHighlight && (
  <div
    className="ig-edit-highlight-overlay"
    onClick={() => setEditingHighlight(null)}
  >
    <div
      className="ig-edit-highlight-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="ig-edit-highlight-header">
        <h3>Edit Highlight</h3>

        <button onClick={() => setEditingHighlight(null)}>
          <X size={20} />
        </button>
      </div>

      <label>Highlight Name</label>

      <input
        type="text"
        value={editHighlightTitle}
        onChange={(e) => setEditHighlightTitle(e.target.value)}
        maxLength={40}
        placeholder="Enter highlight name"
      />

      <button
        className="ig-highlight-save-btn"
        onClick={handleUpdateHighlight}
        disabled={highlightSaving}
      >
        {highlightSaving ? "Saving..." : "Save Changes"}
      </button>

      <div className="ig-edit-highlight-cover-section">
        <h4>Cover Photo</h4>

        <button
          type="button"
          onClick={() => {
            setSelectedHighlightId(editingHighlight._id);
            highlightCoverInputRef.current?.click();
          }}
          disabled={coverUploading}
        >
          <Camera size={16} />
          {coverUploading ? "Uploading..." : "Change Cover"}
        </button>
      </div>

      <div className="ig-edit-highlight-stories">
        <h4>Stories in this Highlight</h4>

        {editingHighlight.stories?.map((story, index) => (
          <div
            className="ig-edit-highlight-story"
            key={story._id || index}
          >
            <div className="ig-edit-highlight-story-preview">
              {story.media?.[0]?.url ? (
                story.type === "video" ? (
                  <video src={story.media[0].url} />
                ) : (
                  <img src={story.media[0].url} alt="" />
                )
              ) : (
                <ImageIcon size={20} />
              )}
            </div>

            <span>
              {story.caption || `Story ${index + 1}`}
            </span>

            <button
              type="button"
              onClick={() => handleRemoveHighlightStory(story)}
              title="Remove story"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  </div>
)}
</div>

              <button
                onClick={closeHighlight}
                className="ig-viewer-close"
              >
                <X size={25} />
              </button>

            </div>

            <div className="ig-viewer-media">

              {currentHighlightStory.type === "video" ? (
                <video
                  key={currentHighlightStory._id}
                  src={
                    currentHighlightStory.media?.[0]?.url
                  }
                  autoPlay
                  playsInline
                  onEnded={nextHighlightStory}
                />
              ) : currentHighlightStory.type === "photo" ? (
                <img
                  src={
                    currentHighlightStory.media?.[0]?.url
                  }
                  alt="Highlight"
                />
              ) : (
                <div className="ig-viewer-text-story">
                  {currentHighlightStory.caption}
                </div>
              )}

              <button
                className="ig-viewer-left"
                onClick={previousHighlightStory}
                aria-label="Previous story"
              />

              <button
                className="ig-viewer-right"
                onClick={nextHighlightStory}
                aria-label="Next story"
              />

              {currentHighlightStory.caption &&
                currentHighlightStory.type !== "text" && (
                  <div className="ig-viewer-caption">
                    {currentHighlightStory.caption}
                  </div>
                )}

            </div>

            <div className="ig-viewer-footer">
              <span>
                {activeStoryIndex + 1} /{" "}
                {activeHighlight.stories.length}
              </span>
              <span>
                <Play size={14} />
                {activeHighlight.title}
              </span>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export default Profile;
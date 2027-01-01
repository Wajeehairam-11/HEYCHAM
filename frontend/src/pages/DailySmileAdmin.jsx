import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  RefreshCw,
  Smile,
  Lightbulb,
  Laugh,
  Heart,
  CalendarDays,
  Layers,
  CheckCircle2,
  Clock3,
  X,
  Save,
  Send,
  ListPlus,
  AlertCircle,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import "./DailySmileAdmin.css";

const EMPTY_FORM = {
  type: "fact_comedy",
  category: "Funny Facts",
  title: "",
  content: "",
  factExplanation: "",
};

const TYPES = [
  { value: "fact_comedy", label: "Did You Know?" },
  { value: "daily_comedy", label: "Daily Comedy" },
  { value: "smile_therapy", label: "Smile Therapy" },
];

const CATEGORIES = [
  "Funny Facts",
  "Daily Comedy",
  "Relatable Humor",
  "Positive Vibes",
  "Cute Moments",
  "Life & Friendship",
];

function DailySmileAdmin() {
    const { user, loading: authLoading } = useAuth();

const isAdmin =
  user?.email?.toLowerCase() === "paisaura.official@gmail.com";
  const [posts, setPosts] = useState([]);
  const [todayPost, setTodayPost] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [mode, setMode] = useState("single");
  const [form, setForm] = useState(EMPTY_FORM);
  const [bulkForms, setBulkForms] = useState([{ ...EMPTY_FORM }]);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);

  const [activeTab, setActiveTab] = useState("all");
  const [feedback, setFeedback] = useState({
    type: "",
    text: "",
  });

  const showFeedback = (type, text) => {
    setFeedback({ type, text });

    window.setTimeout(() => {
      setFeedback({ type: "", text: "" });
    }, 4500);
  };

  const loadContent = async () => {
    try {
      setLoading(true);

      const [adminResponse, todayResponse] = await Promise.all([
        API.get("/daily-smile/admin"),
        API.get("/daily-smile/today"),
      ]);

      setPosts(adminResponse.data?.data || []);

      setTodayPost(
        todayResponse.data?.available
          ? todayResponse.data.data
          : null
      );
    } catch (error) {
      console.error("Daily Smile loading error:", error);

      showFeedback(
        "error",
        error.response?.data?.message ||
          "Unable to load Daily Smile content. Check admin access."
      );
    } finally {
      setLoading(false);
    }
  };

 useEffect(() => {
  if (authLoading) return;

  if (isAdmin) {
    loadContent();
  } else {
    setLoading(false);
  }
}, [isAdmin, authLoading]);

  const activeId = todayPost?._id;

  const upcomingPosts = useMemo(() => {
    return posts
      .filter(
        (post) =>
          post.isPublished &&
          !post.displayedAt &&
          post._id !== activeId
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt) - new Date(b.createdAt)
      );
  }, [posts, activeId]);

  const displayedPosts = useMemo(() => {
    return posts.filter((post) => Boolean(post.displayedAt));
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (activeTab === "active") {
      return todayPost ? [todayPost] : [];
    }

    if (activeTab === "upcoming") {
      return upcomingPosts;
    }

    if (activeTab === "used") {
      return [...displayedPosts].sort(
        (a, b) =>
          new Date(b.displayedAt) - new Date(a.displayedAt)
      );
    }

    return [...posts].sort(
      (a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );
  }, [
    activeTab,
    posts,
    todayPost,
    upcomingPosts,
    displayedPosts,
  ]);

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateBulkForm = (index, field, value) => {
    setBulkForms((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const addBulkForm = () => {
    if (bulkForms.length >= 50) {
      showFeedback("error", "Maximum 50 posts can be added at once.");
      return;
    }

    setBulkForms((previous) => [
      ...previous,
      { ...EMPTY_FORM },
    ]);
  };

  const removeBulkForm = (index) => {
    setBulkForms((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const submitSingle = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);

      const { data } = await API.post("/daily-smile", form);

      showFeedback(
        "success",
        data.message || "Post added to the queue."
      );

      setForm(EMPTY_FORM);
      await loadContent();
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to add post."
      );
    } finally {
      setSaving(false);
    }
  };

  const submitBulk = async (event) => {
    event.preventDefault();

    if (!bulkForms.length) {
      showFeedback("error", "Add at least one post.");
      return;
    }

    try {
      setSaving(true);

      const { data } = await API.post("/daily-smile/bulk", {
        items: bulkForms,
      });

      showFeedback(
        "success",
        data.message || "Posts added successfully."
      );

      setBulkForms([{ ...EMPTY_FORM }]);
      await loadContent();
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message ||
          "Unable to add bulk posts."
      );
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (post) => {
    setEditingId(post._id);

    setEditForm({
      type: post.type,
      category: post.category,
      title: post.title,
      content: post.content,
      factExplanation: post.factExplanation || "",
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const saveEdit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);

      const { data } = await API.patch(
        `/daily-smile/${editingId}`,
        editForm
      );

      showFeedback(
        "success",
        data.message || "Post updated successfully."
      );

      setEditingId(null);
      setEditForm(EMPTY_FORM);

      await loadContent();
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to update post."
      );
    } finally {
      setSaving(false);
    }
  };

  const deletePost = async (post) => {
    const confirmed = window.confirm(
      `Delete "${post.title}" permanently?`
    );

    if (!confirmed) return;

    try {
      const { data } = await API.delete(
        `/daily-smile/${post._id}`
      );

      showFeedback(
        "success",
        data.message || "Post deleted."
      );

      await loadContent();
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to delete post."
      );
    }
  };

  const getStatus = (post) => {
    if (post._id === activeId) return "Active Now";
    if (post.displayedAt) return "Already Displayed";
    if (post.isPublished) return "In Queue";
    return "Unpublished";
  };

  const getStatusClass = (post) => {
    if (post._id === activeId) return "active";
    if (post.displayedAt) return "used";
    if (post.isPublished) return "queued";
    return "inactive";
  };

  const getTypeLabel = (type) => {
    return (
      TYPES.find((item) => item.value === type)?.label ||
      "Daily Smile"
    );
  };
  if (authLoading) {
  return (
    <div className="ds-list-loading">
      Checking access...
    </div>
  );
}
  if (!isAdmin) {
  return (
    <div className="ds-unauthorized">
      <div>
        <AlertCircle size={35} />
        <h2>Access Restricted</h2>
        <p>This page is available only to the HEYCHAM admin.</p>
      </div>
    </div>
  );
}

  const getTypeIcon = (type) => {
    if (type === "fact_comedy") return Lightbulb;
    if (type === "daily_comedy") return Laugh;
    return Heart;
  };

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const renderPostFields = (
    values,
    onChange,
    prefix = ""
  ) => (
    <>
      <div className="ds-form-grid">
        <label>
          Content Type
          <select
            value={values.type}
            onChange={(e) =>
              onChange("type", e.target.value)
            }
          >
            {TYPES.map((type) => (
              <option
                key={type.value}
                value={type.value}
              >
                {type.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Category
          <select
            value={values.category}
            onChange={(e) =>
              onChange("category", e.target.value)
            }
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label>
        Title
        <input
          type="text"
          maxLength={120}
          placeholder="Enter an interesting title"
          value={values.title}
          onChange={(e) =>
            onChange("title", e.target.value)
          }
          required
        />
        <small>{values.title.length}/120 characters</small>
      </label>

      <label>
        Main Content
        <textarea
          rows={4}
          maxLength={1000}
          placeholder="Write the content users will see..."
          value={values.content}
          onChange={(e) =>
            onChange("content", e.target.value)
          }
          required
        />
        <small>{values.content.length}/1000 characters</small>
      </label>

      {values.type === "fact_comedy" && (
        <label>
          Fact Explanation
          <textarea
            rows={3}
            maxLength={1000}
            placeholder="Explain the fact (optional)"
            value={values.factExplanation}
            onChange={(e) =>
              onChange("factExplanation", e.target.value)
            }
          />
          <small>
            {values.factExplanation.length}/1000 characters
          </small>
        </label>
      )}
    </>
  );

  const stats = [
    {
      label: "Total Posts",
      value: posts.length,
      icon: Layers,
      color: "peach",
    },
    {
      label: "Active Now",
      value: todayPost ? 1 : 0,
      icon: CheckCircle2,
      color: "green",
    },
    {
      label: "Upcoming Queue",
      value: upcomingPosts.length,
      icon: Clock3,
      color: "purple",
    },
    {
      label: "Already Displayed",
      value: displayedPosts.length,
      icon: CalendarDays,
      color: "rose",
    },
  ];

  return (
    <div className="daily-admin-page">
      <div className="ds-admin-container">

        <header className="ds-admin-header">
          <div>
            <span className="ds-eyebrow">
              HEYCHAM CONTENT MANAGEMENT
            </span>

            <h1>
              Daily Smile <span>Studio</span>
            </h1>

            <p>
              Keep the smiles coming. Add content once and let
              HEYCHAM handle the daily rotation.
            </p>
          </div>

          <button
            className="ds-refresh-btn"
            onClick={loadContent}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "ds-spinning" : ""}
            />
            Refresh
          </button>
        </header>

        {feedback.text && (
          <div className={`ds-feedback ${feedback.type}`}>
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertCircle size={18} />
            )}

            <span>{feedback.text}</span>

            <button
              onClick={() =>
                setFeedback({ type: "", text: "" })
              }
            >
              <X size={17} />
            </button>
          </div>
        )}

        <section className="ds-stats-grid">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                className={`ds-stat-card ${stat.color}`}
                key={stat.label}
              >
                <div className="ds-stat-icon">
                  <Icon size={21} />
                </div>

                <div>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              </div>
            );
          })}
        </section>

        <section className="ds-active-section">
          <div className="ds-section-heading">
            <div>
              <span className="ds-eyebrow">LIVE CONTENT</span>
              <h2>Currently Showing</h2>
            </div>

            <span className="ds-live-badge">
              <i />
              LIVE
            </span>
          </div>

          {todayPost ? (
            <div className="ds-current-card">
              <div className="ds-current-icon">
                {(() => {
                  const Icon = getTypeIcon(todayPost.type);
                  return <Icon size={28} />;
                })()}
              </div>

              <div className="ds-current-content">
                <span>{getTypeLabel(todayPost.type)}</span>
                <h3>{todayPost.title}</h3>
                <p>{todayPost.content}</p>

                <small>
                  Category: {todayPost.category}
                </small>

                <small>
                  Expires: {formatDate(todayPost.displayUntil)}
                </small>
              </div>
            </div>
          ) : (
            <div className="ds-no-active">
              <Smile size={30} />
              <h3>No active Daily Smile</h3>
              <p>
                Add content to the queue. The scheduler will
                activate the next available post.
              </p>
            </div>
          )}
        </section>

        <section className="ds-editor-section">
          <div className="ds-section-heading">
            <div>
              <span className="ds-eyebrow">
                CONTENT CREATION
              </span>
              <h2>
                {editingId ? "Edit Post" : "Add New Content"}
              </h2>
            </div>
          </div>

          {editingId ? (
            <form
              className="ds-form-card"
              onSubmit={saveEdit}
            >
              {renderPostFields(
                editForm,
                (field, value) =>
                  setEditForm((previous) => ({
                    ...previous,
                    [field]: value,
                  }))
              )}

              <div className="ds-form-actions">
                <button
                  type="button"
                  className="ds-cancel-btn"
                  onClick={() => {
                    setEditingId(null);
                    setEditForm(EMPTY_FORM);
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="ds-primary-btn"
                  disabled={saving}
                >
                  <Save size={17} />
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="ds-mode-tabs">
                <button
                  className={mode === "single" ? "selected" : ""}
                  onClick={() => setMode("single")}
                >
                  <Plus size={17} />
                  Single Post
                </button>

                <button
                  className={mode === "bulk" ? "selected" : ""}
                  onClick={() => setMode("bulk")}
                >
                  <ListPlus size={17} />
                  Bulk Add
                </button>
              </div>

              {mode === "single" ? (
                <form
                  className="ds-form-card"
                  onSubmit={submitSingle}
                >
                  {renderPostFields(form, updateForm)}

                  <div className="ds-form-footer">
                    <p>
                      <Clock3 size={15} />
                      This post will automatically enter the
                      upcoming queue.
                    </p>

                    <button
                      type="submit"
                      className="ds-primary-btn"
                      disabled={saving}
                    >
                      <Send size={17} />
                      {saving ? "Adding..." : "Add to Queue"}
                    </button>
                  </div>
                </form>
              ) : (
                <form
                  className="ds-form-card"
                  onSubmit={submitBulk}
                >
                  <div className="ds-bulk-heading">
                    <div>
                      <h3>Prepare your content batch</h3>
                      <p>
                        Add multiple posts in one go. Maximum
                        50 posts per batch.
                      </p>
                    </div>

                    <span>
                      {bulkForms.length}/50
                    </span>
                  </div>

                  {bulkForms.map((item, index) => (
                    <div
                      className="ds-bulk-item"
                      key={index}
                    >
                      <div className="ds-bulk-item-heading">
                        <h4>Post {index + 1}</h4>

                        {bulkForms.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeBulkForm(index)}
                            className="ds-remove-btn"
                            title="Remove post"
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>

                      {renderPostFields(
                        item,
                        (field, value) =>
                          updateBulkForm(index, field, value)
                      )}
                    </div>
                  ))}

                  <div className="ds-bulk-actions">
                    <button
                      type="button"
                      className="ds-add-another-btn"
                      onClick={addBulkForm}
                      disabled={bulkForms.length >= 50}
                    >
                      <Plus size={17} />
                      Add Another Post
                    </button>

                    <button
                      type="submit"
                      className="ds-primary-btn"
                      disabled={saving}
                    >
                      <Send size={17} />
                      {saving
                        ? "Uploading..."
                        : `Add ${bulkForms.length} Posts to Queue`}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>

        <section className="ds-posts-section">
          <div className="ds-section-heading">
            <div>
              <span className="ds-eyebrow">
                CONTENT LIBRARY
              </span>
              <h2>Manage Posts</h2>
            </div>

            <span className="ds-total-label">
              {posts.length} posts
            </span>
          </div>

          <div className="ds-filter-tabs">
            {[
              ["all", "All Posts"],
              ["active", "Active"],
              ["upcoming", "Upcoming"],
              ["used", "Displayed"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={
                  activeTab === value ? "selected" : ""
                }
                onClick={() => setActiveTab(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="ds-list-loading">
              <RefreshCw className="ds-spinning" size={24} />
              <p>Loading content...</p>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="ds-empty-library">
              <Layers size={34} />
              <h3>No posts found</h3>
              <p>
                Content added to your library will appear here.
              </p>
            </div>
          ) : (
            <div className="ds-post-list">
              {filteredPosts.map((post) => {
                const Icon = getTypeIcon(post.type);

                return (
                  <article
                    className="ds-post-row"
                    key={post._id}
                  >
                    <div className="ds-post-icon">
                      <Icon size={21} />
                    </div>

                    <div className="ds-post-details">
                      <div className="ds-post-topline">
                        <span>{getTypeLabel(post.type)}</span>

                        <span
                          className={`ds-status ${getStatusClass(post)}`}
                        >
                          {getStatus(post)}
                        </span>
                      </div>

                      <h3>{post.title}</h3>

                      <p>{post.content}</p>

                      <div className="ds-post-meta">
                        <span>{post.category}</span>

                        <span>
                          Added: {formatDate(post.createdAt)}
                        </span>

                        {post.displayedAt && (
                          <span>
                            Displayed: {formatDate(post.displayedAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ds-post-actions">
                      <button
                        type="button"
                        onClick={() => startEditing(post)}
                        title="Edit post"
                      >
                        <Edit3 size={17} />
                      </button>

                      <button
                        type="button"
                        className="delete"
                        onClick={() => deletePost(post)}
                        title="Delete post"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="ds-admin-footer">
          <Heart size={15} />
          Daily Smile scheduler manages the 24-hour rotation
          automatically.
        </footer>
      </div>
    </div>
  );
}

export default DailySmileAdmin;
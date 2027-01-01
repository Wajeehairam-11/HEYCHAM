import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
  Layers3,
} from "lucide-react";

import api from "../services/api";
import "./PlayZoneAdmin.css";

const CONTENT_TYPES = [
  { id: "dailyQuiz", label: "Daily Quiz", description: "Daily multiple-choice quiz" },
  { id: "dailyMystery", label: "Daily Mystery", description: "Daily mystery challenge" },
  { id: "sundayMystery", label: "Sunday Master Mystery", description: "Weekly mystery challenge" },
];

const QUIZ_CATEGORIES = [
  "General Knowledge",
  "Movies",
  "Sports",
  "Science",
  "Technology",
  "History",
  "Mixed",
];

const PUZZLE_CATEGORIES = [
  "Detective Case",
  "Crime Scene",
  "Logical Deduction",
  "Hidden Clues",
  "Mathematical Mystery",
  "Code Breaking",
  "Psychological Puzzle",
  "Observation",
  "Impossible Case",
];

const DIFFICULTIES = [
  "Tricky",
  "Hard",
  "Expert",
  "Master Mystery",
];

const EMPTY_FORM = {
  title: "",
  category: "General Knowledge",
  description: "",
  prompt: "",
  difficulty: "Hard",
  acceptedAnswers: "",
  hints: "",
  explanation: "",
  points: 25,
  rewardPoints: 100,
  instructions: "",
  durationSeconds: 300,
  publishAt: "",
  expiresAt: "",
  questionsJson: JSON.stringify(
    [
      {
        question: "",
        options: ["", "", "", ""],
        correctOption: 0,
        explanation: "",
        points: 10,
      },
    ],
    null,
    2
  ),
};

const dateToInput = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

const getPayload = (form, type) => {
  const common = {
    title: form.title.trim(),
    publishAt: new Date(form.publishAt).toISOString(),
    expiresAt: new Date(form.expiresAt).toISOString(),
  };

  if (type === "dailyQuiz") {
    let questions;

    try {
      questions = JSON.parse(form.questionsJson);
    } catch {
      throw new Error("Questions JSON is invalid.");
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("Add at least one quiz question.");
    }

    return {
      ...common,
      category: form.category,
      description: form.description,
      durationSeconds: Number(form.durationSeconds),
      questions,
    };
  }

  const acceptedAnswers = form.acceptedAnswers
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const hints = form.hints
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);

  const puzzle = {
    ...common,
    prompt: form.prompt.trim(),
    category: form.category,
    difficulty: form.difficulty,
    acceptedAnswers,
    hints,
    explanation: form.explanation.trim(),
    points: Number(form.points),
  };

  if (type === "sundayMystery") {
    puzzle.instructions = form.instructions.trim();
    puzzle.rewardPoints = Number(form.rewardPoints);
  }

  return puzzle;
};

const getFormFromItem = (item, type) => ({
  ...EMPTY_FORM,
  title: item.title || "",
  category: item.category || (
    type === "dailyQuiz"
      ? "General Knowledge"
      : "Logical Deduction"
  ),
  description: item.description || "",
  prompt: item.prompt || "",
  difficulty: item.difficulty || "Hard",
  acceptedAnswers: (item.acceptedAnswers || []).join(", "),
  hints: (item.hints || []).join("\n"),
  explanation: item.explanation || "",
  points: item.points ?? 25,
  rewardPoints: item.rewardPoints ?? 100,
  instructions: item.instructions || "",
  durationSeconds: item.durationSeconds ?? 300,
  publishAt: dateToInput(item.publishAt),
  expiresAt: dateToInput(item.expiresAt),
  questionsJson: JSON.stringify(item.questions || [], null, 2),
});

function PlayZoneAdmin() {
  const [overview, setOverview] = useState(null);
  const [content, setContent] = useState([]);
  const [activeType, setActiveType] = useState("dailyQuiz");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const activeLabel =
    CONTENT_TYPES.find((item) => item.id === activeType)?.label || "";

  const fetchOverview = useCallback(async () => {
    const { data } = await api.get("/admin/content/overview");
    setOverview(data);
  }, []);

  const fetchContent = useCallback(async () => {
    const { data } = await api.get(`/admin/content/${activeType}`);
    setContent(data.content || []);
  }, [activeType]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await Promise.all([
        fetchOverview(),
        fetchContent(),
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load Play Zone content."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchOverview, fetchContent]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const filteredContent = useMemo(() => {
    return content.filter((item) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        item.title?.toLowerCase().includes(searchText) ||
        item.prompt?.toLowerCase().includes(searchText) ||
        item.category?.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [content, search, statusFilter]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      category:
        activeType === "dailyQuiz"
          ? "General Knowledge"
          : "Logical Deduction",
    });
    setError("");
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm(getFormFromItem(item, activeType));
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingItem(null);
    setError("");
  };

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.title.trim()) {
      setError("Please enter a title.");
      return;
    }

    if (!form.publishAt || !form.expiresAt) {
      setError("Publish date and expiry date are required.");
      return;
    }

    if (
      new Date(form.expiresAt) <= new Date(form.publishAt)
    ) {
      setError("Expiry date must be after publish date.");
      return;
    }

    try {
      setSaving(true);

      const payload = getPayload(form, activeType);

      if (editingItem) {
        await api.put(
          `/admin/content/${activeType}/${editingItem._id}`,
          payload
        );

        setSuccess("Content updated successfully.");
      } else {
        await api.post(
          `/admin/content/${activeType}`,
          payload
        );

        setSuccess("Content created successfully.");
      }

      closeForm();
      await refreshData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save content."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Delete "${item.title}" permanently? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      await api.delete(
        `/admin/content/${activeType}/${item._id}`
      );

      setSuccess("Content deleted successfully.");
      await refreshData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete content."
      );
    }
  };

  const handlePublish = async (item) => {
    const shouldPublish = !item.isPublished;

    const confirmed = window.confirm(
      shouldPublish
        ? `Publish "${item.title}" now?`
        : `Unpublish "${item.title}"?`
    );

    if (!confirmed) return;

    try {
      await api.patch(
        `/admin/content/${activeType}/${item._id}/publish`,
        { isPublished: shouldPublish }
      );

      setSuccess(
        shouldPublish
          ? "Content published successfully."
          : "Content unpublished successfully."
      );

      await refreshData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to change publishing status."
      );
    }
  };

  const getCount = (type) => {
  return overview?.items?.find(
    (item) => item.type === type
  );
};

  return (
    <div className="pza-page">

      <div className="pza-heading">
        <div>
          <span className="pza-eyebrow">
            HEYCHAM CONTROL CENTER
          </span>

          <h1>Play Zone Admin</h1>

          <p>
            Manage Daily Quiz, Daily Mystery and Sunday Master Mystery.
          </p>
        </div>
      </div>

      {error && (
        <div className="pza-alert pza-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="pza-alert pza-success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
          <button onClick={() => setSuccess("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <section className="pza-stats">
        {[
          {
            label: "Total Content",
            value: overview?.totals?.total ?? "—",
            icon: Layers3,
          },
          {
            label: "Published",
            value: overview?.totals?.published ?? "—",
            icon: CheckCircle2,
          },
          {
            label: "Scheduled",
            value: overview?.totals?.upcoming ?? "—",
            icon: CalendarDays,
          },
          {
            label: "Available",
            value: overview?.totals?.available ?? "—",
            icon: FilePlus2,
          },
          {
            label: "Used",
            value: overview?.totals?.used ?? "—",
            icon: Activity,
          },
          {
            label: "Expired",
            value: overview?.totals?.expired ?? "—",
            icon: Clock,
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="pza-stat-card" key={stat.label}>
              <span className="pza-stat-icon">
                <Icon size={19} />
              </span>

              <div>
                <strong>{stat.value}</strong>
                <small>{stat.label}</small>
              </div>
            </div>
          );
        })}
      </section>

      <section className="pza-inventory">
        <div className="pza-section-heading">
          <div>
            <h2>Content Inventory</h2>
            <p>Live inventory from your database.</p>
          </div>
        </div>

        <div className="pza-inventory-grid">
          {CONTENT_TYPES.map((type) => {
            const item = getCount(type.id);

            return (
              <button
                key={type.id}
                className={`pza-inventory-card ${
                  activeType === type.id ? "selected" : ""
                }`}
                onClick={() => {
                  setActiveType(type.id);
                  setSearch("");
                  setStatusFilter("All");
                  setShowForm(false);
                }}
              >
                <div className="pza-inventory-top">
                  <span>{type.label}</span>

                  <span
                    className={`pza-stock ${
                      item?.status === "healthy"
                        ? "healthy"
                        : item?.status === "low_stock"
                        ? "low"
                        : "empty"
                    }`}
                  >
                    {item?.stockStatus === "healthy"
  ? "Healthy"
  : item?.stockStatus === "low_stock"
  ? "Low stock"
  : item?.stockStatus === "out_of_stock"
  ? "Out of stock"
  : overview
  ? "No data"
  : "Loading"}
                  </span>
                </div>

                <strong>{item?.total ?? "—"}</strong>

                <small>
                  {type.description}
                </small>

                <div className="pza-inventory-bottom">
                  <span>Published: {item?.published ?? 0}</span>
                  <span>Available: {item?.available ?? 0}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="pza-management">

        <div className="pza-management-heading">
          <div>
            <span className="pza-eyebrow">
              CONTENT MANAGEMENT
            </span>

            <h2>{activeLabel}</h2>

            <p>
              Create, edit, preview and manage your content.
            </p>
          </div>

          <button
            className="pza-primary-button"
            onClick={openCreate}
          >
            <Plus size={18} />
            Add Content
          </button>
        </div>

        <div className="pza-toolbar">
          <label className="pza-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search content..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Published">Published</option>
            <option value="Used">Used</option>
            <option value="Expired">Expired</option>
          </select>
        </div>

        {loading ? (
          <div className="pza-empty">
            Loading content...
          </div>
        ) : filteredContent.length === 0 ? (
          <div className="pza-empty">
            <Layers3 size={34} />
            <h3>No content found</h3>
            <p>
              No matching records exist in this section.
              Create your first content to get started.
            </p>
            <button
              className="pza-primary-button"
              onClick={openCreate}
            >
              <Plus size={17} />
              Create Content
            </button>
          </div>
        ) : (
          <div className="pza-content-list">
            {filteredContent.map((item) => (
              <article
                className="pza-content-card"
                key={item._id}
              >
                <div className="pza-content-main">
                  <div className="pza-content-title-row">
                    <h3>{item.title}</h3>

                    <span
                      className={`pza-status ${
                        item.status?.toLowerCase()
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <p>
                    {item.prompt ||
                      item.description ||
                      item.category}
                  </p>

                  <div className="pza-content-meta">
                    <span>
                      {item.category || "Uncategorized"}
                    </span>

                    <span>
                      Publish:{" "}
                      {item.publishAt
                        ? new Date(item.publishAt).toLocaleString()
                        : "Not set"}
                    </span>

                    <span>
                      Expiry:{" "}
                      {item.expiresAt
                        ? new Date(item.expiresAt).toLocaleString()
                        : "Not set"}
                    </span>
                  </div>
                </div>

                <div className="pza-content-actions">
                  <button
                    title="Preview"
                    onClick={() => setPreviewItem(item)}
                  >
                    <Eye size={17} />
                  </button>

                  <button
                    title="Edit"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={17} />
                  </button>

                  {item.status !== "Used" &&
                    item.status !== "Expired" && (
                      <button
                        title={
                          item.isPublished
                            ? "Unpublish"
                            : "Publish"
                        }
                        onClick={() => handlePublish(item)}
                      >
                        <Send size={17} />
                      </button>
                    )}

                  <button
                    className="delete"
                    title="Delete"
                    onClick={() => handleDelete(item)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {overview?.generatedAt && (
        <p className="pza-updated">
          Last updated:{" "}
          {new Date(overview.generatedAt).toLocaleString()}
        </p>
      )}

      {showForm && (
        <div className="pza-modal-backdrop">
          <div className="pza-modal">

            <div className="pza-modal-heading">
              <div>
                <span className="pza-eyebrow">
                  {editingItem ? "UPDATE CONTENT" : "NEW CONTENT"}
                </span>

                <h2>
                  {editingItem ? "Edit Content" : "Create Content"}
                </h2>
              </div>

              <button
                className="pza-close"
                type="button"
                onClick={closeForm}
              >
                <X />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="pza-form-grid">

                <label className="pza-field full">
                  <span>Title *</span>
                  <input
                    value={form.title}
                    onChange={(e) =>
                      updateField("title", e.target.value)
                    }
                    required
                  />
                </label>

                <label className="pza-field">
                  <span>Category *</span>

                  <select
                    value={form.category}
                    onChange={(e) =>
                      updateField("category", e.target.value)
                    }
                  >
                    {(activeType === "dailyQuiz"
                      ? QUIZ_CATEGORIES
                      : PUZZLE_CATEGORIES
                    ).map((category) => (
                      <option key={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                {activeType !== "dailyQuiz" && (
                  <label className="pza-field">
                    <span>Difficulty</span>

                    <select
                      value={form.difficulty}
                      onChange={(e) =>
                        updateField("difficulty", e.target.value)
                      }
                    >
                      {DIFFICULTIES.map((difficulty) => (
                        <option key={difficulty}>
                          {difficulty}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {activeType === "dailyQuiz" ? (
                  <>
                    <label className="pza-field full">
                      <span>Description</span>
                      <textarea
                        rows="3"
                        value={form.description}
                        onChange={(e) =>
                          updateField("description", e.target.value)
                        }
                      />
                    </label>

                    <label className="pza-field">
                      <span>Duration (seconds)</span>
                      <input
                        type="number"
                        min="30"
                        max="3600"
                        value={form.durationSeconds}
                        onChange={(e) =>
                          updateField("durationSeconds", e.target.value)
                        }
                      />
                    </label>

                    <label className="pza-field full">
                      <span>
                        Questions JSON *
                      </span>

                      <textarea
                        className="pza-json-input"
                        rows="13"
                        value={form.questionsJson}
                        onChange={(e) =>
                          updateField("questionsJson", e.target.value)
                        }
                        required
                      />

                      <small>
                        Each question needs question, options,
                        correctOption, explanation and points.
                      </small>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="pza-field full">
                      <span>Mystery Prompt *</span>
                      <textarea
                        rows="4"
                        value={form.prompt}
                        onChange={(e) =>
                          updateField("prompt", e.target.value)
                        }
                        required
                      />
                    </label>

                    <label className="pza-field full">
                      <span>Accepted Answers *</span>
                      <input
                        placeholder="Answer 1, Answer 2"
                        value={form.acceptedAnswers}
                        onChange={(e) =>
                          updateField("acceptedAnswers", e.target.value)
                        }
                        required
                      />
                      <small>Separate multiple answers using commas.</small>
                    </label>

                    <label className="pza-field full">
                      <span>Hints</span>
                      <textarea
                        rows="3"
                        placeholder="One hint per line"
                        value={form.hints}
                        onChange={(e) =>
                          updateField("hints", e.target.value)
                        }
                      />
                    </label>

                    <label className="pza-field full">
                      <span>Explanation *</span>
                      <textarea
                        rows="3"
                        value={form.explanation}
                        onChange={(e) =>
                          updateField("explanation", e.target.value)
                        }
                        required
                      />
                    </label>

                    <label className="pza-field">
                      <span>Points</span>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        value={form.points}
                        onChange={(e) =>
                          updateField("points", e.target.value)
                        }
                      />
                    </label>

                    {activeType === "sundayMystery" && (
                      <>
                        <label className="pza-field full">
                          <span>Instructions</span>
                          <textarea
                            rows="3"
                            value={form.instructions}
                            onChange={(e) =>
                              updateField("instructions", e.target.value)
                            }
                          />
                        </label>

                        <label className="pza-field">
                          <span>Reward Points</span>
                          <input
                            type="number"
                            min="1"
                            max="1000"
                            value={form.rewardPoints}
                            onChange={(e) =>
                              updateField("rewardPoints", e.target.value)
                            }
                          />
                        </label>
                      </>
                    )}
                  </>
                )}

                <label className="pza-field">
                  <span>Publish Date & Time *</span>
                  <input
                    type="datetime-local"
                    value={form.publishAt}
                    onChange={(e) =>
                      updateField("publishAt", e.target.value)
                    }
                    required
                  />
                </label>

                <label className="pza-field">
                  <span>Expiry Date & Time *</span>
                  <input
                    type="datetime-local"
                    value={form.expiresAt}
                    onChange={(e) =>
                      updateField("expiresAt", e.target.value)
                    }
                    required
                  />
                </label>

              </div>

              {error && (
                <div className="pza-form-error">
                  {error}
                </div>
              )}

              <div className="pza-form-actions">
                <button
                  type="button"
                  className="pza-secondary-button"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="pza-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingItem
                    ? "Save Changes"
                    : "Create Content"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewItem && (
        <div className="pza-modal-backdrop">
          <div className="pza-modal pza-preview-modal">

            <div className="pza-modal-heading">
              <div>
                <span className="pza-eyebrow">
                  CONTENT PREVIEW
                </span>
                <h2>{previewItem.title}</h2>
              </div>

              <button
                className="pza-close"
                onClick={() => setPreviewItem(null)}
              >
                <X />
              </button>
            </div>

            <div className="pza-preview-content">
  <span className={`pza-status ${previewItem.status?.toLowerCase()}`}>
    {previewItem.status}
  </span>

  {/* BASIC INFORMATION */}
  <div className="pza-preview-question">
    <h3>Content Information</h3>

    <p>
      <strong>Category:</strong>{" "}
      {previewItem.category || "Not specified"}
    </p>

    {activeType !== "dailyQuiz" && (
      <p>
        <strong>Difficulty:</strong>{" "}
        {previewItem.difficulty || "Not specified"}
      </p>
    )}

    {activeType === "dailyQuiz" && (
      <>
        <p>
          <strong>Duration:</strong>{" "}
          {previewItem.durationSeconds || 300} seconds
        </p>

        {previewItem.description && (
          <p>
            <strong>Description:</strong>{" "}
            {previewItem.description}
          </p>
        )}
      </>
    )}
  </div>

  {/* MYSTERY DETAILS */}
  {activeType !== "dailyQuiz" && (
    <>
      <div className="pza-preview-question">
        <h3>Mystery Prompt</h3>
        <p>{previewItem.prompt || "No prompt available."}</p>
      </div>

      <div className="pza-preview-question">
        <h3>Accepted Answers</h3>

        {previewItem.acceptedAnswers?.length > 0 ? (
          previewItem.acceptedAnswers.map((answer, index) => (
            <span key={index}>
              {index + 1}. {answer}
            </span>
          ))
        ) : (
          <p>No accepted answers available.</p>
        )}
      </div>

      <div className="pza-preview-question">
        <h3>Hints</h3>

        {previewItem.hints?.length > 0 ? (
          previewItem.hints.map((hint, index) => (
            <span key={index}>
              {index + 1}. {hint}
            </span>
          ))
        ) : (
          <p>No hints available.</p>
        )}
      </div>

      <div className="pza-preview-question">
        <h3>Explanation</h3>
        <p>
          {previewItem.explanation || "No explanation available."}
        </p>
      </div>

      <div className="pza-preview-question">
        <p>
          <strong>Points:</strong> {previewItem.points ?? 25}
        </p>
      </div>

      {/* SUNDAY MASTER MYSTERY */}
      {activeType === "sundayMystery" && (
        <div className="pza-preview-question">
          <h3>Sunday Master Mystery Details</h3>

          <p>
            <strong>Instructions:</strong>{" "}
            {previewItem.instructions || "No instructions available."}
          </p>

          <p>
            <strong>Reward Points:</strong>{" "}
            {previewItem.rewardPoints ?? 100}
          </p>
        </div>
      )}
    </>
  )}

  {/* DAILY QUIZ QUESTIONS */}
  {activeType === "dailyQuiz" && (
    <>
      <h3>Quiz Questions</h3>

      {previewItem.questions?.map((question, index) => (
        <div
          className="pza-preview-question"
          key={question._id || index}
        >
          <strong>
            {index + 1}. {question.question}
          </strong>

          {question.options?.map((option, optionIndex) => (
            <span key={optionIndex}>
              {String.fromCharCode(65 + optionIndex)}. {option}
            </span>
          ))}

          <small>
            <strong>Correct Answer:</strong>{" "}
            {question.options?.[question.correctOption] || "Not set"}
          </small>

          <small>
            <strong>Explanation:</strong>{" "}
            {question.explanation || "No explanation available."}
          </small>

          <small>
            <strong>Points:</strong> {question.points ?? 10}
          </small>
        </div>
      ))}
    </>
  )}

  {/* PUBLISHING INFORMATION */}
  <div className="pza-preview-dates">
    <h3>Publishing Schedule</h3>

    <p>
      <strong>Publish:</strong>{" "}
      {previewItem.publishAt
        ? new Date(previewItem.publishAt).toLocaleString()
        : "Not set"}
    </p>

    <p>
      <strong>Expires:</strong>{" "}
      {previewItem.expiresAt
        ? new Date(previewItem.expiresAt).toLocaleString()
        : "Not set"}
    </p>
  </div>
</div>

            <div className="pza-form-actions">
              <button
                className="pza-secondary-button"
                onClick={() => setPreviewItem(null)}
              >
                Close Preview
              </button>

              <button
                className="pza-primary-button"
                onClick={() => {
                  const item = previewItem;
                  setPreviewItem(null);
                  openEdit(item);
                }}
              >
                <Pencil size={16} />
                Edit Content
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default PlayZoneAdmin;
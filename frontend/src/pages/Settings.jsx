import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, ChevronRight, UserRound, LockKeyhole, ShieldCheck,
  Bell, MessageCircle, Palette, HelpCircle, FileText, Info,
  LogOut, KeyRound, Eye, EyeOff, Smartphone, Volume2, Globe,
  CircleHelp, X, CheckCircle2, AlertCircle, Sun, Moon, Mail,
  ExternalLink, Users, Search, UserPlus, UserMinus,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import {
  enablePushNotifications,
  disablePushNotifications,
  getPushNotificationStatus,
} from "../services/pushService";

import "./Settings.css";


const DEFAULT_SETTINGS = {
  language: "en",
  activityStatus: true,
  typingIndicator: true,
  theme: "light",
  sounds: true,

  soundPreferences: {
    incomingMessage: true,
    messageSent: true,
    notifications: true,
    calls: true,
  },

  chatDefaults: {
    fontStyle: "modern",
    fontSize: "medium",
    wallpaper: "default",
    disappearingMode: "off",
  },

  appLockEnabled: false,
  isPrivate: false,

 notifications: {
  messages: true,
  friendRequests: true,
  messageRequests: true,
  voiceCalls: true,
  videoCalls: true,
  likes: true,
  comments: true,
  mentions: true,
  follows: true,
  stories: true,
  gameInvites: true,
  streaks: true,
},
};

const LANGUAGES = [
  ["en", "English"],
  ["hi", "हिन्दी"],
  ["te", "తెలుగు"],
  ["ur", "اردو"],
  ["ar", "العربية"],
  ["bn", "বাংলা"],
  ["ta", "தமிழ்"],
  ["kn", "ಕನ್ನಡ"],
  ["ml", "മലയാളം"],
  ["mr", "मराठी"],
  ["fr", "Français"],
  ["es", "Español"],
];

const FONT_STYLES = [
  ["modern", "Modern"],
  ["rounded", "Rounded"],
  ["elegant", "Elegant"],
  ["handwritten", "Handwritten"],
  ["classic", "Classic"],
];

const FONT_SIZES = [
  ["small", "Small"],
  ["medium", "Medium"],
  ["large", "Large"],
  ["extra-large", "Extra Large"],
];

const WALLPAPERS = [
  ["default", "Default"],
  ["cherry-bows", "Cherry Bows"],
  ["cute-couple", "Cute Couple"],
  ["midnight-flowers", "Midnight Flowers"],
  ["pink-hearts", "Pink Hearts"],
];

const DISAPPEARING_MODES = [
  ["off", "Off"],
  ["view_once", "View Once"],
  ["24_hours", "24 Hours"],
  ["after_seen", "After Seen"],
];

function Settings() {
    
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
const [pushStatus, setPushStatus] = useState({
  supported: false,
  enabled: false,
  permission: "default",
});

const [pushBusy, setPushBusy] = useState(false);

  const [activePanel, setActivePanel] = useState("");
  const [feedback, setFeedback] = useState({
    type: "",
    text: "",
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [deletePassword, setDeletePassword] = useState("");

  const [showPasswords, setShowPasswords] = useState({});

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  const [blockedUsers, setBlockedUsers] = useState([]);
const [closeFriends, setCloseFriends] = useState([]);
const [closeFriendSearch, setCloseFriendSearch] = useState("");
const [closeFriendResults, setCloseFriendResults] = useState([]);
const [closeFriendsLoading, setCloseFriendsLoading] = useState(false);
const [closeFriendAction, setCloseFriendAction] = useState("");

  const [feedbackForm, setFeedbackForm] = useState({
    category: "Suggestion",
    subject: "",
    message: "",
  });

  const [feedbackScreenshot, setFeedbackScreenshot] = useState(null);
  const [applyExistingChats, setApplyExistingChats] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
  if (activePanel === "notifications") {
    loadPushStatus();
  }
}, [activePanel]);

  const applyTheme = (theme) => {
  const selectedTheme = theme === "dark" ? "dark" : "light";

  document.documentElement.setAttribute("data-theme", selectedTheme);

  localStorage.setItem("heycham_theme", selectedTheme);
};

  const applyLanguageDirection = (language) => {
  const rtl = ["ur", "ar"].includes(language);

  document.documentElement.lang = language;
  document.documentElement.dir = rtl ? "rtl" : "ltr";

  localStorage.setItem("heycham_language", language);
};
 
  const showFeedback = (type, text) => {
    setFeedback({ type, text });
  };

  const loadSettings = async () => {
    try {
      const { data } = await API.get("/profile/settings");

      const loaded = {
        ...DEFAULT_SETTINGS,
        ...data.settings,
        language: "en",

        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...data.settings?.notifications,
        },

        soundPreferences: {
          ...DEFAULT_SETTINGS.soundPreferences,
          ...data.settings?.soundPreferences,
        },

        chatDefaults: {
          ...DEFAULT_SETTINGS.chatDefaults,
          ...data.settings?.chatDefaults,
        },
      };

      setSettings(loaded);

      applyTheme(loaded.theme);
      applyLanguageDirection("en");
    } catch (error) {
      console.error("Settings loading error:", error);

      showFeedback(
        "error",
        error.response?.data?.message || "Unable to load settings."
      );
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async (updates) => {
    if (updates.language && updates.language !== "en") {
  showFeedback(
    "info",
    "Coming Soon! This language will be available in a future update."
  );
  return;
}
    const previous = settings;

    const updated = {
      ...settings,
      ...updates,

      notifications: {
        ...settings.notifications,
        ...(updates.notifications || {}),
      },

      soundPreferences: {
        ...settings.soundPreferences,
        ...(updates.soundPreferences || {}),
      },

      chatDefaults: {
        ...settings.chatDefaults,
        ...(updates.chatDefaults || {}),
      },
    };

    setSettings(updated);

    if (updates.theme) {
      applyTheme(updates.theme);
    }

    if (updates.language) {
      applyLanguageDirection(updates.language);
    }

    setSaving(true);
    setFeedback({ type: "", text: "" });

    try {
      await API.patch("/profile/settings", updates);

      showFeedback("success", "Settings saved successfully.");
    } catch (error) {
      setSettings(previous);

      applyTheme(previous.theme);
      applyLanguageDirection(previous.language);

      showFeedback(
        "error",
        error.response?.data?.message || "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const openPanel = (panel) => {
    setActivePanel(panel);
    setFeedback({ type: "", text: "" });
    setPin("");
    setConfirmPin("");
  };

  // LOAD PHONE PUSH NOTIFICATION STATUS
const loadPushStatus = async () => {
  try {
    const status = await getPushNotificationStatus();
    setPushStatus(status);
  } catch (error) {
    console.error("Push status error:", error);
  }
};

// ENABLE / DISABLE PHONE PUSH NOTIFICATIONS
const handlePushToggle = async () => {
  if (pushBusy) return;

  setPushBusy(true);
  setFeedback({ type: "", text: "" });

  try {
    if (pushStatus.enabled) {
      await disablePushNotifications();

      await loadPushStatus();

      showFeedback(
        "success",
        "Phone push notifications disabled."
      );
    } else {
      await enablePushNotifications();

      await loadPushStatus();

      showFeedback(
        "success",
        "Phone push notifications enabled successfully!"
      );
    }
  } catch (error) {
    showFeedback(
      "error",
      error.message || "Unable to update push notifications."
    );

    await loadPushStatus();
  } finally {
    setPushBusy(false);
  }
};

  const closePanel = () => {
    if (saving) return;

    setActivePanel("");
    setFeedback({ type: "", text: "" });
  };

  const renderFeedback = () => {
    if (!feedback.text) return null;

    return (
      <div
        className={`password-feedback ${feedback.type}`}
        role="status"
      >
        {feedback.type === "success" ? (
          <CheckCircle2 size={18} />
        ) : (
          <AlertCircle size={18} />
        )}

        <span>{feedback.text}</span>
      </div>
    );
  };

  // PASSWORD CHANGE

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = passwordData;

    if (!currentPassword) {
      return showFeedback("error", "Enter your current password.");
    }

    if (newPassword.length < 8) {
      return showFeedback(
        "error",
        "Password must contain at least 8 characters."
      );
    }

    if (newPassword !== confirmPassword) {
      return showFeedback("error", "Passwords do not match.");
    }

    if (newPassword === currentPassword) {
      return showFeedback(
        "error",
        "New password must be different."
      );
    }

    setSaving(true);

    try {
      const { data } = await API.patch(
        "/auth/change-password",
        passwordData
      );

      showFeedback(
        "success",
        data.message || "Password changed successfully."
      );

      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to change password."
      );
    } finally {
      setSaving(false);
    }
  };

  // APP LOCK

  const handleEnableAppLock = async (e) => {
    e.preventDefault();

    if (!/^\d{4,6}$/.test(pin)) {
      return showFeedback(
        "error",
        "PIN must contain 4 to 6 digits."
      );
    }

    if (pin !== confirmPin) {
      return showFeedback("error", "PINs do not match.");
    }

    setSaving(true);

    try {
      await API.post("/profile/settings/app-lock", { pin });

      setSettings((prev) => ({
        ...prev,
        appLockEnabled: true,
      }));

      setPin("");
      setConfirmPin("");

      showFeedback(
        "success",
        "App Lock enabled successfully."
      );
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to enable App Lock."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDisableAppLock = async (e) => {
    e.preventDefault();

    if (!/^\d{4,6}$/.test(pin)) {
      return showFeedback("error", "Enter your current PIN.");
    }

    setSaving(true);

    try {
      await API.post(
        "/profile/settings/app-lock/disable",
        { pin }
      );

      setSettings((prev) => ({
        ...prev,
        appLockEnabled: false,
      }));

      setPin("");

      showFeedback(
        "success",
        "App Lock disabled successfully."
      );
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Incorrect PIN."
      );
    } finally {
      setSaving(false);
    }
  };

  // CLOSE FRIENDS

const loadCloseFriends = async () => {
  setCloseFriendsLoading(true);

  try {
    const { data } = await API.get("/stories/close-friends");
    setCloseFriends(data.closeFriends || []);
  } catch (error) {
    showFeedback(
      "error",
      error.response?.data?.message || "Unable to load Close Friends."
    );
  } finally {
    setCloseFriendsLoading(false);
  }
};

const openCloseFriends = () => {
  openPanel("closeFriends");
  loadCloseFriends();
};

const searchCloseFriendUsers = async (value) => {
  setCloseFriendSearch(value);

  if (value.trim().length < 2) {
    setCloseFriendResults([]);
    return;
  }

  try {
    const { data } = await API.get(
      `/chats/users?search=${encodeURIComponent(value.trim())}`
    );

    setCloseFriendResults(
      (data.users || []).filter(
        person =>
          !closeFriends.some(
            friend => String(friend._id) === String(person._id)
          )
      )
    );
  } catch (error) {
    console.error("Close Friends search:", error);
    setCloseFriendResults([]);
  }
};

const addCloseFriendUser = async (userId) => {
  if (closeFriendAction) return;

  try {
    setCloseFriendAction(userId);

    await API.post("/stories/close-friends", { userId });

    await loadCloseFriends();

    setCloseFriendSearch("");
    setCloseFriendResults([]);

    showFeedback("success", "Added to Close Friends.");
  } catch (error) {
    showFeedback(
      "error",
      error.response?.data?.message || "Unable to add Close Friend."
    );
  } finally {
    setCloseFriendAction("");
  }
};

const removeCloseFriendUser = async (userId) => {
  if (closeFriendAction) return;

  try {
    setCloseFriendAction(userId);

    await API.delete(`/stories/close-friends/${userId}`);

    setCloseFriends(previous =>
      previous.filter(friend => String(friend._id) !== String(userId))
    );

    showFeedback("success", "Removed from Close Friends.");
  } catch (error) {
    showFeedback(
      "error",
      error.response?.data?.message || "Unable to remove Close Friend."
    );
  } finally {
    setCloseFriendAction("");
  }
};

  // BLOCKED ACCOUNTS

  const loadBlockedUsers = async () => {
    openPanel("blocked");

    try {
      const { data } = await API.get("/profile/blocked");

      setBlockedUsers(data.blockedUsers || []);
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to load blocked accounts."
      );
    }
  };

  const unblockUser = async (username) => {
    try {
      await API.delete(`/profile/${username}/block`);

      setBlockedUsers((prev) =>
        prev.filter((user) => user.username !== username)
      );

      showFeedback(
        "success",
        "Account unblocked successfully."
      );
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to unblock account."
      );
    }
  };

  // FEEDBACK SUBMISSION

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();

    if (feedbackForm.subject.trim().length < 3) {
      return showFeedback(
        "error",
        "Subject must contain at least 3 characters."
      );
    }

    if (feedbackForm.message.trim().length < 10) {
      return showFeedback(
        "error",
        "Please write at least 10 characters."
      );
    }

    if (
      feedbackScreenshot &&
      !["image/png", "image/jpeg", "image/webp"].includes(
        feedbackScreenshot.type
      )
    ) {
      return showFeedback(
        "error",
        "Only PNG, JPG and WEBP screenshots are allowed."
      );
    }

    setSaving(true);

    try {
      const payload = new FormData();

      Object.entries(feedbackForm).forEach(([key, value]) => {
        payload.append(key, value);
      });

      if (feedbackScreenshot) {
        payload.append("screenshot", feedbackScreenshot);
      }

      await API.post("/feedback", payload);

      setFeedbackForm({
        category: "Suggestion",
        subject: "",
        message: "",
      });

      setFeedbackScreenshot(null);

      showFeedback(
        "success",
        "Thank you! Your feedback was submitted."
      );
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Feedback could not be submitted."
      );
    } finally {
      setSaving(false);
    }
  };

  // CHAT DEFAULTS

  const handleApplyChatDefaults = async () => {
    if (!applyExistingChats) {
      showFeedback(
        "success",
        "Defaults saved. Existing custom chat settings remain unchanged."
      );
      return;
    }

    const confirmed = window.confirm(
      "Apply these shared appearance settings to ALL existing chats? Other participants will also see these changes."
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      await API.patch("/chats/settings/defaults", {
        ...settings.chatDefaults,
        applyToExisting: true,
      });

      showFeedback(
        "success",
        "Chat preferences applied to existing conversations."
      );

      setApplyExistingChats(false);
    } catch (error) {
      showFeedback(
        "error",
        error.response?.data?.message || "Unable to apply chat preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE ACCOUNT

const handleDeleteAccount = async (e) => {
  e.preventDefault();

  if (!deletePassword.trim()) {
    return showFeedback("error", "Enter your current password.");
  }

  const confirmed = window.confirm(
    "Are you sure you want to deactivate your HEYCHAM account? Your account will be deactivated immediately. You can recover it by logging in within 30 days. After 30 days, deletion becomes permanent."
  );

  if (!confirmed) return;

  setSaving(true);

  try {
    const { data } = await API.delete("/auth/delete-account", {
      data: { password: deletePassword },
    });

    window.alert(
      data.message ||
      "Your account has been deactivated. You have 30 days to recover it by logging in again."
    );

    logout();
    navigate("/login", { replace: true });
  } catch (error) {
    showFeedback(
      "error",
      error.response?.data?.message ||
      "Unable to request account deletion."
    );
  } finally {
    setSaving(false);
  }
};

  // LOGOUT

  const handleLogout = () => {
    if (
      !window.confirm("Are you sure you want to log out of HEYCHAM?")
    ) {
      return;
    }

    logout();
    navigate("/login", { replace: true });
  };

  const sections = [
    {
      title: "ACCOUNT",
      items: [
        [
          UserRound,
          "Edit Profile",
          "Manage your personal information",
          () => navigate("/profile"),
        ],
        [
          KeyRound,
          "Password & Security",
          "Change your account password",
          () => openPanel("password"),
        ],
        [
          Globe,
          "Language",
          "Choose your preferred language",
          () => openPanel("language"),
        ],
        [
  AlertCircle,
  "Delete Account",
  "Deactivate your account and schedule deletion",
  () => openPanel("deleteAccount"),
],
      ],
    },

    {
      title: "PRIVACY & SECURITY",
      items: [
        [
          ShieldCheck,
          "Privacy",
          "Control who can see your information",
          () => openPanel("privacy"),
        ],
        [
  Users,
  "Close Friends",
  "Manage people who can see your private stories",
  openCloseFriends,
],
        [
          Eye,
          "Activity & Visibility",
          "Manage your online visibility",
          () => openPanel("activity"),
        ],
        [
          LockKeyhole,
          "App Lock",
          "Protect HEYCHAM with a PIN",
          () => openPanel("applock"),
        ],
        [
          Smartphone,
          "Blocked Accounts",
          "Manage blocked users",
          loadBlockedUsers,
        ],
      ],
    },

    {
      title: "PREFERENCES",
      items: [
        [
          Bell,
          "Notifications",
          "Manage notification preferences",
          () => openPanel("notifications"),
        ],
        [
          MessageCircle,
          "Chat Settings",
          "Customize your messaging experience",
          () => openPanel("chatPreferences"),
        ],
        [
          Volume2,
          "Sounds",
          "Manage app sound preferences",
          () => openPanel("sounds"),
        ],
        [
          Palette,
          "Appearance",
          "Customize your app experience",
          () => openPanel("appearance"),
        ],
      ],
    },

    {
      title: "SUPPORT",
      items: [
        [
          CircleHelp,
          "Help Center",
          "Find answers to your questions",
          () => openPanel("help"),
        ],
        [
          HelpCircle,
          "Report a Problem",
          "Tell us about an issue",
          () => openPanel("report"),
        ],
        [
          FileText,
          "Terms & Privacy Policy",
          "Read our policies and terms",
          () => openPanel("terms"),
        ],
        [
          Info,
          "About HEYCHAM",
          "App information and version",
          () => openPanel("about"),
        ],
      ],
    },
  ];

  const panelTitles = {
    password: "Password & Security",
    language: "Language",
    privacy: "Privacy",
    closeFriends: "Close Friends",
    activity: "Activity & Visibility",
    applock: "App Lock",
    blocked: "Blocked Accounts",
    notifications: "Notifications",
    appearance: "Appearance",
    chatPreferences: "Chat Preferences",
    sounds: "Sounds",
    feedback: "Share Your Feedback",
    help: "Help Center",
    report: "Report a Problem",
    terms: "Terms & Privacy",
    about: "About HEYCHAM",
    deleteAccount: "Delete Account",
  };

  if (loading) {
    return (
      <div className="settings-page">
        <p>Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <main className="settings-container">

        <header className="settings-header">
          <button
            className="settings-back-btn"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={20} />
          </button>

          <div>
            <span className="settings-eyebrow">
              PERSONALIZE YOUR EXPERIENCE
            </span>

            <h1>Settings</h1>

            <p>Make HEYCHAM feel like yours.</p>
          </div>
        </header>

        {feedback.text && !activePanel && renderFeedback()}

        <div className="settings-content">

          {sections.map((section) => (
            <section
              className="settings-section"
              key={section.title}
            >
              <h3>{section.title}</h3>

              <div className="settings-options">
                {section.items.map(
                  ([Icon, title, description, action]) => (
                    <button
                      className="settings-option"
                      key={title}
                      onClick={action}
                      disabled={saving}
                    >
                      <span className="settings-option-icon">
                        <Icon size={20} />
                      </span>

                      <span className="settings-option-text">
                        <strong>{title}</strong>

                        <small>
                          {title === "Sounds"
                            ? settings.sounds
                              ? "Sounds enabled"
                              : "Sounds disabled"
                            : description}
                        </small>
                      </span>

                      <ChevronRight
                        size={19}
                        className="settings-chevron"
                      />
                    </button>
                  )
                )}
              </div>
            </section>
          ))}

          <section className="settings-logout-section">
            <button
              className="settings-logout-btn"
              onClick={handleLogout}
            >
              <span className="settings-logout-icon">
                <LogOut size={20} />
              </span>

              <span>
                <strong>Log Out</strong>
                <small>Sign out of your HEYCHAM account</small>
              </span>

              <ChevronRight size={19} />
            </button>
          </section>

          <div className="settings-footer">
            <span>HEYCHAM</span>
            <p>Chat. Connect. Repeat.</p>
          </div>
        </div>
      </main>

      {/* SETTINGS MODAL */}

      {activePanel && (
        <div
          className="password-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePanel();
          }}
        >
          <div className="password-modal settings-panel-modal">

            <div className="password-modal-header">
              <div className="password-modal-heading">
                <span className="password-modal-icon">
                  <LockKeyhole size={22} />
                </span>

                <div>
                  <h2>{panelTitles[activePanel]}</h2>
                  <p>Manage your HEYCHAM preferences.</p>
                </div>
              </div>

              <button
                className="password-modal-close"
                onClick={closePanel}
                disabled={saving}
              >
                <X size={20} />
              </button>
            </div>

            <div className="password-form">

              {/* PASSWORD */}

              {activePanel === "password" && (
                <form onSubmit={handlePasswordChange}>
                  {[
                    "currentPassword",
                    "newPassword",
                    "confirmPassword",
                  ].map((field) => (
                    <div className="password-field" key={field}>
                      <label>
                        {{
                          currentPassword: "Current Password",
                          newPassword: "New Password",
                          confirmPassword: "Confirm New Password",
                        }[field]}
                      </label>

                      <div className="password-input-wrapper">
                        <input
                          type={
                            showPasswords[field] ? "text" : "password"
                          }
                          value={passwordData[field]}
                          onChange={(e) =>
                            setPasswordData((prev) => ({
                              ...prev,
                              [field]: e.target.value,
                            }))
                          }
                          required
                          minLength={
                            field !== "currentPassword" ? 8 : undefined
                          }
                        />

                        <button
                          type="button"
                          className="password-visibility-btn"
                          onClick={() =>
                            setShowPasswords((prev) => ({
                              ...prev,
                              [field]: !prev[field],
                            }))
                          }
                        >
                          {showPasswords[field] ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}

                  {renderFeedback()}

                  <button
                    className="password-save-btn"
                    disabled={saving}
                  >
                    {saving ? "Updating..." : "Save Password"}
                  </button>
                </form>
              )}

              {/* DELETE ACCOUNT */}

{activePanel === "deleteAccount" && (
  <form onSubmit={handleDeleteAccount}>

    <div className="settings-panel-description">
      <strong>Before you continue:</strong>

      <p>
        Your account will be deactivated immediately.
        You can recover it by logging in within 30 days.
      </p>

      <p>
        After 30 days, your account will be permanently deleted.
        Your shared conversations will remain, with your sender
        name displayed as Deleted Account.
      </p>
    </div>

    <div className="password-field">
      <label>Current Password</label>

      <input
        type="password"
        value={deletePassword}
        onChange={(e) => setDeletePassword(e.target.value)}
        placeholder="Enter your current password"
        autoComplete="current-password"
        required
      />
    </div>

    {renderFeedback()}

    <button
      type="submit"
      className="password-save-btn"
      disabled={saving}
    >
      {saving ? "Processing..." : "Deactivate & Schedule Deletion"}
    </button>

  </form>
)}

              {/* LANGUAGE */}

              {activePanel === "language" && (
  <>
    <p className="settings-panel-description">
      Select your preferred language.
    </p>

    {LANGUAGES.map(([value, label]) => (
      <button
        key={value}
        className="settings-choice"
        onClick={() => {
          if (value === "en") {
            showFeedback(
              "success",
              "English is your default language."
            );
          } else {
            showFeedback(
              "info",
              `${label} is Coming Soon!`
            );
          }
        }}
        disabled={saving}
      >
        {label}

        <span>
          {value === "en" ? "✓ Active" : "Coming Soon"}
        </span>
      </button>
    ))}

    {renderFeedback()}

    <small>
      English is currently the only available language.
      More languages will be added in future updates.
    </small>
  </>
)}

              {/* PRIVACY */}

              {activePanel === "privacy" && (
                <div className="settings-toggle-row">
                  <div>
                    <strong>Private Account</strong>
                    <small>
                      Only approved followers can access your private content.
                    </small>
                  </div>

                  <input
                    type="checkbox"
                    checked={settings.isPrivate}
                    onChange={(e) =>
                      saveSettings({ isPrivate: e.target.checked })
                    }
                    disabled={saving}
                  />
                </div>
              )}

              {/* CLOSE FRIENDS */}

{activePanel === "closeFriends" && (
  <div className="close-friends-panel">

    <p className="settings-panel-description">
      Add people you trust. Only selected Close Friends
      can view stories shared with this audience.
    </p>

    <div className="close-friends-search">
      <Search size={19} />

      <input
        type="text"
        value={closeFriendSearch}
        onChange={event =>
          searchCloseFriendUsers(event.target.value)
        }
        placeholder="Search people..."
      />
    </div>

    {closeFriendResults.length > 0 && (
      <div className="close-friends-results">
        {closeFriendResults.map(person => (
          <div className="settings-blocked-user" key={person._id}>

            <img
              src={person.avatar || "/default-avatar.png"}
              alt=""
            />

            <div>
              <strong>{person.name || person.username}</strong>
              <small>@{person.username}</small>
            </div>

            <button
              type="button"
              onClick={() => addCloseFriendUser(person._id)}
              disabled={Boolean(closeFriendAction)}
            >
              {closeFriendAction === person._id
                ? "Adding..."
                : "Add"}
            </button>

          </div>
        ))}
      </div>
    )}

    <h3 className="close-friends-heading">
      Your Close Friends ({closeFriends.length})
    </h3>

    {closeFriendsLoading ? (
      <p>Loading Close Friends...</p>
    ) : closeFriends.length === 0 ? (
      <div className="settings-empty-state">
        <Users size={32} />
        <p>Your Close Friends list is empty.</p>
        <small>Search and add people to get started.</small>
      </div>
    ) : (
      closeFriends.map(person => (
        <div className="settings-blocked-user" key={person._id}>

          <img
            src={person.avatar || "/default-avatar.png"}
            alt=""
          />

          <div>
            <strong>{person.name || person.username}</strong>
            <small>@{person.username}</small>
          </div>

          <button
            type="button"
            onClick={() => removeCloseFriendUser(person._id)}
            disabled={Boolean(closeFriendAction)}
          >
            {closeFriendAction === person._id
              ? "Removing..."
              : "Remove"}
          </button>

        </div>
      ))
    )}

    {renderFeedback()}

  </div>
)}

              {/* ACTIVITY */}

              {activePanel === "activity" && (
                <>
                  <div className="settings-toggle-row">
                    <div>
                      <strong>Show Activity Status</strong>
                      <small>
                        Allow others to see when you're active or last seen.
                      </small>
                    </div>

                    <input
                      type="checkbox"
                      checked={settings.activityStatus}
                      onChange={(e) =>
                        saveSettings({
                          activityStatus: e.target.checked,
                        })
                      }
                      disabled={saving}
                    />
                  </div>

                  <div className="settings-toggle-row">
                    <div>
                      <strong>Typing Indicator</strong>
                      <small>
                        Let others see when you are typing.
                        You can still see their typing status.
                      </small>
                    </div>

                    <input
                      type="checkbox"
                      checked={settings.typingIndicator}
                      onChange={(e) =>
                        saveSettings({
                          typingIndicator: e.target.checked,
                        })
                      }
                      disabled={saving}
                    />
                  </div>
                </>
              )}

              {/* APP LOCK */}

              {activePanel === "applock" && (
                <form
                  onSubmit={
                    settings.appLockEnabled
                      ? handleDisableAppLock
                      : handleEnableAppLock
                  }
                >
                  <p className="settings-panel-description">
                    {settings.appLockEnabled
                      ? "App Lock is enabled. Enter your current PIN to disable it."
                      : "Create a 4 to 6 digit PIN for your app lock."}
                  </p>

                  <div className="password-field">
                    <label>
                      {settings.appLockEnabled ? "Current PIN" : "New PIN"}
                    </label>

                    <input
                      className="settings-text-input"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, ""))
                      }
                      required
                    />
                  </div>

                  {!settings.appLockEnabled && (
                    <div className="password-field">
                      <label>Confirm PIN</label>

                      <input
                        className="settings-text-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={confirmPin}
                        onChange={(e) =>
                          setConfirmPin(e.target.value.replace(/\D/g, ""))
                        }
                        required
                      />
                    </div>
                  )}

                  {renderFeedback()}

                  <button
                    className="password-save-btn"
                    disabled={saving}
                  >
                    {saving
                      ? "Please wait..."
                      : settings.appLockEnabled
                        ? "Disable App Lock"
                        : "Enable App Lock"}
                  </button>
                </form>
              )}

              {/* BLOCKED ACCOUNTS */}

              {activePanel === "blocked" && (
                <>
                  {blockedUsers.length === 0 ? (
                    <div className="settings-empty-state">
                      <ShieldCheck size={32} />
                      <p>You haven't blocked anyone.</p>
                    </div>
                  ) : (
                    blockedUsers.map((user) => (
                      <div
                        className="settings-blocked-user"
                        key={user._id}
                      >
                        <img
                          src={user.avatar || "/default-avatar.png"}
                          alt=""
                        />

                        <div>
                          <strong>{user.name || user.username}</strong>
                          <small>@{user.username}</small>
                        </div>

                        <button
                          onClick={() => unblockUser(user.username)}
                          disabled={saving}
                        >
                          Unblock
                        </button>
                      </div>
                    ))
                  )}

                  {renderFeedback()}
                </>
              )}

              {/* NOTIFICATIONS */}

              {activePanel === "notifications" && (
                <>

                {/* PHONE PUSH NOTIFICATIONS */}

<div className="settings-toggle-row">
  <div>
    <strong>Phone Push Notifications</strong>

    <small>
      Receive notifications on your phone even when HEYCHAM
      is running in the background or closed.
    </small>

    {!pushStatus.supported && (
      <small>
        Push notifications are not supported by this browser.
      </small>
    )}

    {pushStatus.permission === "denied" && (
      <small>
        Notifications are blocked in browser settings.
      </small>
    )}

    {pushStatus.enabled && (
      <small>
        This device is registered for push notifications.
      </small>
    )}
  </div>

  <input
    type="checkbox"
    checked={pushStatus.enabled}
    onChange={handlePushToggle}
    disabled={
      pushBusy ||
      !pushStatus.supported ||
      pushStatus.permission === "denied"
    }
  />
</div>

{pushBusy && (
  <small>Updating notification settings...</small>
)}

{renderFeedback()}

<hr />
                  {Object.entries({
  messages: "New Messages",
  friendRequests: "Follow Requests",
  messageRequests: "Message Requests",
  voiceCalls: "Voice Calls",
  videoCalls: "Video Calls",
  likes: "Likes",
  comments: "Comments",
  mentions: "Mentions",
  follows: "Follows & Follow Updates",
  stories: "Stories",
  gameInvites: "Game Invitations",
  streaks: "Streak Notifications",
}).map(([key, label]) => (
                    <div
                      className="settings-toggle-row"
                      key={key}
                    >
                      <strong>{label}</strong>

                      <input
                        type="checkbox"
                        checked={settings.notifications[key]}
                        onChange={(e) =>
                          saveSettings({
                            notifications: {
                              [key]: e.target.checked,
                            },
                          })
                        }
                        disabled={saving}
                      />
                    </div>
                  ))}

                  <small>
                    Notification delivery must also respect these preferences
                    in the backend notification handlers.
                  </small>
                </>
              )}

              {/* APPEARANCE */}
{activePanel === "appearance" && (
  <div className="settings-appearance">
    <p className="settings-panel-description">
      Choose how HEYCHAM looks on your device.
    </p>

    <button
      className={`settings-choice ${
        settings.theme === "light" ? "selected" : ""
      }`}
      onClick={() => saveSettings({ theme: "light" })}
      disabled={saving}
    >
      <Sun size={21} />
      <div>
        <strong>Light Mode</strong>
        <small>Keep things bright and comfortable.</small>
      </div>
      <span>
        {settings.theme === "light" ? "✓ Selected" : "Select"}
      </span>
    </button>

    <button
      className={`settings-choice ${
        settings.theme === "dark" ? "selected" : ""
      }`}
      onClick={() => saveSettings({ theme: "dark" })}
      disabled={saving}
    >
      <Moon size={21} />
      <div>
        <strong>Dark Mode</strong>
        <small>A darker look for low-light environments.</small>
      </div>
      <span>
        {settings.theme === "dark" ? "✓ Selected" : "Select"}
      </span>
    </button>

    <small className="settings-appearance-note">
      Your appearance preference is saved to your account.
    </small>

    {renderFeedback()}
  </div>
)}

              {/* CHAT PREFERENCES */}

              {activePanel === "chatPreferences" && (
                <>
                  <p className="settings-panel-description">
                    These are your default settings for new conversations.
                  </p>

                  <label className="settings-select-label">
                    Default Font Style
                  </label>

                  <select
                    className="settings-text-input"
                    value={settings.chatDefaults.fontStyle}
                    onChange={(e) =>
                      saveSettings({
                        chatDefaults: {
                          fontStyle: e.target.value,
                        },
                      })
                    }
                  >
                    {FONT_STYLES.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <label className="settings-select-label">
                    Font Size
                  </label>

                  <select
                    className="settings-text-input"
                    value={settings.chatDefaults.fontSize}
                    onChange={(e) =>
                      saveSettings({
                        chatDefaults: {
                          fontSize: e.target.value,
                        },
                      })
                    }
                  >
                    {FONT_SIZES.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <label className="settings-select-label">
                    Default Wallpaper
                  </label>

                  <select
                    className="settings-text-input"
                    value={settings.chatDefaults.wallpaper}
                    onChange={(e) =>
                      saveSettings({
                        chatDefaults: {
                          wallpaper: e.target.value,
                        },
                      })
                    }
                  >
                    {WALLPAPERS.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <label className="settings-select-label">
                    Disappearing Messages
                  </label>

                  <select
                    className="settings-text-input"
                    value={settings.chatDefaults.disappearingMode}
                    onChange={(e) =>
                      saveSettings({
                        chatDefaults: {
                          disappearingMode: e.target.value,
                        },
                      })
                    }
                  >
                    {DISAPPEARING_MODES.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <div className="settings-toggle-row">
                    <div>
                      <strong>Apply to Existing Chats</strong>
                      <small>
                        This changes shared settings for all participants.
                      </small>
                    </div>

                    <input
                      type="checkbox"
                      checked={applyExistingChats}
                      onChange={(e) =>
                        setApplyExistingChats(e.target.checked)
                      }
                    />
                  </div>

                  <button
                    className="password-save-btn"
                    onClick={handleApplyChatDefaults}
                    disabled={saving}
                  >
                    {saving ? "Applying..." : "Apply Chat Preferences"}
                  </button>

                  {renderFeedback()}
                </>
              )}

              {/* SOUNDS */}

              {activePanel === "sounds" && (
                <>
                  <div className="settings-toggle-row">
                    <div>
                      <strong>App Sounds</strong>
                      <small>
                        Master switch for app notification and interaction sounds.
                      </small>
                    </div>

                    <input
                      type="checkbox"
                      checked={settings.sounds}
                      onChange={(e) =>
                        saveSettings({ sounds: e.target.checked })
                      }
                      disabled={saving}
                    />
                  </div>

                  {Object.entries({
                    incomingMessage: "Incoming Message",
                    messageSent: "Message Sent",
                    notifications: "Notifications",
                    calls: "Call Ring Alerts",
                  }).map(([key, label]) => (
                    <div
                      className="settings-toggle-row"
                      key={key}
                    >
                      <strong>{label}</strong>

                      <input
                        type="checkbox"
                        checked={settings.soundPreferences[key]}
                        disabled={!settings.sounds || saving}
                        onChange={(e) =>
                          saveSettings({
                            soundPreferences: {
                              [key]: e.target.checked,
                            },
                          })
                        }
                      />
                    </div>
                  ))}

                  <small>
                    These settings control HEYCHAM app sounds only,
                    not voice/video call audio.
                  </small>
                </>
              )}

              {/* FEEDBACK FORM */}

              {activePanel === "feedback" && (
                <form onSubmit={handleFeedbackSubmit}>
                  <label className="settings-select-label">
                    Category
                  </label>

                  <select
                    className="settings-text-input"
                    value={feedbackForm.category}
                    onChange={(e) =>
                      setFeedbackForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                  >
                    {[
                      "Suggestion",
                      "Bug Report",
                      "Feature Request",
                      "Other",
                    ].map((category) => (
                      <option key={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <div className="password-field">
                    <label>Subject</label>

                    <input
                      className="settings-text-input"
                      value={feedbackForm.subject}
                      onChange={(e) =>
                        setFeedbackForm((prev) => ({
                          ...prev,
                          subject: e.target.value,
                        }))
                      }
                      maxLength={120}
                      placeholder="A short title"
                      required
                    />
                  </div>

                  <div className="password-field">
                    <label>Message</label>

                    <textarea
                      className="settings-text-input"
                      rows="5"
                      value={feedbackForm.message}
                      onChange={(e) =>
                        setFeedbackForm((prev) => ({
                          ...prev,
                          message: e.target.value,
                        }))
                      }
                      minLength={10}
                      maxLength={4000}
                      placeholder="Tell us what you think..."
                      required
                    />
                  </div>

                  <div className="password-field">
                    <label>Screenshot (optional)</label>

                    <input
                      className="settings-text-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        setFeedbackScreenshot(
                          e.target.files?.[0] || null
                        )
                      }
                    />
                  </div>

                  {renderFeedback()}

                  <button
                    className="password-save-btn"
                    disabled={saving}
                  >
                    {saving ? "Submitting..." : "Submit Feedback"}
                  </button>
                </form>
              )}

              {/* HELP CENTER */}

              {activePanel === "help" && (
                <div className="settings-info-content">
                  <h3>Need help with HEYCHAM?</h3>

                  <p>
                    For account or app-related questions,
                    contact our support team.
                  </p>

                  <a
                    href="mailto:heycham.official@gmail.com"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Mail size={15} />
                    heycham.official@gmail.com
                  </a>
                </div>
              )}

              {/* REPORT PROBLEM */}

              {activePanel === "report" && (
                <div className="settings-info-content">
                  <p>
                    Use the feedback form to report a problem.
                    Choose <strong>Bug Report</strong> as the category.
                  </p>

                  <button
                    className="password-save-btn"
                    onClick={() => {
                      setFeedbackForm((prev) => ({
                        ...prev,
                        category: "Bug Report",
                      }));

                      openPanel("feedback");
                    }}
                  >
                    Open Feedback Form
                  </button>
                </div>
              )}

              {/* TERMS */}

              {activePanel === "terms" && (
                <div className="settings-info-content">
                  <h3>HEYCHAM – Terms & Privacy</h3>

                  <p>
                    Use HEYCHAM respectfully. Do not misuse the platform,
                    harass other users, or share content without permission.
                  </p>

                  <p>
                    Your account information is used to provide app features.
                    Avoid sharing passwords or sensitive information.
                  </p>

                  <p>
                    For privacy-related questions, contact our support team.
                  </p>

                 <a
  href="https://mail.google.com/mail/?view=cm&fs=1&to=heycham.official%40gmail.com&su=HEYCHAM%20Privacy%20Support"
  target="_blank"
  rel="noopener noreferrer"
  className="terms-contact-link"
>
  Contact Support
</a>

                  <small>
                    This is basic in-app information, not a published legal policy.
                  </small>
                </div>
              )}

              {/* ABOUT */}

              {activePanel === "about" && (
  <div className="settings-info-content settings-about">

    <div className="about-brand-mark">
      <MessageCircle size={34} />
    </div>

    <h2>HEYCHAM</h2>
    <p className="about-tagline">Chat. Connect. Repeat.</p>

    <p>
      HEYCHAM is a social messaging platform designed
      to bring people closer through conversations,
      stories and creative experiences.
    </p>

    <div className="about-creator">
      <strong>Created by Wajeeha Iram</strong>
      <p>
        Independent creator building digital products
        and creative experiences.
      </p>
    </div>

    <h3>More Apps</h3>

    <div className="about-project-grid">
      {[
        ["PAISAURA", "A smart financial platform that brings income, expenses, budgeting, savings, and financial insights together in one place, making personal money management simple, organized, and efficient."],
        ["KATALYVO", "A product and inventory management system to organize products, track stock, and manage categories efficiently."],
        ["PEOPRISM", "An Employee Management System that simplifies workforce management, attendance, payroll, and performance tracking."],
        ["INKBLOOM", "A full-stack blogging platform to create, publish, explore, and share stories."],
      ].map(([name, description]) => (
        <div className="about-project-card" key={name}>
          <strong>{name}</strong>
          <small>{description}</small>
        </div>
      ))}
    </div>

    <h3>Want Live Links?</h3>

    <div className="about-contact">
  <p>DM US ON HEYCHAM</p>

  <button
    type="button"
    className="about-heycham-id"
    onClick={() => navigate("/chats?dm=heycham")}
  >
    @Heycham
    <ExternalLink size={15} />
  </button>

      <p className="about-mail-label">OR MAIL US AT</p>

     <a
  href="https://mail.google.com/mail/?view=cm&fs=1&to=heycham.official%40gmail.com"
  target="_blank"
  rel="noopener noreferrer"
>
  <Mail size={17} />
  <span>heycham.official@gmail.com</span>
</a>
    </div>

    <strong className="about-version">
      Version 1.0.0
    </strong>

    <button
      className="password-save-btn"
      onClick={() => openPanel("feedback")}
    >
      Share Your Feedback
    </button>

  </div>
)}

            </div>

            <div className="password-modal-actions">
              <button
                className="password-cancel-btn"
                onClick={closePanel}
                disabled={saving}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Settings;
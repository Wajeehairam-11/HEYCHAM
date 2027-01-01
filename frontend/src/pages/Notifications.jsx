import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Trash2,
  MessageCircle,
  UserPlus,
  Heart,
  MessageSquare,
  AtSign,
  Image,
  Gamepad2,
  Flame,
  Phone,
  Video,
  UserCheck,
  UserMinus,
  Shield,
  Settings,
  Sparkles,
  RefreshCw,
  Inbox,
  X,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useSocket } from "../context/SocketContext";
import api from "../services/api";

import "./Notifications.css";
import { playNotificationSound } from "../utils/notificationSounds";

const notificationIcons = {
  message: MessageCircle,
  message_request: MessageCircle,
  follow_request: UserPlus,
  follow_accepted: UserCheck,
  follow_rejected: UserMinus,
  unfollow: UserMinus,
  like: Heart,
  comment: MessageSquare,
  mention: AtSign,
  story: Image,
  game_invite: Gamepad2,
  streak: Flame,
  voice_call: Phone,
  video_call: Video,
  missed_call: Phone,
  block: Shield,
  system: Sparkles,
};

const notificationColors = {
  message: "message",
  message_request: "message",
  follow_request: "follow",
  follow_accepted: "follow",
  follow_rejected: "follow",
  unfollow: "follow",
  like: "like",
  comment: "comment",
  mention: "mention",
  story: "story",
  game_invite: "game",
  streak: "streak",
  voice_call: "call",
  video_call: "call",
  missed_call: "call",
  block: "system",
  system: "system",
};

function Notifications() {
  const navigate = useNavigate();
  const socket = useSocket();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [confirmClear, setConfirmClear] = useState(false);

  const fetchNotifications = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      setError("");

      const response = await api.get("/notifications");

      const data = response.data;

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.error("Notifications loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load notifications. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // REAL-TIME NOTIFICATIONS
  useEffect(() => {
    if (!socket) return;

    const handleNewNotification = (notification) => {
      if (!notification?._id) {
        fetchNotifications(false);
        return;
      }

      const soundType =
  notification.type === "message" ||
  notification.type === "message_request"
    ? "message"
    : notification.type === "voice_call" ||
      notification.type === "video_call" ||
      notification.type === "missed_call"
      ? "call"
      : "social";

playNotificationSound(soundType);

      setNotifications((previous) => {
        const exists = previous.some(
          (item) => item._id === notification._id
        );

        if (exists) return previous;

        return [notification, ...previous].slice(0, 100);
      });

      if (!notification.isRead) {
        setUnreadCount((previous) => previous + 1);
      }
    };

    socket.on("new_notification", handleNewNotification);

    return () => {
      socket.off("new_notification", handleNewNotification);
    };
  }, [socket, fetchNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications(false);
  };

  // MARK ONE AS READ
  const handleMarkAsRead = async (id) => {
    const selected = notifications.find(
      (item) => item._id === id
    );

    if (!selected || selected.isRead) return;

    setNotifications((previous) =>
      previous.map((item) =>
        item._id === id
          ? { ...item, isRead: true }
          : item
      )
    );

    setUnreadCount((previous) => Math.max(0, previous - 1));

    try {
      await api.patch(`/notifications/${id}/read`);
    } catch (err) {
      console.error("Mark notification as read error:", err);
      fetchNotifications(false);
    }
  };

  // MARK ALL AS READ
  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;

    const previousNotifications = notifications;
    const previousCount = unreadCount;

    setNotifications((previous) =>
      previous.map((item) => ({
        ...item,
        isRead: true,
      }))
    );

    setUnreadCount(0);

    try {
      await api.patch("/notifications/read-all");
    } catch (err) {
      console.error("Mark all as read error:", err);

      setNotifications(previousNotifications);
      setUnreadCount(previousCount);
    }
  };

  // DELETE ONE NOTIFICATION
  const handleDelete = async (id) => {
    const selected = notifications.find(
      (item) => item._id === id
    );

    if (!selected) return;

    setNotifications((previous) =>
      previous.filter((item) => item._id !== id)
    );

    if (!selected.isRead) {
      setUnreadCount((previous) => Math.max(0, previous - 1));
    }

    try {
      await api.delete(`/notifications/${id}`);
    } catch (err) {
      console.error("Delete notification error:", err);
      fetchNotifications(false);
    }
  };

  // CLEAR ALL NOTIFICATIONS
  const handleClearAll = async () => {
    try {
      await api.delete("/notifications/clear");

      setNotifications([]);
      setUnreadCount(0);
      setConfirmClear(false);
    } catch (err) {
      console.error("Clear notifications error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to clear notifications."
      );

      fetchNotifications(false);
      setConfirmClear(false);
    }
  };

  // OPEN NOTIFICATION DESTINATION
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification._id);
    }

    const {
      page,
      conversationId,
      username,
      tab,
    } = notification;

    if (conversationId) {
      navigate(`/chats/${conversationId}`);
      return;
    }

    if (username) {
      navigate(`/user/${username}`);
      return;
    }

    if (page) {
      const destination =
        page.startsWith("/") ? page : `/${page}`;

      navigate(destination, {
        state: tab ? { tab } : undefined,
      });

      return;
    }

    navigate("/notifications");
  };

  const filteredNotifications =
    filter === "unread"
      ? notifications.filter((item) => !item.isRead)
      : notifications;

  const getNotificationIcon = (type) => {
    return notificationIcons[type] || Bell;
  };

  const formatTime = (date) => {
    if (!date) return "";

    const notificationDate = new Date(date);

    if (Number.isNaN(notificationDate.getTime())) {
      return "";
    }

    const now = new Date();
    const difference = now - notificationDate;

    const minutes = Math.floor(difference / 60000);
    const hours = Math.floor(difference / 3600000);
    const days = Math.floor(difference / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return notificationDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  };

  return (
    <div className="notifications-page">
      <div className="notifications-container">

        {/* HEADER */}
        <header className="notifications-header">

          <button
            className="notifications-back"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="notifications-heading">
            <span className="notifications-eyebrow">
              STAY IN THE LOOP
            </span>

            <h1>Notifications</h1>

            <p>
              All your HEYCHAM updates in one place.
            </p>
          </div>

          <button
            className={`notifications-refresh ${
              refreshing ? "is-refreshing" : ""
            }`}
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh notifications"
          >
            <RefreshCw size={19} />
          </button>

        </header>

        {/* SUMMARY */}
        <section className="notifications-summary">

          <div className="notifications-summary-icon">
            <BellRing size={24} />
          </div>

          <div className="notifications-summary-text">
            <strong>
              {unreadCount === 0
                ? "You're all caught up!"
                : `${unreadCount} unread ${
                    unreadCount === 1
                      ? "notification"
                      : "notifications"
                  }`}
            </strong>

            <span>
              {unreadCount === 0
                ? "Nothing new right now. Enjoy your day!"
                : "Here's what's happening around you."}
            </span>
          </div>

          <span className="notifications-summary-count">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>

        </section>

        {/* FILTERS AND ACTIONS */}
        <section className="notifications-toolbar">

          <div className="notifications-filters">

            <button
              className={
                filter === "all" ? "active" : ""
              }
              onClick={() => setFilter("all")}
            >
              All
              <span>{notifications.length}</span>
            </button>

            <button
              className={
                filter === "unread" ? "active" : ""
              }
              onClick={() => setFilter("unread")}
            >
              Unread
              <span>{unreadCount}</span>
            </button>

          </div>

          <div className="notifications-actions">

            {unreadCount > 0 && (
              <button
                className="notifications-action-btn"
                onClick={handleMarkAllRead}
              >
                <CheckCheck size={16} />
                <span>Mark all read</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                className="notifications-action-btn clear"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={16} />
                <span>Clear all</span>
              </button>
            )}

          </div>

        </section>

        {/* ERROR */}
        {error && (
          <div className="notifications-error">
            <span>{error}</span>

            <button onClick={() => fetchNotifications()}>
              Try again
            </button>
          </div>
        )}

        {/* NOTIFICATION LIST */}
        <section className="notifications-list">

          {loading ? (
            <div className="notifications-loading">
              <span className="notifications-spinner" />
              <p>Loading your notifications...</p>
            </div>
          ) : filteredNotifications.length === 0 ? (

            <div className="notifications-empty">

              <div className="notifications-empty-icon">
                <Inbox size={34} />
              </div>

              <h3>
                {filter === "unread"
                  ? "You're all caught up!"
                  : "No notifications yet"}
              </h3>

              <p>
                {filter === "unread"
                  ? "You don't have any unread notifications."
                  : "When something happens on HEYCHAM, you'll see it here."}
              </p>

              {filter === "unread" && (
                <button
                  onClick={() => setFilter("all")}
                >
                  View all notifications
                </button>
              )}

            </div>

          ) : (

            <div className="notifications-items">

              {filteredNotifications.map((notification) => {
                const Icon = getNotificationIcon(
                  notification.type
                );

                const color =
                  notificationColors[notification.type] ||
                  "system";

                return (
                  <article
                    className={`notification-card ${
                      notification.isRead ? "read" : "unread"
                    }`}
                    key={notification._id}
                  >

                    <button
                      className="notification-main"
                      onClick={() =>
                        handleNotificationClick(notification)
                      }
                    >

                      <div
                        className={`notification-icon ${color}`}
                      >
                        {notification.sender?.avatar ? (
                          <img
                            src={notification.sender.avatar}
                            alt=""
                          />
                        ) : (
                          <Icon size={21} />
                        )}
                      </div>

                      <div className="notification-content">

                        <div className="notification-title-row">
                          <h3>
                            {notification.title}
                          </h3>

                          {!notification.isRead && (
                            <span className="notification-unread-dot" />
                          )}
                        </div>

                        <p>
                          {notification.message}
                        </p>

                        <span className="notification-time">
                          {formatTime(notification.createdAt)}
                        </span>

                      </div>

                    </button>

                    <div className="notification-card-actions">

                      {!notification.isRead && (
                        <button
                          className="notification-mark-btn"
                          onClick={() =>
                            handleMarkAsRead(notification._id)
                          }
                          title="Mark as read"
                          aria-label="Mark as read"
                        >
                          <Check size={16} />
                        </button>
                      )}

                      <button
                        className="notification-delete-btn"
                        onClick={() =>
                          handleDelete(notification._id)
                        }
                        title="Delete notification"
                        aria-label="Delete notification"
                      >
                        <X size={17} />
                      </button>

                    </div>

                  </article>
                );
              })}

            </div>

          )}

        </section>

        {/* FOOTER NOTE */}
        {!loading && notifications.length > 0 && (
          <div className="notifications-footer-note">
            <Sparkles size={15} />
            <span>You're up to date with HEYCHAM.</span>
          </div>
        )}

      </div>

      {/* CLEAR CONFIRMATION */}
      {confirmClear && (
        <div
          className="notifications-modal-overlay"
          onClick={() => setConfirmClear(false)}
        >
          <div
            className="notifications-confirm-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="notifications-confirm-icon">
              <Trash2 size={25} />
            </div>

            <h3>Clear all notifications?</h3>

            <p>
              This will permanently delete all your notifications.
              This action cannot be undone.
            </p>

            <div className="notifications-confirm-actions">

              <button
                className="notifications-cancel"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>

              <button
                className="notifications-confirm-delete"
                onClick={handleClearAll}
              >
                Clear all
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Notifications;
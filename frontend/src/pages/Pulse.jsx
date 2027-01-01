import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
 
  UserRound,
  Check,
  X,
  Loader2,
  Users,
  Bell,
  MessageCircle,
  Gamepad2,
  Clock,
  CheckCheck,
  Trash2,
} from "lucide-react";

import api from "../services/api";
import { useSocket } from "../context/SocketContext";
import "./Pulse.css";

function Pulse() {
  const navigate = useNavigate();
  const socket = useSocket();

  const [activeTab, setActiveTab] = useState("follow");

  const [requests, setRequests] = useState([]);
  const [newFollowers, setNewFollowers] = useState([]);
  const [messageRequests, setMessageRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
const [gameInvitations, setGameInvitations] = useState([]);
const [activeGames, setActiveGames] = useState([]);
const [recentGames, setRecentGames] = useState([]);
const [gamesLoading, setGamesLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");

  // FETCH PULSE DATA
const fetchPulseData = useCallback(async () => {
  setLoading(true);
  setGamesLoading(true);
  setError("");

  const results = await Promise.allSettled([
    api.get("/profile/requests"),
    api.get("/notifications"),
    api.get("/chats/message-requests"),
    api.get("/games/pulse"),
  ]);

  const [
    requestResult,
    notificationResult,
    messageResult,
    gamesResult,
  ] = results;

  let hasError = false;

  if (requestResult.status === "fulfilled") {
    setRequests(requestResult.value.data.requests || []);
setNewFollowers(requestResult.value.data.newFollowers || []);
  } else {
    console.error("Follow requests error:", requestResult.reason);
    hasError = true;
  }

  if (notificationResult.status === "fulfilled") {
    setNotifications(
  (notificationResult.value.data.notifications || []).filter(
    (item) =>
      !["message", "new_message"].includes(item.type)
  )
);
  } else {
    console.error("Notifications error:", notificationResult.reason);
    hasError = true;
  }

  if (messageResult.status === "fulfilled") {
    setMessageRequests(messageResult.value.data.requests || []);
  } else {
    console.error("Message requests error:", messageResult.reason);
    hasError = true;
  }

  if (gamesResult.status === "fulfilled") {
    setGameInvitations(gamesResult.value.data.invitations || []);
    setActiveGames(gamesResult.value.data.activeGames || []);
    setRecentGames(gamesResult.value.data.recentGames || []);
  } else {
    console.error("Games Pulse error:", gamesResult.reason);
    hasError = true;
  }

  if (hasError) {
    setError("Some Pulse activities could not be loaded. Please refresh.");
  }

  setLoading(false);
  setGamesLoading(false);
}, []);

  useEffect(() => {
    fetchPulseData();
  }, [fetchPulseData]);

  // REAL-TIME UPDATES
  useEffect(() => {
    if (!socket) return;

    const refreshGameActivity = async () => {
  try {
    const response = await api.get("/games/pulse");

    setGameInvitations(response.data.invitations || []);
    setActiveGames(response.data.activeGames || []);
    setRecentGames(response.data.recentGames || []);
  } catch (err) {
    console.error("Game activity refresh failed:", err);
  }
};

    const handleNotification = (notification) => {
      if (!notification?._id) return;
if (["message", "new_message"].includes(notification.type)) {
  return;
}

      setNotifications((previous) => {
        if (
          previous.some(
            (item) => item._id === notification._id
          )
        ) {
          return previous;
        }

        return [notification, ...previous];
      });

      if (notification.type === "follow_request") {
        if (notification.type === "new_follower") {
  api
    .get("/profile/requests")
    .then((response) => {
      setRequests(response.data.requests || []);
      setNewFollowers(response.data.newFollowers || []);
    })
    .catch((err) => {
      console.error("New follower refresh failed:", err);
    });
}
        api
          .get("/profile/requests")
          .then((response) => {
            setRequests(response.data.requests || []);
          })
          .catch((err) => {
            console.error("Follow request refresh failed:", err);
          });
      }

      if (notification.type === "message_request") {
        api
          .get("/chats/message-requests")
          .then((response) => {
            setMessageRequests(response.data.requests || []);
          })
          .catch((err) => {
            console.error("Message request refresh failed:", err);
          });
      }
    };

    const refreshMessageRequests = () => {
      api
        .get("/chats/message-requests")
        .then((response) => {
          setMessageRequests(response.data.requests || []);
        })
        .catch((err) => {
          console.error("Message request refresh failed:", err);
        });
    };

    socket.on("new_notification", handleNotification);
    socket.on("message_request_received", refreshMessageRequests);
    socket.on("message_request_updated", refreshMessageRequests);
socket.on("game_session_updated", refreshGameActivity);

    return () => {
      socket.off("new_notification", handleNotification);
      socket.off(
        "message_request_received",
        refreshMessageRequests
      );
      socket.off(
        "message_request_updated",
        refreshMessageRequests
      );
      socket.off("game_session_updated", refreshGameActivity);
    };
  }, [socket]);

  // ACCEPT OR REJECT FOLLOW REQUEST
  const handleRequest = async (userId, action) => {
    try {
      setProcessingId(userId);
      setError("");

      if (action === "accept") {
        await api.post(`/profile/requests/${userId}/accept`);
      } else {
        await api.post(`/profile/requests/${userId}/reject`);
      }

      setRequests((previous) =>
        previous.filter(
          (request) => request._id !== userId
        )
      );

      const relatedNotification = notifications.find(
        (item) =>
          item.type === "follow_request" &&
          String(item.relatedId) === String(userId)
      );

      if (
        relatedNotification &&
        !relatedNotification.isRead
      ) {
        await markAsRead(relatedNotification._id);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to process follow request."
      );
    } finally {
      setProcessingId(null);
    }
  };

  // ACCEPT MESSAGE REQUEST
  const handleAcceptMessage = async (conversationId) => {
    try {
      setProcessingId(conversationId);
      setError("");

      await api.patch(
        `/chats/message-requests/${conversationId}/accept`
      );

      setMessageRequests((previous) =>
        previous.filter(
          (request) =>
            request._id !== conversationId
        )
      );

      // Accepted conversation will now appear in normal Chats.
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to accept message request."
      );
    } finally {
      setProcessingId(null);
    }
  };

  // REJECT MESSAGE REQUEST
  const handleRejectMessage = async (conversationId) => {
    try {
      setProcessingId(conversationId);
      setError("");

      await api.patch(
        `/chats/message-requests/${conversationId}/reject`
      );

      setMessageRequests((previous) =>
        previous.filter(
          (request) =>
            request._id !== conversationId
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to reject message request."
      );
    } finally {
      setProcessingId(null);
    }
  };

  // REFRESH GAME ACTIVITY
const refreshGames = async () => {
  try {
    const response = await api.get("/games/pulse");

    setGameInvitations(response.data.invitations || []);
    setActiveGames(response.data.activeGames || []);
    setRecentGames(response.data.recentGames || []);
  } catch (err) {
    console.error("Unable to refresh games:", err);
  }
};

// ACCEPT GAME INVITATION
const handleJoinGame = async (sessionId) => {
  try {
    setProcessingId(sessionId);
    setError("");

    await api.patch(`/games/${sessionId}/accept`);

    await refreshGames();

    navigate(`/games?sessionId=${sessionId}`);
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to join this game."
    );
  } finally {
    setProcessingId(null);
  }
};

// RESUME GAME
const handleResumeGame = (sessionId) => {
  navigate(`/games?sessionId=${sessionId}`);
};

// GAME DISPLAY NAME
const getGameName = (gameId) => {
  const names = {
    tictactoe: "Tic Tac Toe",
    rps: "Rock Paper Scissors",
    2048: "2048",
    memory: "Memory Match",
    snake: "Snake",
    hangman: "Hangman",
    wouldyourather: "Would You Rather",
    emoji: "Emoji Challenge",
  };

  return names[gameId] || "Game";
};

// PLAYER DISPLAY NAME
const getPlayerName = (player) => {
  if (!player) return "Unknown player";

  return (
    player.fullName ||
    player.name ||
    (player.username ? `@${player.username}` : "Player")
  );
};

// GAME RESULT
const getGameResult = (game) => {
  if (game.isDraw) return "Draw";

  if (game.winner) {
    return `${getPlayerName(game.winner)} won`;
  }

  return game.outcome || "Completed";
};

// GAME DATE
const formatGameDate = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

// DELETE ONE ITEM FROM PULSE
const handleDeleteItem = async (type, id) => {
  try {
    setProcessingId(id);

    if (type === "follow") {
      await api.delete(`/profile/requests/received/${id}`);
      setRequests((prev) => prev.filter((item) => item._id !== id));
    }

    if (type === "messages") {
      await api.delete(`/chats/message-requests/${id}`);
      setMessageRequests((prev) => prev.filter((item) => item._id !== id));
    }

    if (type === "games") {
      await api.delete(`/games/pulse/${id}`);
      setGameInvitations((prev) => prev.filter((item) => item._id !== id));
      setActiveGames((prev) => prev.filter((item) => item._id !== id));
      setRecentGames((prev) => prev.filter((item) => item._id !== id));
    }

    if (type === "activity") {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((item) => item._id !== id));
    }
  } catch (err) {
    setError(err.response?.data?.message || "Unable to delete item.");
  } finally {
    setProcessingId(null);
  }
};

// CLEAR CURRENT PULSE TAB
const handleClearTab = async () => {
  if (!window.confirm(`Clear all ${activeTab === "follow" ? "follow requests" : activeTab === "messages" ? "message requests" : activeTab === "games" ? "games activity" : "notifications"}?`)) {
    return;
  }

  try {
    setLoading(true);

    if (activeTab === "follow") {
      await api.delete("/profile/requests/received/clear");
      setRequests([]);
    }

    if (activeTab === "messages") {
      await api.delete("/chats/message-requests/clear");
      setMessageRequests([]);
    }

    if (activeTab === "games") {
      await api.delete("/games/pulse/clear");
      setGameInvitations([]);
      setActiveGames([]);
      setRecentGames([]);
    }

    if (activeTab === "activity") {
      await api.delete("/notifications/clear");
      setNotifications([]);
    }
  } catch (err) {
    setError(err.response?.data?.message || "Unable to clear items.");
  } finally {
    setLoading(false);
  }
};

  // MARK NOTIFICATION AS READ
  const markAsRead = async (notificationId) => {
    try {
      await api.patch(
        `/notifications/${notificationId}/read`
      );

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? { ...item, isRead: true }
            : item
        )
      );
    } catch (err) {
      console.error(
        "Unable to mark notification as read:",
        err
      );
    }
  };

  // UNREAD COUNT
  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length;

  // NOTIFICATION CLICK
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markAsRead(notification._id);
    }

    if (notification.type === "follow_request") {
      setActiveTab("follow");
    }

    if (notification.type === "message_request") {
      setActiveTab("messages");
    }
  };

  // TABS
  const tabs = [
    {
      id: "follow",
      label: "Follow Requests",
      icon: Users,
      count: requests.length,
    },
    {
      id: "messages",
      label: "Message Requests",
      icon: MessageCircle,
      count: messageRequests.length,
    },
    {
     id: "games",
label: "Games",
icon: Gamepad2,
count: gameInvitations.length + activeGames.length + recentGames.length,
    },
    {
      id: "activity",
      label: "Activity",
      icon: Bell,
      count: notifications.length,
    },
  ];

  return (
    <div className="pulse-page">
      {/* HEADER */}
      <header className="pulse-header">
       

        <div className="pulse-heading">
          <h1>Pulse</h1>
          <p>Everything happening around you.</p>
        </div>

        {unreadCount > 0 && (
          <span className="pulse-unread-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </header>

      <main className="pulse-content">
        {/* TABS */}
        <nav className="pulse-tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                className={`pulse-tab ${
                  activeTab === tab.id ? "active" : ""
                }`}
                onClick={() => setActiveTab(tab.id)}
                type="button"
              >
                <Icon size={18} />

                <span>{tab.label}</span>

                {tab.count > 0 && (
                  <span className="pulse-tab-count">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ERROR */}
        {error && (
          <div className="pulse-error">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* LOADING */}
        {loading ? (
          <div className="pulse-state">
            <Loader2
              size={30}
              className="pulse-loader"
            />
            <p>Loading your Pulse...</p>
          </div>
        ) : (
          <>
            {/* FOLLOW REQUESTS */}
            {activeTab === "follow" && (
              <section className="pulse-section">
                <div className="pulse-section-heading">
                  <div>
                    <h2>Follow Requests</h2>
                    <p>
                      People who want to connect with you.
                    </p>
                  </div>

                  <div className="pulse-heading-actions">
  <span>{requests.length}</span>
  {requests.length > 0 && (
    <button className="pulse-clear-btn" onClick={handleClearTab} type="button">
      <Trash2 size={15} /> Clear All
    </button>
  )}
</div>
                </div>

               {requests.length === 0 && newFollowers.length === 0 ? (
  <div className="pulse-empty">
    <Users size={34} />
    <h3>No follow requests</h3>
    <p>
      When someone requests to follow you or starts following you,
      you'll find them here.
    </p>
  </div>
) : (
  <div className="pulse-list">
    {[...requests, ...newFollowers].map((request) => (
      <article
        className="pulse-card"
        key={`${request.type}-${request._id}`}
      >
        <button
          className="pulse-user"
          onClick={() => navigate(`/user/${request.username}`)}
          type="button"
        >
          {request.avatar ? (
            <img src={request.avatar} alt={request.username} />
          ) : (
            <div className="pulse-avatar-placeholder">
              <UserRound size={23} />
            </div>
          )}

          <div className="pulse-user-info">
            <strong>
              {request.fullName ||
                request.name ||
                request.username}
            </strong>

            <span>@{request.username}</span>

            {request.bio && <small>{request.bio}</small>}

            <small>
              {request.type === "new_follower"
                ? "Started following you"
                : "Requested to follow you"}
            </small>
          </div>
        </button>

        <div className="pulse-actions">
          <button
            type="button"
            className="pulse-delete-btn"
            title="Delete"
            disabled={processingId === request._id}
            onClick={() =>
              handleDeleteItem(
                request.type === "new_follower"
                  ? "newFollower"
                  : "follow",
                request._id
              )
            }
          >
            <Trash2 size={17} />
          </button>

          {request.type === "request" && (
            <>
              <button
                className="pulse-accept"
                disabled={processingId === request._id}
                onClick={() => handleRequest(request._id, "accept")}
                type="button"
              >
                {processingId === request._id ? (
                  <Loader2 size={16} className="pulse-loader" />
                ) : (
                  <Check size={17} />
                )}
                Accept
              </button>

              <button
                className="pulse-reject"
                disabled={processingId === request._id}
                onClick={() => handleRequest(request._id, "reject")}
                type="button"
              >
                <X size={17} />
                Reject
              </button>
            </>
          )}

          {request.type === "new_follower" && (
            <button
              type="button"
              className="pulse-accept"
              onClick={() => navigate(`/user/${request.username}`)}
            >
              Follow Back
            </button>
          )}
        </div>
      </article>
    ))}
  </div>
)}
              </section>
            )}

            {/* MESSAGE REQUESTS */}
            {activeTab === "messages" && (
              <section className="pulse-section">
                <div className="pulse-section-heading">
                  <div>
                    <h2>Message Requests</h2>
                    <p>
                      Messages from people you haven't connected
                      with yet.
                    </p>
                  </div>

                 <div className="pulse-heading-actions">
  <span>{messageRequests.length}</span>

  {messageRequests.length > 0 && (
    <button
      className="pulse-clear-btn"
      onClick={handleClearTab}
      type="button"
    >
      <Trash2 size={15} /> Clear All
    </button>
  )}
</div>
                </div>

                {messageRequests.length === 0 ? (
                  <div className="pulse-empty">
                    <MessageCircle size={35} />
                    <h3>No message requests</h3>
                    <p>
                      When someone outside your connections
                      messages you, their request will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="pulse-list">
                    {messageRequests.map((request) => {
                      const sender = request.sender;

                      const preview = request.lastMessage;

                      return (
                        <article
                          className="pulse-card message-request-card"
                          key={request._id}
                        >
                          <div className="pulse-message-user">
                            {sender?.avatar ? (
                              <img
                                src={sender.avatar}
                                alt={sender.username || "User"}
                              />
                            ) : (
                              <div className="pulse-avatar-placeholder">
                                <UserRound size={23} />
                              </div>
                            )}

                            <div className="pulse-user-info">
                              <strong>
                                {sender?.fullName ||
                                  sender?.name ||
                                  sender?.username ||
                                  "Unknown user"}
                              </strong>

                              {sender?.username && (
                                <span>
                                  @{sender.username}
                                </span>
                              )}

                              <small className="message-preview">
                                {preview?.text ||
                                  (preview?.messageType === "image"
                                    ? "Sent an image"
                                    : preview?.messageType === "video"
                                    ? "Sent a video"
                                    : preview?.messageType === "audio"
                                    ? "Sent an audio message"
                                    : preview?.messageType === "file"
                                    ? "Sent a file"
                                    : "New message request")}
                              </small>
                            </div>
                          </div>

                          <div className="pulse-actions">
                            <button
  type="button"
  className="pulse-delete-btn"
  title="Delete"
  disabled={processingId === request._id}
  onClick={() => handleDeleteItem("messages", request._id)}
>
  <Trash2 size={17} />
</button>
                            <button
                              className="pulse-accept"
                              disabled={
                                processingId === request._id
                              }
                              onClick={() =>
                                handleAcceptMessage(request._id)
                              }
                              type="button"
                            >
                              {processingId === request._id ? (
                                <Loader2
                                  size={16}
                                  className="pulse-loader"
                                />
                              ) : (
                                <Check size={17} />
                              )}
                              Accept
                            </button>

                            <button
                              className="pulse-reject"
                              disabled={
                                processingId === request._id
                              }
                              onClick={() =>
                                handleRejectMessage(request._id)
                              }
                              type="button"
                            >
                              <X size={17} />
                              Reject
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* GAMES */}
{activeTab === "games" && (
  <section className="pulse-section">

    {gamesLoading ? (
      <div className="pulse-state">
        <Loader2 size={28} className="pulse-loader" />
        <p>Loading your games...</p>
      </div>
    ) : (
      <>
        {/* GAME INVITATIONS */}
        <div className="pulse-section-heading">
          <div>
            <h2>Game Invitations</h2>
            <p>Friends who invited you to play.</p>
          </div>

          <div className="pulse-heading-actions">
  <span>{gameInvitations.length + activeGames.length + recentGames.length}</span>

  {(gameInvitations.length + activeGames.length + recentGames.length) > 0 && (
    <button
      className="pulse-clear-btn"
      onClick={handleClearTab}
      type="button"
    >
      <Trash2 size={15} /> Clear All
    </button>
  )}
</div>
        </div>

        {gameInvitations.length === 0 ? (
          <div className="pulse-empty">
            <Gamepad2 size={32} />
            <h3>No game invitations</h3>
            <p>
              When a friend invites you to play, their
              invitation will appear here.
            </p>
          </div>
        ) : (
          <div className="pulse-list">
            {gameInvitations.map((game) => {
              const inviter =
                game.createdBy ||
                game.players?.find(
                  (player) =>
                    String(player._id) !== String(game.createdBy?._id)
                );

              return (
                <article className="pulse-card" key={game._id}>
                  <div className="pulse-message-user">
                    {inviter?.avatar ? (
                      <img
                        src={inviter.avatar}
                        alt={inviter.username || "Player"}
                      />
                    ) : (
                      <div className="pulse-avatar-placeholder">
                        <Gamepad2 size={22} />
                      </div>
                    )}

                    <div className="pulse-user-info">
                      <strong>
                        {getPlayerName(inviter)}
                      </strong>

                      <span>
                        Invited you to play{" "}
                        {getGameName(game.gameId)}
                      </span>

                      <small>
                        {formatGameDate(game.createdAt)}
                      </small>
                    </div>
                  </div>

                  <div className="pulse-actions">
                    <button
  type="button"
  className="pulse-delete-btn"
  title="Delete"
  disabled={processingId === game._id}
  onClick={() => handleDeleteItem("games", game._id)}
>
  <Trash2 size={17} />
</button>
                    <button
                      type="button"
                      className="pulse-accept"
                      disabled={processingId === game._id}
                      onClick={() => handleJoinGame(game._id)}
                    >
                      {processingId === game._id ? (
                        <Loader2
                          size={16}
                          className="pulse-loader"
                        />
                      ) : (
                        <Gamepad2 size={16} />
                      )}
                      Join Game
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* CONTINUE PLAYING */}
        <div className="pulse-section-heading">
          <div>
            <h2>Continue Playing</h2>
            <p>Pick up where you left off.</p>
          </div>

         <div className="pulse-heading-actions">
  <span>{activeGames.length}</span>
</div>
        </div>

        {activeGames.length === 0 ? (
          <div className="pulse-empty">
            <Clock size={32} />
            <h3>No active games</h3>
            <p>
              Your unfinished multiplayer games will
              appear here.
            </p>
          </div>
        ) : (
          <div className="pulse-list">
            {activeGames.map((game) => (
              <article className="pulse-card" key={game._id}>
                <div className="pulse-message-user">
                  <div className="pulse-avatar-placeholder">
                    <Gamepad2 size={22} />
                  </div>

                  <div className="pulse-user-info">
                    <strong>{getGameName(game.gameId)}</strong>

                    <span>
                      {game.players
                        ?.map(getPlayerName)
                        .join(" • ")}
                    </span>

                    <small>
                      Last played:{" "}
                      {formatGameDate(game.lastPlayedAt)}
                    </small>
                  </div>
                </div>

                <div className="pulse-actions">
                  <button
  type="button"
  className="pulse-delete-btn"
  title="Delete"
  disabled={processingId === game._id}
  onClick={() => handleDeleteItem("games", game._id)}
>
  <Trash2 size={17} />
</button>
                  <button
                    type="button"
                    className="pulse-accept"
                    onClick={() => handleResumeGame(game._id)}
                  >
                    <Gamepad2 size={16} />
                    Resume
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* RECENT GAME ACTIVITY */}
        <div className="pulse-section-heading">
          <div>
            <h2>Recent Game Activity</h2>
            <p>Your recently completed games.</p>
          </div>

          <div className="pulse-heading-actions">
  <span>{recentGames.length}</span>
</div>
        </div>

        {recentGames.length === 0 ? (
          <div className="pulse-empty">
            <CheckCheck size={32} />
            <h3>No recent game activity</h3>
            <p>
              Completed multiplayer games will appear here.
            </p>
          </div>
        ) : (
          <div className="pulse-list">
            {recentGames.map((game) => (
              <article className="pulse-card" key={game._id}>
                <div className="pulse-message-user">
                  <div className="pulse-avatar-placeholder">
                    <CheckCheck size={22} />
                  </div>

                  <div className="pulse-user-info">
                    <strong>{getGameName(game.gameId)}</strong>

                    <span>
                      {game.players
                        ?.map(getPlayerName)
                        .join(" • ")}
                    </span>

                    <small>
                      {getGameResult(game)} ·{" "}
                      {formatGameDate(
                        game.lastPlayedAt || game.updatedAt
                      )}
                    </small>
                  </div>
                </div>
                                <div className="pulse-actions">
                  <button
                    type="button"
                    className="pulse-delete-btn"
                    title="Delete"
                    disabled={processingId === game._id}
                    onClick={() => handleDeleteItem("games", game._id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </>
    )}
  </section>
)}

                     {/* ACTIVITY */}
            {activeTab === "activity" && (
              <section className="pulse-section">
                <div className="pulse-section-heading">
                  <div>
                    <h2>Recent Activity</h2>
                    <p>Your latest notifications.</p>
                  </div>

                  <div className="pulse-heading-actions">
                    {unreadCount > 0 && (
                      <button
                        className="pulse-read-all"
                        type="button"
                        onClick={async () => {
                          try {
                            await api.patch("/notifications/read-all");

                            setNotifications((previous) =>
                              previous.map((item) => ({
                                ...item,
                                isRead: true,
                              }))
                            );
                          } catch (err) {
                            setError(
                              "Unable to mark notifications as read."
                            );
                          }
                        }}
                      >
                        <CheckCheck size={16} />
                        Read all
                      </button>
                    )}

                    {notifications.length > 0 && (
                      <button
                        className="pulse-clear-btn"
                        onClick={handleClearTab}
                        type="button"
                      >
                        <Trash2 size={15} />
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {notifications.length === 0 ? (
                  <div className="pulse-empty">
                    <Bell size={34} />
                    <h3>All quiet here</h3>
                    <p>
                      Your activity notifications will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="pulse-list">
                    {notifications.map((notification) => (
                      <div
                        className="pulse-notification-row"
                        key={notification._id}
                      >
                        <button
                          className={`pulse-notification ${
                            !notification.isRead ? "unread" : ""
                          }`}
                          onClick={() =>
                            handleNotificationClick(notification)
                          }
                          type="button"
                        >
                          <div className="pulse-notification-icon">
                            <Bell size={20} />
                          </div>

                          <div className="pulse-notification-info">
                            <strong>{notification.title}</strong>

                            <p>
                              {notification.sender?.username
                                ? `@${notification.sender.username} `
                                : ""}
                              {notification.message}
                            </p>

                            <small>
                              <Clock size={13} />
                              {new Date(
                                notification.createdAt
                              ).toLocaleString()}
                            </small>
                          </div>

                          {!notification.isRead && (
                            <span className="pulse-unread-dot" />
                          )}
                        </button>

                        <button
                          type="button"
                          className="pulse-delete-btn"
                          title="Delete notification"
                          disabled={processingId === notification._id}
                          onClick={() =>
                            handleDeleteItem(
                              "activity",
                              notification._id
                            )
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default Pulse;
import { useCallback, useEffect, useState } from "react";

import {
  Home,
  MessageCircle,
  Compass,
  Activity,
  UserRound,
  Search,
  Heart,
  Sparkles,
  Gamepad2,
  Smile,
  ShieldCheck,
  MoreHorizontal,
} from "lucide-react";

import {
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import api from "../services/api";
import { unlockNotificationSounds } from "../utils/notificationSounds";

import { Download } from "lucide-react";
import { usePWAInstall } from "../context/PWAInstallContext";

import "./AppLayout.css";

const navigation = [
  { name: "Home", path: "/", icon: Home },
  { name: "Chats", path: "/chats", icon: MessageCircle },
  { name: "Discover", path: "/discover", icon: Compass },
  { name: "Games", path: "/games", icon: Gamepad2 },
  { name: "Pulse", path: "/pulse", icon: Activity },
  { name: "Profile", path: "/profile", icon: UserRound },
  { name: "AURA", path: "/mood", icon: Sparkles },
];


const ADMIN_EMAIL = "paisaura.official@gmail.com";

function AppLayout({ children }) {
  const { user } = useAuth();
  const socket = useSocket();

  const {
  showHomeInstallButton,
  openInstallModal,
} = usePWAInstall();

  const navigate = useNavigate();
  const location = useLocation();

  const [pulseCount, setPulseCount] = useState(0);
const [chatUnreadCount, setChatUnreadCount] = useState(0);
const [showMoreMenu, setShowMoreMenu] = useState(false);

  const displayName =
    user?.name ||
    user?.fullName ||
    user?.username ||
    "there";

  // ADMIN ACCESS
  const isAdmin =
    user?.email?.trim().toLowerCase() === ADMIN_EMAIL;

  // ADMIN NAVIGATION
  const visibleNavigation = isAdmin
  ? [
      ...navigation,
      {
        name: "Smile Studio",
        path: "/admin/daily-smile",
        icon: Smile,
      },
      {
        name: "Play Zone Admin",
        path: "/admin/play-zone",
        icon: ShieldCheck,
      },
    ]
  : navigation;

// FETCH PULSE NOTIFICATION COUNT
const fetchCounts = useCallback(async () => {
  try {
    // Pulse open hai toh badge hide rakho
    const isPulsePage = location.pathname === "/pulse";

    const [
  requestsResult,
  notificationsResult,
  messagesResult,
  gamesResult,
  conversationsResult,
] = await Promise.allSettled([
  api.get("/profile/requests"),
  api.get("/notifications"),
  api.get("/chats/message-requests"),
  api.get("/games/pulse"),
  api.get("/chats/conversations").then((res) => {
  console.log("LAYOUT USER:", user?._id || user?.id);
  console.log("LAYOUT UNREAD:", res.data.conversations.map(c => ({
    id: c._id,
    unread: c.unreadCount
  })));
  return res;
}),
]);

    let totalCount = 0;

    // Follow requests + public new followers
    if (requestsResult.status === "fulfilled") {
      const data = requestsResult.value.data;

      totalCount += data.requests?.length || 0;
      totalCount += data.newFollowers?.length || 0;
    }

    // Unread notifications
    if (notificationsResult.status === "fulfilled") {
      const notifications =
        notificationsResult.value.data.notifications || [];

      totalCount += notifications.filter(
  (item) =>
    !item.isRead &&
    ![
      "message",
      "new_message",
      "follow_request",
      "new_follower",
      "message_request",
      "game_invite",
    ].includes(item.type)
).length;
    }

    // Message requests
    if (messagesResult.status === "fulfilled") {
      totalCount +=
        messagesResult.value.data.requests?.length || 0;
    }

    // Game invitations
    if (gamesResult.status === "fulfilled") {
      totalCount +=
        gamesResult.value.data.invitations?.length || 0;
    }

    setPulseCount(isPulsePage ? 0 : totalCount);

    const conversations =
  conversationsResult.status === "fulfilled"
    ? conversationsResult.value.data.conversations || []
    : [];

const unreadTotal = conversations.filter(
  (conversation) => Number(conversation.unreadCount || 0) > 0
).length;

setChatUnreadCount(unreadTotal);

console.log(
  "CONVERSATION API RESPONSE:",
  conversationsResult.status === "fulfilled"
    ? conversationsResult.value.data.conversations.map(c => ({
        id: c._id,
        unreadCount: c.unreadCount
      }))
    : conversationsResult.reason
);



console.log("CHAT BADGE COUNT:", unreadTotal);



  } catch (error) {
    console.error("Pulse count error:", error);
  }
}, [location.pathname]);

// REAL-TIME CHAT COUNT + NOTIFICATION SOUND
useEffect(() => {
  if (!socket || !user) return;

  const myId = String(user._id || user.id);

  const handleNewMessage = (message) => {
    const senderId = String(
      message.sender?._id || message.sender
    );

    if (senderId === myId) return;

    if (!window.location.pathname.startsWith("/chats")) {
  import("../utils/notificationSounds").then(
    ({ playNotificationSound }) => {
      playNotificationSound("message");
    }
  );
}

    fetchCounts();
  };

  const handleReconnect = () => {
    fetchCounts();
  };

  socket.on("new_message", handleNewMessage);
  socket.on("connect", handleReconnect);

  return () => {
    socket.off("new_message", handleNewMessage);
    socket.off("connect", handleReconnect);
  };
}, [socket, user, fetchCounts]);

useEffect(() => {
  if (user) {
    fetchCounts();
  }
}, [user, fetchCounts]);



// MARK NOTIFICATIONS AS READ WHEN PULSE OPENS
useEffect(() => {
  if (location.pathname !== "/pulse" || !user) return;

  const markPulseAsRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setPulseCount(0);
    } catch (error) {
      console.error("Unable to clear Pulse notifications:", error);
    }
  };

  markPulseAsRead();
}, [location.pathname, user]);


  // MOBILE PRIMARY NAVIGATION
const mobilePrimaryNames = [
  "Home",
  "Chats",
  "Discover",
  "Games",
  "Profile",
];

const mobilePrimaryNavigation = visibleNavigation.filter((item) =>
  mobilePrimaryNames.includes(item.name)
);

const mobileMoreNavigation = visibleNavigation.filter(
  (item) => !mobilePrimaryNames.includes(item.name)
);

// UNLOCK NOTIFICATION AUDIO AFTER USER INTERACTION
useEffect(() => {
  const unlockAudio = () => {
    unlockNotificationSounds();

    window.removeEventListener("click", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
  };

  window.addEventListener("click", unlockAudio);
  window.addEventListener("touchstart", unlockAudio);

  return () => {
    window.removeEventListener("click", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
  };
}, []);

// NAVIGATION
const renderNavigation = (mobile = false, items = visibleNavigation) =>
  items.map((item) => {
    const Icon = item.icon;

    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === "/"}
       onClick={() => {
  unlockNotificationSounds();
  if (mobile) setShowMoreMenu(false);
}}
        className={({ isActive }) =>
          `${mobile ? "layout-mobile-link" : "layout-nav-link"} ${
            isActive ? "layout-active" : ""
          } ${
            ["Smile Studio", "Play Zone Admin"].includes(item.name)
              ? "layout-admin-link"
              : ""
          }`
        }
      >
        <span className="layout-nav-icon">
          <Icon size={mobile ? 21 : 19} />

          {item.path === "/pulse" && pulseCount > 0 && (
            <span className="layout-badge">
              {pulseCount > 99 ? "99+" : pulseCount}
            </span>
          )}

          {item.path === "/chats" && chatUnreadCount > 0 && (
            <span className="layout-badge">
              {chatUnreadCount > 99 ? "99+" : chatUnreadCount}
            </span>
          )}
        </span>

        <span className="layout-nav-label">{item.name}</span>
      </NavLink>
    );
  });

  // PAGE DETECTION
  const isChatPage = location.pathname === "/chats";

  const isIndividualChat =
    location.pathname.startsWith("/chats/") &&
    location.pathname !== "/chats";

  const isStoryPage =
    location.pathname.startsWith("/stories");

  return (
    <div
      className={`hey-layout ${
        isChatPage ? "layout-fullscreen-chat" : ""
      } ${
        isIndividualChat ? "layout-individual-chat" : ""
      } ${
        isStoryPage ? "layout-fullscreen-story" : ""
      }`}
    >
      <div className="layout-main">

        {/* COMMON HEADER */}
        <header className="layout-header">

          {/* BRAND */}
          <button
            className="layout-brand"
            onClick={() => navigate("/")}
            type="button"
          >
            <span className="layout-brand-icon">
              <MessageCircle size={22} />
            </span>

            <span>
              <strong>HEYCHAM</strong>
              <small>Chat. Connect. Repeat.</small>
            </span>
          </button>

          {/* DESKTOP NAVIGATION */}
          <nav className="layout-desktop-navigation">
            {renderNavigation()}
          </nav>

          {/* HEADER ACTIONS */}
          <div className="layout-header-actions">

{/* HOME INSTALL BUTTON */}
{showHomeInstallButton && (
  <button
    type="button"
    className="layout-install-button"
    onClick={openInstallModal}
  >
    <Download size={17} />
    <span>Install App</span>
  </button>
)}

            {/* GREETING */}
            <div className="layout-header-greeting">
              <span>Hi,</span>

              <strong>
                {displayName.split(" ")[0]}!
              </strong>
            </div>

            {/* SEARCH */}
            <button
              className="layout-icon-button"
              onClick={() => navigate("/discover")}
              aria-label="Search people"
              type="button"
            >
              <Search size={19} />
            </button>

            {/* PROFILE */}
            <button
              className="layout-user-avatar"
              onClick={() => navigate("/profile")}
              aria-label="Open profile"
              type="button"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt="Profile"
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </button>

          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="layout-content">
          {children}
        </main>

        {/* FOOTER */}
        <footer className="layout-footer">
          <Heart size={13} />
          <span>Made with love by HEYCHAM</span>
        </footer>

      </div>

      {/* MOBILE MORE MENU */}
{isAdmin && showMoreMenu && (
  <>
    <div
      className="layout-more-backdrop"
      onClick={() => setShowMoreMenu(false)}
    />

    <div className="layout-more-menu">
      <div className="layout-more-heading">
        <strong>More from HEYCHAM</strong>

        <button
          type="button"
          onClick={() => setShowMoreMenu(false)}
          aria-label="Close menu"
        >
          ×
        </button>
      </div>

      <div className="layout-more-grid">
        {renderNavigation(true, mobileMoreNavigation)}
      </div>
    </div>
  </>
)}

{/* MOBILE BOTTOM NAVIGATION */}
<nav className="layout-bottom-nav">
  {isAdmin ? (
    <>
      {renderNavigation(true, mobilePrimaryNavigation)}

      <button
        type="button"
        className={`layout-mobile-link layout-more-button ${
          showMoreMenu ? "layout-active" : ""
        }`}
        onClick={() => setShowMoreMenu((prev) => !prev)}
      >
        <span className="layout-nav-icon">
          <MoreHorizontal size={22} />
        </span>

        <span className="layout-nav-label">More</span>
      </button>
    </>
  ) : (
    renderNavigation(true, visibleNavigation)
  )}
</nav>

    </div>
  );
}

export default AppLayout;

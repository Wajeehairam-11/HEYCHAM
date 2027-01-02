import { Fragment, useCallback, useEffect, useRef, useState } from "react";

import {
  Search,
  Send,
  ArrowLeft,
  MessageCircle,
  Plus,
  Check,
  CheckCheck,
  LoaderCircle,
  X,
  Paperclip,
  FileText,
  Download,
  MoreVertical,
  Pin,
  Volume2,
  VolumeX,
  Trash2,
  Eraser,
  Palette,
  Pencil,
  Timer,
  CheckCircle2,
  Reply,
  Copy,
  Bookmark,
  Forward,
  Smile,
  Edit2,
  Phone,
  Video,
  Archive,
  Lock,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Chats.css";
import CallPanel from "../components/CallPanel";
import { useSocket } from "../context/SocketContext";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { playNotificationSound } from "../utils/notificationSounds";

const getUserName = (user) =>
  user?.name || user?.fullName || user?.username || "User";

const getInitials = (user) =>
  getUserName(user).slice(0, 2).toUpperCase();

const getTime = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getUserId = (user) => String(user?._id || user?.id || user || "");

export default function Chats() {
  const { user } = useAuth();
const navigate = useNavigate();
  const currentUserId = getUserId(user);

useEffect(() => {
  const updateChatViewport = () => {
    const height = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty(
      "--chat-viewport-height",
      `${height}px`
    );
  };

  updateChatViewport();

  window.addEventListener("resize", updateChatViewport);
  window.visualViewport?.addEventListener("resize", updateChatViewport);

  return () => {
    window.removeEventListener("resize", updateChatViewport);
    window.visualViewport?.removeEventListener("resize", updateChatViewport);
  };
}, []);

  const [conversations, setConversations] = useState([]);

  // GROUP CREATION STATES
const [showCreateGroup, setShowCreateGroup] = useState(false);
const [groupName, setGroupName] = useState("");
const [groupSearch, setGroupSearch] = useState("");
const [groupSearchResults, setGroupSearchResults] = useState([]);
const [selectedGroupMembers, setSelectedGroupMembers] = useState([]);
const [creatingGroup, setCreatingGroup] = useState(false);

  const [showSecretPinModal, setShowSecretPinModal] = useState(false);
const [secretPin, setSecretPin] = useState("");
const [confirmSecretPin, setConfirmSecretPin] = useState("");
const [secretPinExists, setSecretPinExists] = useState(false);
const [secretChatsUnlocked, setSecretChatsUnlocked] = useState(false);
const [secretChats, setSecretChats] = useState([]);
const [secretPinLoading, setSecretPinLoading] = useState(false);
const [secretPinError, setSecretPinError] = useState("");
const [showSecretPinManager, setShowSecretPinManager] = useState(false);
const [currentPin, setCurrentPin] = useState("");
const [newPin, setNewPin] = useState("");
const [confirmNewPin, setConfirmNewPin] = useState("");
const [secretPinMode, setSecretPinMode] = useState("change");
// SECRET CHATS PAGE
const [showSecretMenu, setShowSecretMenu] = useState(false);
const [selectedSecretChatIds, setSelectedSecretChatIds] = useState([]);
const [secretActionLoading, setSecretActionLoading] = useState(false);

  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
const [savedMessages, setSavedMessages] = useState([]);
const [showChatMemories, setShowChatMemories] = useState(false);
const [loadingSavedMessages, setLoadingSavedMessages] = useState(false);
const [editingMemoryNoteId, setEditingMemoryNoteId] = useState(null);
const [memoryNoteDraft, setMemoryNoteDraft] = useState("");
const [savingMemoryNote, setSavingMemoryNote] = useState(false);
const activeChatMemories = savedMessages.filter(
  (memory) =>
    String(
      memory.conversation?._id || memory.conversation
    ) === String(selectedChat?._id)
);
  const [callActivities, setCallActivities] = useState([]);
const [showCallHistory, setShowCallHistory] = useState(false);
const [loadingCallHistory, setLoadingCallHistory] = useState(false);
const [clearingCallHistory, setClearingCallHistory] = useState(false);

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);

  const [messageText, setMessageText] = useState("");
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
const [showChatSettings, setShowChatSettings] = useState(false);
const [settingsLoading, setSettingsLoading] = useState(false);
const [chatSettings, setChatSettings] = useState({
  isPinned: false,
  isMuted: false,
  nickname: "",
  wallpaper: "",
  disappearingMode: "off",
});
const [chatAppearance, setChatAppearance] = useState({
  wallpaper: "default",
  fontStyle: "modern",
  fontSize: "medium",
});

const colourWallpapers = [
  {
    name: "Default",
    value: "default",
    background: "#FAF6F1",
  },
  {
    name: "Champagne",
    value: "champagne",
    background: "linear-gradient(135deg, #E8D8C3, #FAF6F1)",
  },
  {
    name: "Mocha",
    value: "mocha",
    background: "linear-gradient(135deg, #49382F, #765747)",
  },
];

const imageWallpapers = [
  {
    name: "Cherry Bows",
    value: "cherry-bows",
    image: "/wallpapers/chat/cherry-bows.jpg",
  },
  {
    name: "Cute Couple",
    value: "cute-couple",
    image: "/wallpapers/chat/cute-couple.jpg",
  },
  {
    name: "Midnight Flowers",
    value: "midnight-flowers",
    image: "/wallpapers/chat/midnight-flowers.jpg",
  },
  {
    name: "Pink Hearts",
    value: "pink-hearts",
    image: "/wallpapers/chat/pink-hearts.jpg",
  },
];

const wallpaperOptions = [
  ...colourWallpapers,
  ...imageWallpapers,
];

  const fileInputRef = useRef(null);

  const [onlineUsers, setOnlineUsers] = useState({});
  const [typingUsers, setTypingUsers] = useState({});

  const socketRef = useRef(null);
 const socket = useSocket();
  const bottomRef = useRef(null);
  const [firstUnreadMessageId, setFirstUnreadMessageId] = useState(null);
  const selectedChatRef = useRef(null);
  const heychamDmOpenedRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

const [replyingTo, setReplyingTo] = useState(null);
const [editingMessageId, setEditingMessageId] = useState(null);

const [activeMessageMenu, setActiveMessageMenu] = useState(null);
const [isMessageSelectionMode, setIsMessageSelectionMode] = useState(false);
const [selectedMessageIds, setSelectedMessageIds] = useState([]);
const [isBulkDeleting, setIsBulkDeleting] = useState(false);
const [bulkDeleteError, setBulkDeleteError] = useState("");
const [forwardingMessage, setForwardingMessage] = useState(null);

const [showForwardPanel, setShowForwardPanel] = useState(false);
const [forwardSearch, setForwardSearch] = useState("");
const [forwardUsers, setForwardUsers] = useState([]);

const longPressTimer = useRef(null);
const longPressTriggered = useRef(false);

const longPressStartPosition = useRef({
  x: 0,
  y: 0,
});

const handleMessageTouchStart = (event, message) => {
  if (event.touches.length !== 1) return;

  clearTimeout(longPressTimer.current);
  longPressTriggered.current = false;

  const touch = event.touches[0];

  longPressStartPosition.current = {
    x: touch.clientX,
    y: touch.clientY,
  };

  longPressTimer.current = setTimeout(() => {
    longPressTriggered.current = true;
    longPressTimer.current = null;

    setActiveMessageMenu(message._id);

    if (navigator.vibrate) {
      navigator.vibrate(30);
    }
  }, 500);
};

const handleMessageTouchMove = (event) => {
  if (longPressTimer.current === null) return;

  const touch = event.touches[0];
  if (!touch) return;

  const dx = Math.abs(
    touch.clientX - longPressStartPosition.current.x
  );

  const dy = Math.abs(
    touch.clientY - longPressStartPosition.current.y
  );

  if (dx > 12 || dy > 12) {
    clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
  }
};

const handleMessageTouchEnd = () => {
  clearTimeout(longPressTimer.current);
  longPressTimer.current = null;
};

useEffect(() => {
  return () => clearTimeout(longPressTimer.current);
}, []);

  useEffect(() => {
    selectedChatRef.current = selectedChat;
  }, [selectedChat]);

  useEffect(() => {
  const checkSecretPin = async () => {
    try {
      const { data } = await api.get("/chats/secret-pin/status");
      setSecretPinExists(Boolean(data.pinExists));
    } catch (error) {
      console.error("Secret PIN status failed:", error);
    }
  };

  checkSecretPin();
}, []);

  // Load conversations
  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.get("/chats/conversations");
console.log(
  "UNREAD COUNT:",
  data.conversations.map((conversation) => ({
    id: conversation._id,
    unreadCount: conversation.unreadCount,
    lastMessage: conversation.lastMessage,
  }))
);
      const items = data.conversations || [];

const sortedItems = [...items].sort((a, b) => {
  const getPinned = (conversation) => {
    const settings = conversation.participantSettings?.find(
      (item) =>
        String(item.user?._id || item.user) === currentUserId
    );

    return Boolean(settings?.isPinned);
  };

  const aPinned = getPinned(a);
  const bPinned = getPinned(b);

  if (aPinned !== bPinned) {
    return Number(bPinned) - Number(aPinned);
  }

  return (
    new Date(b.lastMessageAt || b.updatedAt || 0).getTime() -
    new Date(a.lastMessageAt || a.updatedAt || 0).getTime()
  );
});

setConversations(sortedItems);

      console.log(
  "FRONTEND UNREAD STATE:",
  sortedItems.map((c) => ({
    id: c._id,
    unreadCount: c.unreadCount,
  }))
);

      setOnlineUsers((previous) => {
        const updated = { ...previous };

        items.forEach((conversation) => {
          const otherUser = conversation.otherUser;

          if (otherUser?._id) {
            updated[String(otherUser._id)] = Boolean(otherUser.isOnline);
          }
        });

        return updated;
      });
    } catch (error) {
      console.error("Conversation loading failed:", error);
    } finally {
      setLoadingChats(false);
    }
  }, [currentUserId]);

 // SEARCH USERS FOR GROUP CREATION
useEffect(() => {
  if (!showCreateGroup) return;

  const searchMembers = async () => {
    try {
      const query = groupSearch.trim();

      if (!query) {
        setGroupSearchResults([]);
        return;
      }

      const { data } = await api.get(
        `/chats/users?search=${encodeURIComponent(query)}`
      );

      setGroupSearchResults(
        (data.users || []).filter(
          (member) => getUserId(member) !== currentUserId
        )
      );
    } catch (error) {
      console.error("Group member search failed:", error);
      setGroupSearchResults([]);
    }
  };

  const timer = setTimeout(searchMembers, 300);

  return () => clearTimeout(timer);
}, [groupSearch, showCreateGroup, currentUserId]);

// TOGGLE GROUP MEMBER
const toggleGroupMember = (member) => {
  const memberId = getUserId(member);

  setSelectedGroupMembers((previous) => {
    const alreadySelected = previous.some(
      (item) => getUserId(item) === memberId
    );

    if (alreadySelected) {
      return previous.filter(
        (item) => getUserId(item) !== memberId
      );
    }

    return [...previous, member];
  });
};

// CREATE GROUP
const handleCreateGroup = async () => {
  const trimmedName = groupName.trim();

  if (!trimmedName) {
    alert("Please enter a group name.");
    return;
  }

  if (selectedGroupMembers.length < 2) {
    alert("Please select at least 2 members.");
    return;
  }

  try {
    setCreatingGroup(true);

    const memberIds = selectedGroupMembers.map((member) =>
      getUserId(member)
    );

    const { data } = await api.post("/chats/groups", {
      groupName: trimmedName,
      members: memberIds,
    });

    const newConversation =
      data.conversation || data.group || data;

    setShowCreateGroup(false);
    setGroupName("");
    setGroupSearch("");
    setGroupSearchResults([]);
    setSelectedGroupMembers([]);

    await loadConversations();

    const conversationId =
      newConversation?._id || newConversation?.id;

    if (conversationId) {
      openConversation(newConversation);
    }
  } catch (error) {
    console.error("Group creation failed:", error);
    alert(
      error.response?.data?.message ||
      "Unable to create group. Please try again."
    );
  } finally {
    setCreatingGroup(false);
  }
};

  // Load messages
  const loadMessages = useCallback(async (conversationId) => {
  setLoadingMessages(true);
  setFirstUnreadMessageId(null);

  try {
    const { data } = await api.get(
      `/chats/${conversationId}/messages`
    );

    const fetchedMessages = data.messages || [];

    // Find the first unread message received by the current user
    const firstUnread = fetchedMessages.find((message) => {
      const senderId = getUserId(message.sender);

      return senderId !== currentUserId && message.isRead === false;
    });

    setFirstUnreadMessageId(firstUnread?._id || null);
    setMessages(fetchedMessages);

    // Mark messages as read only after identifying unread messages
    await api.patch(`/chats/${conversationId}/read`);
  } catch (error) {
    console.error("Message loading failed:", error);
    setMessages([]);
    setFirstUnreadMessageId(null);
  } finally {
    setLoadingMessages(false);
  }
}, [currentUserId]);

  useEffect(() => {
  loadConversations();
}, [loadConversations]);
// Check whether Secret PIN already exists
useEffect(() => {
  const checkSecretPinStatus = async () => {
    if (!currentUserId) return;

    try {
      const { data } = await api.get("/chats/secret-pin/status");
      setSecretPinExists(Boolean(data.pinExists));
    } catch (error) {
      console.error("Secret PIN status check failed:", error);
    }
  };

  checkSecretPinStatus();
}, [currentUserId]);

   // Shared global Socket.IO connection
  useEffect(() => {
    if (!socket || !currentUserId) return;

    socketRef.current = socket;

    const handleConnect = () => {
      console.log("HEYCHAM real-time connection established.");
      loadConversations();
    };

    const handleConnectError = (error) => {
      console.error("Socket connection failed:", error.message);
    };

    const handleNewMessage = (message) => {
      const activeChat = selectedChatRef.current;

      const conversationId =
        message.conversation?._id || message.conversation;

      const isActive =
        activeChat &&
        String(conversationId) === String(activeChat._id);

        const isIncoming = String(getUserId(message.sender)) !== String(currentUserId);

if (isIncoming && !isActive) {
  playNotificationSound("message");
}

      if (isActive) {
        setMessages((previous) => {
          if (
            previous.some(
              (item) => String(item._id) === String(message._id)
            )
          ) {
            return previous;
          }

          return [...previous, message];
        });

        const senderId = getUserId(message.sender);

                if (senderId !== currentUserId) {
          api
            .patch(`/chats/${activeChat._id}/read`)
            .then(() => loadConversations())
            .catch(console.error);
        }
      }

      loadConversations();
    };
    const handleMissedCall = (payload = {}) => {
  const activity = payload.activity;
  if (!activity) return;

  const conversationId =
    payload.conversationId ||
    activity.conversation?._id ||
    activity.conversation;

  const activeChat = selectedChatRef.current;

  if (
    activeChat &&
    String(activeChat._id) === String(conversationId)
  ) {
    setMessages((previous) => {
      if (
        previous.some(
          (item) => String(item._id) === String(activity._id)
        )
      ) {
        return previous;
      }

      return [...previous, activity];
    });

    // Clear only the current user's missed-call count.
    api.patch(`/chats/${conversationId}/read`)
      .then(() => loadConversations())
      .catch(console.error);

    return;
  }

  loadConversations();
};
    const handleUserStatus = (payload = {}) => {
  const { userId, isVisible = true, isOnline } = payload;

  if (!userId) return;

  setOnlineUsers((previous) => {
    // User has disabled Activity Status
    if (!isVisible) {
      return {
        ...previous,
        [String(userId)]: false,
      };
    }

    return {
      ...previous,
      [String(userId)]: Boolean(isOnline),
    };
  });
};

    const handleTypingStatus = (payload) => {
      const { conversationId, userId, isTyping } = payload || {};

      if (!conversationId || !userId) return;

      const activeChat = selectedChatRef.current;

      if (
        !activeChat ||
        String(activeChat._id) !== String(conversationId) ||
        String(userId) === currentUserId
      ) {
        return;
      }

      setTypingUsers((previous) => ({
        ...previous,
        [String(conversationId)]: Boolean(isTyping),
      }));
    };

    const handleMessageDeleted = (payload = {}) => {
  const { messageId } = payload;

  if (!messageId) return;

  setMessages((previous) =>
    previous.filter(
      (message) => String(message._id) !== String(messageId)
    )
  );

  setSelectedMessageIds((previous) =>
    previous.filter((id) => String(id) !== String(messageId))
  );

  setActiveMessageMenu((previous) =>
    String(previous) === String(messageId) ? null : previous
  );
};

    const handleMessageDelivered = (payload) => {
      const { messageId, deliveredAt } = payload || {};

      if (!messageId) return;

      setMessages((previous) =>
        previous.map((message) =>
          String(message._id) === String(messageId)
            ? {
                ...message,
                deliveredAt: deliveredAt || new Date().toISOString(),
              }
            : message
        )
      );
    };

    const handleMessagesDelivered = (payload) => {
      const messageIds = [
        ...(payload?.messageIds || []),
        ...(payload?.messages || []).map((item) =>
          typeof item === "string" ? item : item._id
        ),
      ];

      if (payload?.messageId) {
        messageIds.push(payload.messageId);
      }

      if (!messageIds.length) return;

      setMessages((previous) =>
        previous.map((message) =>
          messageIds.some(
            (id) => String(id) === String(message._id)
          )
            ? {
                ...message,
                deliveredAt:
                  payload.deliveredAt || new Date().toISOString(),
              }
            : message
        )
      );
    };

    const handleMessagesRead = ({ conversationId }) => {
      if (
        String(selectedChatRef.current?._id) !==
        String(conversationId)
      ) {
        return;
      }

      setMessages((previous) =>
        previous.map((message) => {
          const senderId = getUserId(message.sender);

          if (senderId === currentUserId) {
            return {
              ...message,
              isRead: true,
              readAt: new Date().toISOString(),
            };
          }

          return message;
        })
      );
    };

    socket.on("connect", handleConnect);
    socket.on("connect_error", handleConnectError);
    socket.on("new_message", handleNewMessage);
    socket.on("call:missed", handleMissedCall);
    socket.on("user_status", handleUserStatus);
    socket.on("typing_status", handleTypingStatus);
    socket.on("message_delivered", handleMessageDelivered);
    socket.on("messages_delivered", handleMessagesDelivered);
    socket.on("messages_read", handleMessagesRead);
socket.on("message_deleted", handleMessageDeleted);

    if (socket.connected) {
      loadConversations();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
      socket.off("new_message", handleNewMessage);
      socket.off("call:missed", handleMissedCall);
      socket.off("user_status", handleUserStatus);
      socket.off("typing_status", handleTypingStatus);
      socket.off("message_delivered", handleMessageDelivered);
      socket.off("messages_delivered", handleMessagesDelivered);
      socket.off("messages_read", handleMessagesRead);
socket.off("message_deleted", handleMessageDeleted);

      socketRef.current = null;

      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [socket, currentUserId, loadConversations]);

 // Scroll to first unread message or latest message
useEffect(() => {
  if (loadingMessages || messages.length === 0) return;

  if (firstUnreadMessageId) {
    const unreadElement = document.getElementById(
      `message-${firstUnreadMessageId}`
    );

    if (unreadElement) {
      unreadElement.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    }
  } else {
    bottomRef.current?.scrollIntoView({
      behavior: "auto",
      block: "end",
    });
  }
}, [messages, firstUnreadMessageId, loadingMessages]);

  // Search actual registered users
  useEffect(() => {
    if (!showSearch) return;

    const query = search.trim();

    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const { data } = await api.get(
          `/chats/users?search=${encodeURIComponent(query)}`
        );

        setSearchResults(data.users || []);
      } catch (error) {
        console.error("User search failed:", error);
        setSearchResults([]);
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [search, showSearch]);

  const loadCallHistory = async (conversationId) => {
  if (!conversationId) return;

  setLoadingCallHistory(true);

  try {
    const { data } = await api.get(`/calls/history/${conversationId}`);
    setCallActivities(data.calls || data.history || []);
  } catch (error) {
    console.error("Call history loading failed:", error);
    setCallActivities([]);
  } finally {
    setLoadingCallHistory(false);
  }
};

const handleClearCallHistory = async () => {
  if (!selectedChat?._id || clearingCallHistory) return;

  const confirmed = window.confirm(
    "Clear your call history for this conversation? This will not affect the other person's call history or chat messages."
  );

  if (!confirmed) return;

  setClearingCallHistory(true);

  try {
    await api.delete(`/calls/history/${selectedChat._id}`);

    // Refresh only the current user's call history
    await loadCallHistory(selectedChat._id);
  } catch (error) {
    console.error("Clear call history failed:", error);

    alert(
      error.response?.data?.message ||
      "Unable to clear call history. Please try again."
    );
  } finally {
    setClearingCallHistory(false);
  }
};

  // Open existing conversation
  const openConversation = async (conversation) => {
    setSelectedChat(conversation);
    selectedChatRef.current = conversation;

    setMessages([]);
    setShowSearch(false);
    setSearch("");
    setSearchResults([]);

    setTypingUsers((previous) => ({
      ...previous,
      [String(conversation._id)]: false,
    }));

    await loadMessages(conversation._id);
    await loadCallHistory(conversation._id);
    await loadConversations();
  };

  // OPEN CHAT FROM PUSH NOTIFICATION
useEffect(() => {
  const conversationId = new URLSearchParams(
    window.location.search
  ).get("conversationId");

  if (!conversationId || loadingChats || selectedChat) return;

  const conversation = conversations.find(
    (item) => String(item._id) === String(conversationId)
  );

  if (!conversation) return;

  const openFromNotification = async () => {
    await openConversation(conversation);
    navigate("/chats", { replace: true });
  };

  openFromNotification();
}, [conversations, loadingChats, selectedChat]);

  // Start a new conversation
  const startConversation = async (targetUser) => {
    try {
      const { data } = await api.post(
        `/chats/conversations/${targetUser._id}`
      );

      const conversation = data.conversation;

      await loadConversations();

      setSelectedChat(conversation);
      selectedChatRef.current = conversation;

      setMessages([]);
      setShowSearch(false);
      setSearch("");
      setSearchResults([]);

      await loadMessages(conversation._id);
    } catch (error) {
      console.error("Could not start conversation:", error);

      alert(
        error.response?.data?.message ||
          "Unable to open conversation."
      );
    }
  };

  // OPEN OFFICIAL HEYCHAM DM FROM ABOUT SECTION
useEffect(() => {
  const requestedDM = new URLSearchParams(
    window.location.search
  ).get("dm");

  if (
    requestedDM !== "heycham" ||
    loadingChats ||
    heychamDmOpenedRef.current
  ) {
    return;
  }

  heychamDmOpenedRef.current = true;

  const openOfficialHeychamChat = async () => {
    try {
      const { data } = await api.get(
        `/chats/users?search=${encodeURIComponent("heycham")}`
      );

      const officialAccount = (data.users || []).find(
        (person) =>
          String(person.username || "")
            .replace(/^@/, "")
            .toLowerCase() === "heycham"
      );

      if (!officialAccount) {
        alert("Official HEYCHAM account could not be found.");
        navigate("/chats", { replace: true });
        return;
      }

      await startConversation(officialAccount);

      navigate("/chats", { replace: true });
    } catch (error) {
      console.error("HEYCHAM DM opening failed:", error);

      alert(
        error.response?.data?.message ||
        "Unable to open HEYCHAM chat. Please try again."
      );

      navigate("/chats", { replace: true });
    }
  };

  openOfficialHeychamChat();
}, [loadingChats, startConversation, navigate]);

  // Emit typing status
  const handleTyping = (value) => {
    setMessageText(value);

    const conversationId = selectedChatRef.current?._id;
    const socket = socketRef.current;

    if (!conversationId || !socket?.connected) return;

    if (!isTypingRef.current && value.trim()) {
      isTypingRef.current = true;

      socket.emit("typing", {
        conversationId,
        isTyping: true,
      });
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;

      socket.emit("typing", {
        conversationId,
        isTyping: false,
      });
    }, 1200);
  };


// Send message
const sendMessage = async (event) => {
  event.preventDefault();

  const text = messageText.trim();

  if (!text || !selectedChat || sending) return;

  const conversationId = selectedChat._id;

  setSending(true);
  setMessageText("");

  if (typingTimeoutRef.current) {
    clearTimeout(typingTimeoutRef.current);
  }

  if (isTypingRef.current) {
    isTypingRef.current = false;

    socketRef.current?.emit("typing", {
      conversationId,
      isTyping: false,
    });
  }

  try {
    // EDIT MESSAGE
    if (editingMessageId) {
      const { data } = await api.patch(
        `/chats/messages/${editingMessageId}/edit`,
        { text }
      );

      setMessages((previous) =>
        previous.map((message) =>
          message._id === editingMessageId
            ? { ...message, ...data.message }
            : message
        )
      );

      setEditingMessageId(null);
      return;
    }

    // SEND MESSAGE OR REPLY
    const { data } = await api.post(
      `/chats/${conversationId}/messages`,
      {
        text,
        replyTo: replyingTo?._id || null,
      }
    );

    const newMessage = data.message;

    setMessages((previous) => {
      if (
        previous.some(
          (item) => String(item._id) === String(newMessage._id)
        )
      ) {
        return previous;
      }

      return [...previous, newMessage];
    });

    setReplyingTo(null);

    await loadConversations();
  } catch (error) {
    setMessageText(text);

    console.error("Message sending failed:", error);

    alert(
      error.response?.data?.message ||
        "Message could not be sent."
    );
  } finally {
    setSending(false);
  }
};

// ADD BACK FROM STORY MENTION
const handleStoryAddBack = async (message) => {
  if (!message?._id || message.addBackLoading) return;

  try {
    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? { ...item, addBackLoading: true }
          : item
      )
    );

    const { data } = await api.post(
      `/chats/messages/${message._id}/story-add-back`
    );

    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? {
              ...item,
              storyMention: {
                ...item.storyMention,
                addBackStatus:
                  data.status === "following"
                    ? "completed"
                    : "pending",
              },
              addBackLoading: false,
            }
          : item
      )
    );

    if (data.status === "requested") {
      alert("Follow request sent!");
    }

    await loadMessages(selectedChat._id);
    await loadConversations();
  } catch (error) {
    console.error("Story Add Back failed:", error);

    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? { ...item, addBackLoading: false }
          : item
      )
    );

    alert(
      error.response?.data?.message ||
      "Unable to add back. Please try again."
    );
  }
};

// OPEN MESSAGE ACTION MENU
const openMessageMenu = (event, message) => {
  event?.preventDefault?.();
  event?.stopPropagation?.();

  setActiveMessageMenu(message._id);
};

// TOGGLE MESSAGE ACTION MENU
const toggleMessageMenu = (event, message) => {
  event.preventDefault();
  event.stopPropagation();

  setActiveMessageMenu((previous) =>
    previous === message._id ? null : message._id
  );
};

// CLOSE MESSAGE MENU
const closeMessageMenu = () => {
  setActiveMessageMenu(null);
};

// MESSAGE MULTI-SELECTION
const startMessageSelection = (message) => {
  setIsMessageSelectionMode(true);
  setSelectedMessageIds([message._id]);
  
  closeMessageMenu();
};

const toggleMessageSelection = (messageId) => {
  setSelectedMessageIds((previous) =>
    previous.includes(messageId)
      ? previous.filter((id) => id !== messageId)
      : [...previous, messageId]
  );
};

const cancelMessageSelection = () => {
  setIsMessageSelectionMode(false);
  setSelectedMessageIds([]);
};

// DELETE SELECTED MESSAGES FOR ME
const handleDeleteSelectedMessages = async () => {
  if (!selectedMessageIds.length || isBulkDeleting) return;

  setIsBulkDeleting(true);
  setBulkDeleteError("");

  try {
    const results = await Promise.allSettled(
      selectedMessageIds.map((id) =>
        api.delete(`/chats/messages/${id}/for-me`)
      )
    );

    const deletedIds = selectedMessageIds.filter(
      (_, index) => results[index].status === "fulfilled"
    );

    setMessages((previous) =>
      previous.filter((message) => !deletedIds.includes(message._id))
    );

    const failedCount = results.length - deletedIds.length;

    if (failedCount > 0) {
      setSelectedMessageIds((previous) =>
        previous.filter((id) => !deletedIds.includes(id))
      );

      setBulkDeleteError(
        `${failedCount} message(s) could not be deleted.`
      );
    } else {
      cancelMessageSelection();
    }
  } catch (error) {
    setBulkDeleteError("Unable to delete selected messages.");
  } finally {
    setIsBulkDeleting(false);
  }
};

// REPLY TO MESSAGE
const handleReply = (message) => {
  setReplyingTo(message);
  setEditingMessageId(null);
  setMessageText("");
  closeMessageMenu();
};


// COPY MESSAGE
const handleCopyMessage = async (message) => {
  const text = message.text || message.mediaUrl || "";

  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    closeMessageMenu();
  } catch (error) {
    console.error("Copy failed:", error);
    alert("Unable to copy message.");
  }
};


// SAVE / UNSAVE MESSAGE
const handleSaveMessage = async (message) => {
  try {
    const { data } = await api.patch(
      `/chats/messages/${message._id}/save`
    );

    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? {
              ...item,
              savedBy: data.isSaved
                ? [...(item.savedBy || []), currentUserId]
                : (item.savedBy || []).filter(
                    (id) => getUserId(id) !== currentUserId
                  ),
            }
          : item
      )
    );

    await loadSavedMessages();

    closeMessageMenu();
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to save message."
    );
  }
};

// LOAD CHAT MEMORIES
const loadSavedMessages = async () => {
  setLoadingSavedMessages(true);

  try {
    const { data } = await api.get("/chats/messages/saved");

    setSavedMessages(data.messages || []);
  } catch (error) {
    console.error("Load Chat Memories error:", error);

    alert(
      error.response?.data?.message ||
        "Unable to load Chat Memories."
    );
  } finally {
    setLoadingSavedMessages(false);
  }
};

const handleSaveMemoryNote = async (message) => {
  if (!message?._id || savingMemoryNote) return;

  try {
    setSavingMemoryNote(true);

    const { data } = await api.patch(
      `/chats/messages/${message._id}/note`,
      { note: memoryNoteDraft }
    );

    setSavedMessages((previous) =>
      previous.map((item) =>
        String(item._id) === String(message._id)
          ? { ...item, savedNote: data.note || "" }
          : item
      )
    );

    setEditingMemoryNoteId(null);
    setMemoryNoteDraft("");
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to save note."
    );
  } finally {
    setSavingMemoryNote(false);
  }
};

// LOAD MEMORIES WHEN A CHAT OPENS
useEffect(() => {
  if (selectedChat?._id) {
    loadSavedMessages();
  } else {
    setSavedMessages([]);
  }
}, [selectedChat?._id]);

// EDIT OWN MESSAGE
const handleEditMessage = (message) => {
  if (
    getUserId(message.sender) !== currentUserId ||
    message.messageType !== "text" ||
    message.isDeleted
  ) {
    return;
  }

  setMessageText(message.text || "");
  setEditingMessageId(message._id);
  setReplyingTo(null);

  closeMessageMenu();
};


// DELETE MESSAGE FOR ME
const handleDeleteForMe = async (message) => {
  if (!window.confirm("Delete this message for you?")) return;

  try {
    await api.delete(
      `/chats/messages/${message._id}/for-me`
    );

    setMessages((previous) =>
      previous.filter(
        (item) => item._id !== message._id
      )
    );

    closeMessageMenu();
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to delete message."
    );
  }
};


// DELETE MESSAGE FOR EVERYONE
const handleDeleteForEveryone = async (message) => {
  if (
    !window.confirm(
      "Delete this message for everyone?"
    )
  ) {
    return;
  }

  try {
    await api.delete(
      `/chats/messages/${message._id}/for-everyone`
    );

    setMessages((previous) =>
  previous.filter(
    (item) => String(item._id) !== String(message._id)
  )
);

setSelectedMessageIds((previous) =>
  previous.filter(
    (id) => String(id) !== String(message._id)
  )
);

    closeMessageMenu();
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to delete message."
    );
  }
};


// REACT TO MESSAGE
const handleReaction = async (message, emoji) => {
  try {
    const { data } = await api.post(
      `/chats/messages/${message._id}/reaction`,
      { emoji }
    );

    setMessages((previous) =>
      previous.map((item) =>
        item._id === message._id
          ? { ...item, reactions: data.reactions }
          : item
      )
    );

    closeMessageMenu();
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to add reaction."
    );
  }
};


// CUSTOM EMOJI
const chooseCustomReaction = (message) => {
  const emoji = window.prompt(
    "Enter any emoji you want to react with:"
  );

  if (emoji?.trim()) {
    handleReaction(message, emoji.trim());
  }
};


// OPEN FORWARD PANEL
const handleForward = (message) => {
  setForwardingMessage(message);
  setShowForwardPanel(true);
  setForwardSearch("");
  setForwardUsers([]);
  closeMessageMenu();
};


// FORWARD TO CONVERSATION
const sendForwardMessage = async (conversation) => {
  if (!forwardingMessage) return;

  try {
    await api.post(
      `/chats/messages/${forwardingMessage._id}/forward`,
      {
        conversationId: conversation._id,
      }
    );

    setShowForwardPanel(false);
    setForwardingMessage(null);

    await loadConversations();

    alert("Message forwarded successfully.");
  } catch (error) {
    alert(
      error.response?.data?.message ||
        "Unable to forward message."
    );
  }
};



  // Upload image, video or document
  const handleMediaUpload = async (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file || !selectedChat || uploading) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("This file type is not supported.");
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      alert("File size must be 100 MB or less.");
      return;
    }

    const formData = new FormData();
    formData.append("media", file);

    setUploading(true);

    try {
      const { data } = await api.post(
        `/chats/${selectedChat._id}/media`,
        formData
      );

      const uploadedMessage = data.message;

      setMessages((previous) =>
        previous.some(
          (item) => String(item._id) === String(uploadedMessage._id)
        )
          ? previous
          : [...previous, uploadedMessage]
      );

      await loadConversations();
    } catch (error) {
      console.error("Media upload failed:", error);

      alert(
        error.response?.data?.message ||
          "Media could not be uploaded."
      );
    } finally {
      setUploading(false);
    }
  };

  // Render image, video or document
  const renderMessageMedia = (message) => {
    if (!message.mediaUrl || message.isDeleted) return null;

    if (message.messageType === "image") {
      return (
        <button
          type="button"
          className="chat-media-preview-button"
          onClick={() => setPreviewUrl(message.mediaUrl)}
          aria-label="Open image preview"
        >
          <img
            className="chat-media-image"
            src={message.mediaUrl}
            alt={message.mediaName || "Shared image"}
            loading="lazy"
          />
        </button>
      );
    }

    if (message.messageType === "video") {
      return (
        <video
          className="chat-media-video"
          src={message.mediaUrl}
          controls
          preload="metadata"
        />
      );
    }

    return (
      <a
        className="chat-media-file"
        href={message.mediaUrl}
        target="_blank"
        rel="noreferrer"
        download={message.mediaName || undefined}
      >
        <FileText size={22} />

        <span>
          <strong>
            {message.mediaName || "Shared document"}
          </strong>

          <small>
            {message.mediaSize
              ? `${(message.mediaSize / (1024 * 1024)).toFixed(2)} MB`
              : "Open document"}
          </small>
        </span>

        <Download size={17} />
      </a>
    );
  };
// GAME INVITATION MESSAGE CARD
const renderGameInvitation = (message, isMine) => {
  const invitation = message.gameInvite;

  if (!invitation) return null;

  const status = invitation.status || "pending";
  const isPending = status === "pending";
  const isAccepted = status === "accepted";

  const sessionId =
    invitation.sessionId?._id || invitation.sessionId;

  return (
    <div className="game-invite-card">
      <div className="game-invite-icon">🎮</div>

      <div className="game-invite-content">
        <span className="game-invite-label">
          HEYCHAM GAME INVITATION
        </span>

        <h3>{invitation.gameName || "Tic Tac Toe"}</h3>

        <p>
          {isPending
            ? isMine
              ? "Waiting for your friend to join..."
              : "Your friend invited you to play!"
            : isAccepted
            ? "Game invitation accepted."
            : `Invitation ${status}.`}
        </p>

        {isPending && !isMine && (
          <button
            type="button"
            className="game-invite-action"
            onClick={() => handleJoinGame(message)}
          >
            Join Game
          </button>
        )}

        {isAccepted && (
          <button
            type="button"
            className="game-invite-action"
            onClick={() => handleOpenInvitedGame(message)}
          >
            Open Game
          </button>
        )}

        {isPending && isMine && (
          <span className="game-invite-waiting">
            Waiting for response
          </span>
        )}
      </div>
    </div>
  );
};

// OPEN CHAT USER'S PUBLIC PROFILE
const openChatUserProfile = () => {
  if (!activeOtherUser?.username) return;

  const profileUsername =
    activeOtherUser.usernameDisplay ||
    activeOtherUser.username;

  navigate(`/user/${encodeURIComponent(profileUsername)}`);
};

  // Find the other participant
  const getOtherUser = (conversation) => {
    if (conversation?.otherUser) {
      return conversation.otherUser;
    }

    return conversation?.participants?.find(
      (participant) =>
        getUserId(participant) !== currentUserId
    );
  };

  // Get current user's settings for this conversation
const getMyChatSettings = (conversation) => {
  const settings = conversation?.participantSettings?.find(
    (item) =>
      String(item.user?._id || item.user) === currentUserId
  );

  return {
    isPinned: Boolean(settings?.isPinned),
    isMuted: Boolean(settings?.isMuted),
    nickname: settings?.nickname || "",
    wallpaper: settings?.wallpaper || "",
    disappearingMode: settings?.disappearingMode || "off",
  };
};

// Load settings whenever selected conversation changes
useEffect(() => {
 if (!selectedChat) {
  setChatAppearance({
    wallpaper: "default",
    fontStyle: "modern",
    fontSize: "medium",
  });

  setChatSettings({
    isPinned: false,
    isMuted: false,
    nickname: "",
    wallpaper: "",
    disappearingMode: "off",
  });

  return;
}

setChatAppearance({
  wallpaper: selectedChat.chatAppearance?.wallpaper || "default",
  fontStyle: selectedChat.chatAppearance?.fontStyle || "modern",
  fontSize: selectedChat.chatAppearance?.fontSize || "medium",
});

setChatSettings(getMyChatSettings(selectedChat));

  
}, [selectedChat]);

// Update a setting through backend
const updateChatSetting = async (action, value) => {
  if (!selectedChat || settingsLoading) return;

  setSettingsLoading(true);

  try {
    const { data } = await api.patch(
      `/chats/${selectedChat._id}/settings`,
      { action, value }
    );

    const sharedActions = [
      "wallpaper",
      "fontStyle",
      "fontSize",
    ];

    if (sharedActions.includes(action)) {
  const updatedAppearance = {
    wallpaper:
      data.chatAppearance?.wallpaper ||
      (action === "wallpaper" ? value : chatAppearance.wallpaper),
    fontStyle:
      data.chatAppearance?.fontStyle ||
      (action === "fontStyle" ? value : chatAppearance.fontStyle),
    fontSize:
      data.chatAppearance?.fontSize ||
      (action === "fontSize" ? value : chatAppearance.fontSize),
  };

  setChatAppearance(updatedAppearance);

  setSelectedChat((previous) =>
    previous
      ? {
          ...previous,
          chatAppearance: updatedAppearance,
        }
      : previous
  );

  setConversations((previous) =>
    previous.map((conversation) =>
      String(conversation._id) === String(selectedChat._id)
        ? {
            ...conversation,
            chatAppearance: updatedAppearance,
          }
        : conversation
    )
  );
}
      

    // Update personal settings only for personal actions
    if (!sharedActions.includes(action)) {
      setChatSettings((previous) => ({
        ...previous,
        ...(action === "pin" && { isPinned: value }),
        ...(action === "mute" && { isMuted: value }),
        ...(action === "nickname" && { nickname: value }),
        ...(action === "disappearing" && {
          disappearingMode: value,
        }),
      }));

      setSelectedChat((previous) => {
        if (!previous) return previous;

        const settings = [
          ...(previous.participantSettings || []),
        ];

        const index = settings.findIndex(
          (item) =>
            String(item.user?._id || item.user) === currentUserId
        );

        if (index >= 0) {
          settings[index] = {
            ...settings[index],
            ...data.settings,
          };
        } else {
          settings.push({
            user: currentUserId,
            ...data.settings,
          });
        }

        return {
          ...previous,
          participantSettings: settings,
        };
      });
    }

    await loadConversations();

  } catch (error) {
    console.error("Chat setting update failed:", error);

    alert(
      error.response?.data?.message ||
        "Could not update chat setting."
    );
  } finally {
    setSettingsLoading(false);
  }
};

// Listen for shared chat appearance updates
useEffect(() => {
  if (!socket) return;

  const handleChatSettingsUpdated = (payload) => {
    if (
      !selectedChat ||
      String(payload.conversationId) !== String(selectedChat._id)
    ) {
      return;
    }

    if (payload.chatAppearance) {
      setChatAppearance(payload.chatAppearance);

      setSelectedChat((previous) =>
        previous
          ? {
              ...previous,
              chatAppearance: payload.chatAppearance,
            }
          : previous
      );
    }
  };

  socket.on("chat_settings_updated", handleChatSettingsUpdated);

  return () => {
    socket.off("chat_settings_updated", handleChatSettingsUpdated);
  };
}, [socket, selectedChat?._id]);

// Pin / Unpin
const togglePinChat = () => {
  updateChatSetting("pin", !chatSettings.isPinned);
};

// Mute / Unmute
const toggleMuteChat = () => {
  updateChatSetting("mute", !chatSettings.isMuted);
};

// Change nickname
const changeChatNickname = async () => {
  const nickname = window.prompt(
    "Enter a nickname for this conversation:",
    chatSettings.nickname
  );

  if (nickname === null) return;

  if (nickname.length > 40) {
    alert("Nickname must be 40 characters or less.");
    return;
  }

  await updateChatSetting("nickname", nickname.trim());
};

// Change wallpaper
const changeChatWallpaper = async (value) => {
  await updateChatSetting("wallpaper", value);
};

// Disappearing messages
const changeDisappearingMode = async (event) => {
  await updateChatSetting(
    "disappearing",
    event.target.value
  );
};

// Clear chat for current user
const clearCurrentChat = async () => {
  if (
    !window.confirm(
      "Clear all messages from this conversation on your account?"
    )
  ) {
    return;
  }

  try {
    await api.delete(`/chats/${selectedChat._id}/clear`);

    setMessages([]);

    setShowChatSettings(false);

    await loadConversations();

  } catch (error) {
    console.error("Clear chat failed:", error);

    alert(
      error.response?.data?.message ||
        "Unable to clear conversation."
    );
  }
};

// Delete / hide chat only for current user
const deleteCurrentChat = async () => {
  if (!selectedChat) return;

  try {
    await api.delete(`/chats/${selectedChat._id}`);

    setShowChatSettings(false);
    setSelectedChat(null);
    selectedChatRef.current = null;
    setMessages([]);

    await loadConversations();
  } catch (error) {
    console.error("Hide chat failed:", error);
    alert(error.response?.data?.message || "Unable to hide chat.");
  }
};



const hideChatWithSecretLock = async () => {
  if (!selectedChat) return;

  try {
    const { data } = await api.get("/chats/secret-pin/status");

    setSecretPinExists(data.pinExists);

    if (!data.pinExists) {
      setSecretPin("");
      setConfirmSecretPin("");
      setSecretPinError("");
      setShowSecretPinModal(true);
      return;
    }

    await completeHideChat();
  } catch (error) {
    alert(error.response?.data?.message || "Unable to hide chat.");
  }
};

const completeHideChat = async () => {
  if (!selectedChat) return;

  try {
    await api.delete(`/chats/${selectedChat._id}`);

    setShowSecretPinModal(false);
    setShowChatSettings(false);
    setSelectedChat(null);
    selectedChatRef.current = null;
    setMessages([]);

    await loadConversations();
  } catch (error) {
    alert(error.response?.data?.message || "Unable to hide chat.");
  }
};

const createSecretPinAndHide = async () => {
  if (secretPin.trim().length < 4) {
    setSecretPinError("PIN must contain at least 4 characters.");
    return;
  }

  if (secretPin !== confirmSecretPin) {
    setSecretPinError("PINs do not match.");
    return;
  }

  setSecretPinLoading(true);
  setSecretPinError("");

  try {
    // Create account-level Secret PIN
    await api.post("/chats/secret-pin", {
      pin: secretPin,
    });

    setSecretPinExists(true);

    // Hide the currently selected conversation
    await completeHideChat();

    // Load ALL hidden conversations using the new PIN
    const { data } = await api.post("/chats/secret-pin/unlock", {
      pin: secretPin,
    });

    setSecretChats(data.conversations || []);
    setSecretChatsUnlocked(true);

    // Reset PIN setup fields
    setSecretPin("");
    setConfirmSecretPin("");
    setShowSecretPinModal(false);
    setSearch("");
  } catch (error) {
    setSecretPinError(
      error.response?.data?.message || "Unable to create or unlock PIN."
    );
  } finally {
    setSecretPinLoading(false);
  }
};

const unlockSecretChats = async () => {
  if (!search.trim()) return;

  setSecretPinLoading(true);
  setSecretPinError("");

  try {
    const { data } = await api.post("/chats/secret-pin/unlock", {
      pin: search.trim(),
    });

    setSecretChats(data.conversations || []);
    setSecretChatsUnlocked(true);
    setSearch("");
  } catch (error) {
    setSecretPinError(
      error.response?.data?.message || "Incorrect secret PIN."
    );
  } finally {
    setSecretPinLoading(false);
  }
};

const restoreSecretChat = async (conversation) => {
  try {
    await api.patch(`/chats/${conversation._id}/restore`);

    setSecretChats((previous) =>
      previous.filter((item) => item._id !== conversation._id)
    );

    await loadConversations();
  } catch (error) {
    alert(error.response?.data?.message || "Unable to restore chat.");
  }
};
// SELECT / UNSELECT SECRET CHATS
const toggleSecretChatSelection = (chatId) => {
  setSelectedSecretChatIds((previous) =>
    previous.includes(chatId)
      ? previous.filter((id) => id !== chatId)
      : [...previous, chatId]
  );
};

// RESTORE ALL HIDDEN CHATS
const restoreAllSecretChats = async () => {
  if (!secretChats.length || secretActionLoading) return;

  if (!window.confirm("Restore all hidden chats?")) return;

  setSecretActionLoading(true);

  try {
    const results = await Promise.allSettled(
      secretChats.map((chat) =>
        api.patch(`/chats/${chat._id}/restore`)
      )
    );

    const restoredIds = secretChats
      .filter((_, index) => results[index].status === "fulfilled")
      .map((chat) => String(chat._id));

    setSecretChats((previous) =>
      previous.filter(
        (chat) => !restoredIds.includes(String(chat._id))
      )
    );

    setSelectedSecretChatIds([]);
    await loadConversations();

    if (results.some((result) => result.status === "rejected")) {
      
    } else {
      alert("All hidden chats restored successfully.");
    }
  } finally {
    setSecretActionLoading(false);
  }
};

// RESTORE SELECTED CHATS
const restoreSelectedSecretChats = async () => {
  if (!selectedSecretChatIds.length || secretActionLoading) return;

  setSecretActionLoading(true);

  try {
    const selectedChats = secretChats.filter((chat) =>
      selectedSecretChatIds.includes(String(chat._id))
    );

    const results = await Promise.allSettled(
      selectedChats.map((chat) =>
        api.patch(`/chats/${chat._id}/restore`)
      )
    );

    const restoredIds = selectedChats
      .filter((_, index) => results[index].status === "fulfilled")
      .map((chat) => String(chat._id));

    setSecretChats((previous) =>
      previous.filter(
        (chat) => !restoredIds.includes(String(chat._id))
      )
    );

    setSelectedSecretChatIds([]);
    await loadConversations();

    if (results.some((result) => result.status === "rejected")) {
      alert("Some selected chats could not be restored.");
    } else {
      alert("Selected chats restored successfully.");
    }
  } finally {
    setSecretActionLoading(false);
  }
};

  const activeOtherUser = selectedChat
    ? getOtherUser(selectedChat)
    : null;

    const isActiveGroup = Boolean(selectedChat?.isGroup);

  const isOtherUserOnline = activeOtherUser
    ? Boolean(onlineUsers[String(activeOtherUser._id)])
    : false;

  const isOtherUserTyping = selectedChat
    ? Boolean(typingUsers[String(selectedChat._id)])
    : false;

  const getMessageText = (message) => {
    if (message.isDeleted) return message.text || "";

    return message.text || "";
  };
const recoverOldHiddenChats = async () => {
  try {
    setSecretPinLoading(true);
    setSecretPinError("");

    const { data } = await api.get("/chats/hidden");

    setSecretChats(data.conversations || []);
    setSecretChatsUnlocked(true);
  } catch (error) {
    setSecretPinError(
      error.response?.data?.message || "Unable to recover hidden chats."
    );
  } finally {
    setSecretPinLoading(false);
  }
};

  const manageSecretPin = async () => {
  if (!currentPin.trim()) {
    setSecretPinError("Enter your current PIN.");
    return;
  }

  if (secretPinMode === "change") {
    if (newPin.trim().length < 4 || newPin.trim().length > 30) {
      setSecretPinError("New PIN must contain 4–30 characters.");
      return;
    }

    if (newPin !== confirmNewPin) {
      setSecretPinError("New PINs do not match.");
      return;
    }
  }

  setSecretPinLoading(true);
  setSecretPinError("");

  try {
    if (secretPinMode === "change") {
      await api.patch("/chats/secret-pin", {
        currentPin,
        newPin,
      });
    } else {
      await api.delete("/chats/secret-pin", {
        data: { currentPin },
      });
    }

    setSecretPinExists(secretPinMode === "change");
    setShowSecretPinManager(false);
    setCurrentPin("");
    setNewPin("");
    setConfirmNewPin("");

    alert(
      secretPinMode === "change"
        ? "Secret PIN changed successfully."
        : "PIN removed. Your hidden chats are still hidden."
    );
  } catch (error) {
    setSecretPinError(
      error.response?.data?.message || "Unable to update PIN."
    );
  } finally {
    setSecretPinLoading(false);
  }
};

// ACCEPT GAME INVITATION
const handleJoinGame = async (message) => {
  const sessionId =
    message.gameInvite?.sessionId?._id ||
    message.gameInvite?.sessionId;

  if (!sessionId) {
    alert("Game session could not be found.");
    return;
  }

  try {
    const { data } = await api.patch(
      `/games/${sessionId}/accept`
    );

    const session = data.session;

    if (!session?._id) {
      throw new Error("Game session was not returned.");
    }

    setMessages((previous) =>
      previous.map((item) =>
        String(item._id) === String(message._id)
          ? {
              ...item,
              gameInvite: {
                ...item.gameInvite,
                status: "accepted",
              },
            }
          : item
      )
    );

    navigate(`/games?sessionId=${session._id}`);
  } catch (error) {
    alert(
      error.response?.data?.message ||
        error.message ||
        "Unable to join game."
    );
  }
};

// OPEN ACCEPTED GAME
const handleOpenInvitedGame = (message) => {
  const sessionId =
    message.gameInvite?.sessionId?._id ||
    message.gameInvite?.sessionId;

  if (!sessionId) {
    alert("Game session could not be found.");
    return;
  }

  navigate(`/games?sessionId=${sessionId}`);
};

// Message receipt
const renderReceipt = (message) => {
  if (message.isRead) {
    return (
      <CheckCheck
        size={15}
        className="message-seen-icon"
        title="Seen"
      />
    );
  }

  if (message.deliveredAt) {
    return (
      <CheckCheck
        size={15}
        className="message-delivered-icon"
        title="Delivered"
      />
    );
  }

  return (
    <Check
      size={15}
      className="message-sent-icon"
      title="Sent"
    />
  );
};

return (
  <>
    <div
      className={`chats-page ${
        selectedChat ? "chat-open" : "chat-list-open"
      }`}
    >
      {/* SIDEBAR */}

      <aside
        className={`chats-sidebar ${
          selectedChat ? "mobile-hidden" : ""
        }`}
      >
        <div className="chats-sidebar-header">
          <div>
            <span className="chats-eyebrow">
              YOUR CONNECTIONS
            </span>

            <h1>Messages</h1>
          </div>

          <button
            className="new-chat-button"
            onClick={() => {
              setShowSearch(true);
              setSelectedChat(null);
              selectedChatRef.current = null;
            }}
            title="New conversation"
          >
            <Plus size={21} />
          </button>

          <button
  type="button"
  className="new-chat-button"
  title="Create Group"
  onClick={() => {
    setShowCreateGroup(true);
    setSelectedChat(null);
    selectedChatRef.current = null;
    setGroupName("");
    setGroupSearch("");
    setSelectedGroupMembers([]);
  }}
>
  <span style={{ fontSize: "12px", fontWeight: 700 }}>
    Group
  </span>
</button>
        </div>

        {/* SEARCH */}
        {!secretChatsUnlocked && (
  <div className="chats-search-box">
          <Search size={18} />

          <input
  type="text"
  placeholder="Search conversations or enter secret PIN..."
  value={search}
  onChange={(e) => {
    setSearch(e.target.value);
    setSecretPinError("");
  }}
  onKeyDown={(event) => {
    if (event.key === "Enter" && secretPinExists) {
      unlockSecretChats();
    }
  }}
/>

          {search && (
            <button onClick={() => setSearch("")}>
              <X size={16} />
            </button>
          )}
        </div>
 
)}
        {!secretChatsUnlocked && (
  <div className="chats-section-label">
    {showSearch ? "FIND PEOPLE" : "ALL MESSAGES"}
  </div>
)}

        

        <div className={`conversation-list ${secretChatsUnlocked ? "secret-mode" : ""}`}>
          {!secretChatsUnlocked && (
  <button
    type="button"
    className="chat-memories-button"
    onClick={() => {
      setShowChatMemories(true);
      loadSavedMessages();
    }}
  >
    <Bookmark size={18} />
    <span>Chat Memories</span>
    <span>{savedMessages.length}</span>
  </button>
)}
          {secretChatsUnlocked ? (
  <div className="secret-chats-list">
    <div className="secret-chats-heading">
      <strong>Secret Chats</strong>
<button
  type="button"
  className="secret-lock-button"
  onClick={() => {
    setSecretChatsUnlocked(false);
    setSecretChats([]);
    setSelectedSecretChatIds([]);
    setShowSecretMenu(false);
  }}
  title="Lock Secret Chats"
>
  <Lock size={18} />
</button>
      <button
        type="button"
        className="secret-menu-button"
        onClick={() => setShowSecretMenu((previous) => !previous)}
        title="Secret chat options"
      >
        <MoreVertical size={22} />
      </button>
    </div>

    {showSecretMenu && (
      <div className="secret-chat-menu">
        <button
          type="button"
          disabled={secretActionLoading}
          onClick={() => {
            setShowSecretMenu(false);
            restoreAllSecretChats();
          }}
        >
          Restore All Chats
        </button>

        <button
          type="button"
          disabled={
            secretActionLoading || selectedSecretChatIds.length === 0
          }
          onClick={() => {
            setShowSecretMenu(false);
            restoreSelectedSecretChats();
          }}
        >
          Restore Selected
        </button>

        <button
          type="button"
          onClick={() => {
            setShowSecretMenu(false);
            setSecretPinMode("change");
            setCurrentPin("");
            setNewPin("");
            setConfirmNewPin("");
            setSecretPinError("");
            setShowSecretPinManager(true);
          }}
        >
          Change PIN
        </button>

        <button
          type="button"
          onClick={() => {
            setShowSecretMenu(false);
            setSecretPinMode("remove");
            setCurrentPin("");
            setSecretPinError("");
            setShowSecretPinManager(true);
          }}
        >
          Remove Secret PIN
        </button>
      </div>
    )}

    {secretChats.length === 0 ? (
      <p>No hidden conversations.</p>
    ) : (
      secretChats.map((conversation) => {
        const otherUser = getOtherUser(conversation);

        if (!otherUser) return null;

        return (
          <div
  className="hidden-chat-item"
  key={conversation._id}
  onClick={() => openConversation(conversation)}
  role="button"
  tabIndex={0}
  onKeyDown={(event) => {
    if (event.key === "Enter") openConversation(conversation);
  }}
>
            <input
              type="checkbox"
              checked={selectedSecretChatIds.includes(
                String(conversation._id)
              )}
             onClick={(event) => event.stopPropagation()}
onChange={() =>
  toggleSecretChatSelection(String(conversation._id))
}
            />

            <div className="chat-avatar">
              {otherUser.avatar ? (
                <img src={otherUser.avatar} alt="" />
              ) : (
                getInitials(otherUser)
              )}
            </div>

            <div className="conversation-details">
              <strong>{getUserName(otherUser)}</strong>
              <small>Private conversation</small>
            </div>
          </div>
        );
      })
    )}
  </div>
) : (
  showSearch ? (
            search.trim().length < 2 ? (
              <div className="chat-empty-small">
                <Search size={25} />
                <p>Search by username or name.</p>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="chat-empty-small">
                <MessageCircle size={25} />
                <p>No matching users found.</p>
              </div>
            ) : (
              searchResults.map((result) => (
                <button
                  className="conversation-item"
                  key={result._id}
                  onClick={() => startConversation(result)}
                >
                  <div className="chat-avatar">
                    {result.avatar ? (
                      <img
                        src={result.avatar}
                        alt={getUserName(result)}
                      />
                    ) : (
                      getInitials(result)
                    )}

                    {onlineUsers[String(result._id)] && (
                      <span className="online-indicator" />
                    )}
                  </div>

                  <div className="conversation-details">
                    <strong>{getUserName(result)}</strong>
                    <span>@{result.username}</span>
                  </div>

                  <MessageCircle
                    size={18}
                    className="conversation-action-icon"
                  />
                </button>
              ))
            )
          ) : loadingChats ? (
            <div className="chat-loading">
              <LoaderCircle className="spin" size={24} />
              <span>Loading conversations...</span>
            </div>
          ) : conversations.length === 0 ? (
            <div className="chat-empty-small">
              <MessageCircle size={30} />

              <h3>No conversations yet</h3>

              <p>
                Start a conversation with someone on HEYCHAM.
              </p>

              <button
                className="start-chat-link"
                onClick={() => setShowSearch(true)}
              >
                Find people
              </button>
            </div>
          ) : (
            conversations.map((conversation) => {
              const isGroup = Boolean(conversation.isGroup);
const otherUser = getOtherUser(conversation);

if (!isGroup && !otherUser) return null;

const displayName = isGroup
  ? conversation.groupName || "Unnamed Group"
  : getUserName(otherUser);

const isOnline = !isGroup &&
  Boolean(onlineUsers[String(otherUser?._id)]);

              return (
                <button
                  key={conversation._id}
                  className={`conversation-item ${
                    selectedChat?._id === conversation._id
                      ? "active"
                      : ""
                  }`}
                  onClick={() => openConversation(conversation)}
                >
                  <div className="chat-avatar">
                    {isGroup ? (
  conversation.groupAvatar ? (
    <img src={conversation.groupAvatar} alt={displayName} />
  ) : (
    displayName.slice(0, 2).toUpperCase()
  )
) : otherUser.avatar ? (
  <img src={otherUser.avatar} alt={displayName} />
) : (
  getInitials(otherUser)
)}

                    {isOnline && (
                      <span className="online-indicator" />
                    )}
                  </div>

                  <div className="conversation-details">
                    <div className="conversation-name-row">
                      <strong>
  {displayName}
  {conversation.participantSettings?.some(
    (item) =>
      String(item.user?._id || item.user) === currentUserId &&
      item.isPinned
  ) && (
    <Pin
      size={13}
      className="conversation-pin-icon"
      fill="currentColor"
    />
  )}
</strong>

                      <span>
                        {getTime(conversation.lastMessageAt)}
                      </span>
                    </div>

                   <p
  className={
    conversation.lastMessage?.messageType === "missed_call"
      ? "missed-call-preview"
      : ""
  }
>
  {conversation.lastMessage?.messageType === "missed_call"
    ? `Missed ${conversation.lastMessage?.callActivity?.callType || "voice"} call`
    : conversation.lastMessage?.text ||
      (conversation.lastMessage?.messageType === "image"
        ? "Photo"
        : conversation.lastMessage?.messageType === "video"
        ? "Video"
        : conversation.lastMessage?.messageType === "file"
        ? "Document"
        : "Start a conversation")}
</p>
                  </div>
                   {Number(conversation.unreadCount) > 0 && (
                      <span className="conversation-unread-badge">
    
                       {conversation.unreadCount > 99
                         ? "99+"
                         : conversation.unreadCount}
                      </span>
                  )}

                  {Number(conversation.missedCallCount) > 0 && (
  <span className="missed-call-count-badge">
    {conversation.missedCallCount > 99
      ? "99+"
      : conversation.missedCallCount}
  </span>
)}
                </button>
              );
                       })
          )
        )}
        </div>
      </aside>

      {/* CHAT AREA */}
      <main
        className={`chat-main ${
          !selectedChat ? "mobile-hidden" : ""
        }`}
      >
        {selectedChat && (activeOtherUser || isActiveGroup) ? (
          <>
            {/* CHAT HEADER */}
            <header className="chat-header">

  <button
    className="chat-back-button"
    onClick={() => {
      setSelectedChat(null);
      selectedChatRef.current = null;
      setShowChatSettings(false);
    }}
  >
    <ArrowLeft size={21} />
  </button>

 {isActiveGroup ? (
  <div className="chat-avatar chat-header-profile-button">
    {selectedChat.groupAvatar ? (
      <img
        src={selectedChat.groupAvatar}
        alt={selectedChat.groupName}
      />
    ) : (
      (selectedChat.groupName || "Group")
        .slice(0, 2)
        .toUpperCase()
    )}
  </div>
) : (
  <button
    type="button"
    className="chat-avatar chat-header-profile-button"
    onClick={openChatUserProfile}
    title={`View ${getUserName(activeOtherUser)}'s profile`}
  >
    {activeOtherUser.avatar ? (
      <img
        src={activeOtherUser.avatar}
        alt={getUserName(activeOtherUser)}
      />
    ) : (
      getInitials(activeOtherUser)
    )}

    {isOtherUserOnline && (
      <span className="online-indicator" />
    )}
  </button>
)}

{/* CLICKABLE PROFILE NAME */}
<button
  type="button"
  className="chat-header-details chat-header-profile-button"
  onClick={openChatUserProfile}
  title="View profile"
>
  <h2>
    {chatSettings.nickname ||
      getUserName(activeOtherUser)}
  </h2>

  <span
    className={
      isOtherUserOnline
        ? "status-online"
        : "status-offline"
    }
  >
    {isOtherUserTyping
      ? "Typing..."
      : isOtherUserOnline
      ? "Online"
      : "Offline"}
  </span>
</button>

  <div className="chat-header-actions">

  

  {chatSettings.isMuted && (
    <VolumeX size={17} className="chat-header-pin" />
  )}
  <button
  type="button"
  className="chat-settings-button"
  onClick={togglePinChat}
  disabled={settingsLoading}
  title={chatSettings.isPinned ? "Unpin Chat" : "Pin Chat"}
>
  <Pin
    size={19}
    fill={chatSettings.isPinned ? "currentColor" : "none"}
  />
</button>
{!isActiveGroup && (
  <CallPanel
    socket={socket}
    conversationId={selectedChat?._id}
    currentUserId={currentUserId}
    otherUser={activeOtherUser}
    buttonsOnly={true}
  />
)}
  <button
    type="button"
    className="chat-settings-button"
    onClick={() =>
      setShowChatSettings((previous) => !previous)
    }
    title="Chat settings"
  >
    <MoreVertical size={22} />
  </button>

</div>

  {showChatSettings && createPortal(
  <>
      <div
        className="chat-settings-backdrop"
        onClick={() => setShowChatSettings(false)}
      />

      <div
  className="chat-settings-panel"
  onClick={(event) => event.stopPropagation()}
>

        <div className="chat-settings-heading">
          <div>
            <span>CONVERSATION</span>
            <h3>Chat Settings</h3>
          </div>

          <button
  type="button"
  onClick={(event) => {
    event.stopPropagation();
    setShowChatSettings(false);
  }}
  aria-label="Close chat settings"
>
  <X size={19} />
</button>
        </div>

        <button
          className="chat-setting-item"
          onClick={togglePinChat}
          disabled={settingsLoading}
        >
          <Pin size={19} />

          <span>
            <strong>
              {chatSettings.isPinned
                ? "Unpin Chat"
                : "Pin Chat"}
            </strong>

            <small>
              {chatSettings.isPinned
                ? "Remove from pinned chats"
                : "Keep this chat at the top"}
            </small>
          </span>
        </button>

        <button
          className="chat-setting-item"
          onClick={toggleMuteChat}
          disabled={settingsLoading}
        >
          {chatSettings.isMuted ? (
            <Volume2 size={19} />
          ) : (
            <VolumeX size={19} />
          )}

          <span>
            <strong>
              {chatSettings.isMuted
                ? "Unmute Chat"
                : "Mute Chat"}
            </strong>

            <small>
              {chatSettings.isMuted
                ? "Turn notifications back on"
                : "Mute this conversation"}
            </small>
          </span>
        </button>

        <button
          className="chat-setting-item"
          onClick={changeChatNickname}
          disabled={settingsLoading}
        >
          <Pencil size={19} />

          <span>
            <strong>Chat Nickname</strong>
            <small>
              {chatSettings.nickname ||
                "Set a custom name"}
            </small>
          </span>
        </button>

        <button
  className="chat-setting-item"
  onClick={() => {
    setShowCallHistory(true);
    loadCallHistory(selectedChat?._id);
    setShowChatSettings(false);
  }}
>
  <Phone size={17} />
  <span>Call History</span>
</button>

        <div className="chat-setting-section wallpaper-setting-section">
  <div className="chat-setting-label">
    <Palette size={18} />
    <strong>Chat Wallpaper</strong>
  </div>

  <div className="chat-wallpaper-options">
    {wallpaperOptions.map((wallpaper) => (
      <button
        key={wallpaper.value}
        type="button"
        title={wallpaper.name}
        aria-label={`Apply ${wallpaper.name} wallpaper`}
        disabled={settingsLoading}
        className={`chat-wallpaper-option ${
          chatAppearance.wallpaper === wallpaper.value
            ? "selected"
            : ""
        }`}
        style={
          wallpaper.image
            ? { backgroundImage: `url("${wallpaper.image}")` }
            : { background: wallpaper.background }
        }
        onClick={() => changeChatWallpaper(wallpaper.value)}
      >
        {chatAppearance.wallpaper === wallpaper.value && (
          <span className="wallpaper-selected-check">
            <Check size={15} />
          </span>
        )}
        <span className="wallpaper-option-name">
          {wallpaper.name}
        </span>
      </button>
    ))}
  </div>

  <small className="chat-wallpaper-name">
    Selected:{" "}
    {wallpaperOptions.find(
      (item) => item.value === chatAppearance.wallpaper
    )?.name || "Default"}
  </small>
</div>

<div className="chat-setting-section">
  <div className="chat-setting-label">
    <Pencil size={18} />
    <strong>Chat Font Style</strong>
  </div>

  <select
    value={chatAppearance.fontStyle}
    onChange={(e) =>
      updateChatSetting("fontStyle", e.target.value)
    }
    disabled={settingsLoading}
  >
    <option value="modern">Modern</option>
    <option value="rounded">Rounded</option>
    <option value="elegant">Elegant</option>
    <option value="handwritten">Handwritten</option>
    <option value="classic">Classic</option>
  </select>
</div>

<div className="chat-setting-section">
  <div className="chat-setting-label">
    <strong>Message Font Size</strong>
  </div>

  <select
    value={chatAppearance.fontSize}
    onChange={(e) =>
      updateChatSetting("fontSize", e.target.value)
    }
    disabled={settingsLoading}
  >
    <option value="small">Small</option>
    <option value="medium">Medium</option>
    <option value="large">Large</option>
    <option value="extra-large">Extra Large</option>
  </select>
</div>

 
        <div className="chat-setting-section">
          <div className="chat-setting-label">
            <Timer size={18} />
            <strong>Disappearing Messages</strong>
          </div>

          <select
            value={chatSettings.disappearingMode}
            onChange={changeDisappearingMode}
            disabled={settingsLoading}
          >
            <option value="off">Off</option>
            <option value="24_hours">24 Hours</option>
          </select>

          <small>
            Choose how long messages should remain.
          </small>
        </div>

        <div className="chat-settings-divider" />

        <button
          className="chat-setting-item danger-setting"
          onClick={clearCurrentChat}
          disabled={settingsLoading}
        >
          <Eraser size={19} />

          <span>
            <strong>Clear Chat</strong>
            <small>Hide existing messages for you</small>
          </span>
        </button>

        <button
  className="chat-setting-item danger-setting"
  onClick={hideChatWithSecretLock}
  disabled={settingsLoading}
>
  <Archive size={19} />

  <span>
    <strong>Hide Chat</strong>
    <small>Move conversation to Hidden Chats</small>
  </span>
</button>

                {settingsLoading && (
          <div className="chat-settings-loading">
            <LoaderCircle size={16} className="spin" />
            Updating...
          </div>
        )}

        </div>
        </>,
  document.body
)}

</header>

{/* CHAT MEMORIES STRIP */}
{(() => {
  const mediaMemories = activeChatMemories.filter(
    (memory) =>
      memory.mediaUrl &&
      ["image", "video"].includes(memory.messageType)
  );

  if (loadingSavedMessages) {
    return (
      <div className="chat-memories-inline-loading">
        Loading memories...
      </div>
    );
  }

  if (mediaMemories.length === 0) return null;

  return (
    <section className="chat-memories-inline">
      <div className="chat-memories-inline-heading">
        <Bookmark size={17} />
        <strong>Memories</strong>
        <span>{mediaMemories.length}</span>
      </div>

      <div className="chat-memories-inline-list">
        {mediaMemories.map((memory) => (
          <article
            className="chat-memory-inline-card"
            key={memory._id}
          >
            <div className="chat-memory-meta">
              <strong>{getUserName(memory.sender)}</strong>
              <span>{getTime(memory.createdAt)}</span>
            </div>

            {renderMessageMedia(memory)}
{editingMemoryNoteId === memory._id ? (
  <div className="chat-memory-note-editor">
    <textarea
      value={memoryNoteDraft}
      onChange={(event) =>
        setMemoryNoteDraft(event.target.value)
      }
      placeholder="Write a personal note..."
      maxLength={1000}
    />

    <div className="chat-memory-note-actions">
      <button
        type="button"
        onClick={() => handleSaveMemoryNote(memory)}
        disabled={savingMemoryNote}
      >
        {savingMemoryNote ? "Saving..." : "Save Note"}
      </button>

      <button
        type="button"
        onClick={() => {
          setEditingMemoryNoteId(null);
          setMemoryNoteDraft("");
        }}
      >
        Cancel
      </button>
    </div>
  </div>
) : (
  <div className="chat-memory-note">
    {memory.savedNote && (
      <p>{memory.savedNote}</p>
    )}

    <button
      type="button"
      onClick={() => {
        setEditingMemoryNoteId(memory._id);
        setMemoryNoteDraft(memory.savedNote || "");
      }}
    >
      {memory.savedNote ? "Edit Note" : "Add a note"}
    </button>
  </div>
)}
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.patch(
                    `/chats/messages/${memory._id}/save`
                  );

                  setSavedMessages((previous) =>
                    previous.filter(
                      (item) => item._id !== memory._id
                    )
                  );
                } catch (error) {
                  alert(
                    error.response?.data?.message ||
                    "Unable to remove saved memory."
                  );
                }
              }}
            >
              <Bookmark size={14} />
              Remove
            </button>
          </article>
        ))}
      </div>
    </section>
  );
})()}

            {/* MESSAGES */}
           <div
  className={`chat-messages wallpaper-${chatAppearance.wallpaper}`}
  style={{
  background: wallpaperOptions.find(
    (item) => item.value === chatAppearance.wallpaper
  )?.background || "#FAF6F1",

  backgroundImage: wallpaperOptions.find(
    (item) => item.value === chatAppearance.wallpaper
  )?.image
    ? `url("${wallpaperOptions.find(
        (item) => item.value === chatAppearance.wallpaper
      ).image}")`
    : "none",

  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundRepeat: "no-repeat",

  "--chat-font-size": {
    small: "12px",
    medium: "14px",
    large: "16px",
    "extra-large": "18px",
  }[chatAppearance.fontSize],

  "--chat-font-family": {
    modern: "Arial, sans-serif",
    rounded: "Trebuchet MS, sans-serif",
    elegant: "Georgia, serif",
    handwritten: "cursive",
    classic: "Times New Roman, serif",
  }[chatAppearance.fontStyle],
}}
>
              {loadingMessages ? (
  <div className="chat-loading">
    <LoaderCircle className="spin" size={25} />
    <span>Loading messages...</span>
  </div>
) : messages.length === 0 ? (
  <div className="chat-welcome">
  <div className="welcome-avatar">
    {isActiveGroup ? (
      selectedChat.groupAvatar ? (
        <img
          src={selectedChat.groupAvatar}
          alt={selectedChat.groupName}
        />
      ) : (
        (selectedChat.groupName || "Group")
          .slice(0, 2)
          .toUpperCase()
      )
    ) : activeOtherUser.avatar ? (
      <img
        src={activeOtherUser.avatar}
        alt={getUserName(activeOtherUser)}
      />
    ) : (
      getInitials(activeOtherUser)
    )}
  </div>

  <h3>
    {isActiveGroup
      ? `Welcome to ${selectedChat.groupName || "the group"}`
      : `Say hello to ${getUserName(activeOtherUser)}`}
  </h3>

  <p>
    {isActiveGroup
      ? "Your group conversation starts here."
      : "Your conversation starts here."}
  </p>
</div>
) : (
  <>
    {messages.map((message) => {
  const isMine = getUserId(message.sender) === currentUserId;
if (message.messageType === "missed_call") {
  const callType = message.callActivity?.callType || "voice";

  const callerName = isMine
    ? "You"
    : getUserName(message.sender);

  const callText = isMine
    ? `You called ${getUserName(activeOtherUser)}`
    : `${callerName} tried calling you`;

  return (
    <Fragment key={message._id}>
      <div className="missed-call-activity">
        <div className="missed-call-activity-icon">
          {callType === "video" ? (
            <Video size={19} />
          ) : (
            <Phone size={19} />
          )}
        </div>

        <div className="missed-call-activity-content">
          <strong>{callText}</strong>
          <span>
            Missed {callType} call · {getTime(message.createdAt)}
          </span>
        </div>
      </div>
    </Fragment>
  );
}

  const showUnreadDivider =
    firstUnreadMessageId === message._id;

  return (
    <Fragment key={message._id}>
      {showUnreadDivider && (
        <div className="unread-messages-divider">
          <span>Unread Messages</span>
        </div>
      )}

      <div
        id={`message-${message._id}`}
        className={`message-row ${isMine ? "mine" : "theirs"}`}
      >
        {isMessageSelectionMode && (
          <label className="message-select-checkbox">
            <input
              type="checkbox"
              checked={selectedMessageIds.includes(message._id)}
              onChange={() => toggleMessageSelection(message._id)}
            />
            <span />
          </label>
        )}

        <div
  className="message-bubble"
  onContextMenu={(event) => openMessageMenu(event, message)}
  onTouchStart={(event) =>
    handleMessageTouchStart(event, message)
  }
  onTouchMove={handleMessageTouchMove}
  onTouchEnd={handleMessageTouchEnd}
  onTouchCancel={handleMessageTouchEnd}
>
          {message.replyTo && (
            <div className="message-reply-preview">
              <strong>{getUserName(message.replyTo.sender)}</strong>
              <p>{message.replyTo.text || "Media message"}</p>
            </div>
          )}

          {message.forwardedFrom && (
            <div className="message-forwarded-label">
              Forwarded
            </div>
          )}
                     {message.messageType === "game_invite" ? (
            renderGameInvitation(message, isMine)
          ) : message.messageType === "story_mention" ? (
            <div className="story-mention-message">
              <div className="story-mention-preview">
                {message.storyMention?.storyMediaUrl && (
                  <img
                    src={message.storyMention.storyMediaUrl}
                    alt="Mentioned story"
                  />
                )}

                <div>
                  <strong>Story Mention</strong>
                  <p>{message.text}</p>
                </div>
              </div>

              {!isMine && (
                message.storyMention?.addBackStatus === "completed" ? (
                  <button disabled className="story-addback-completed">
                    Added Back ✓
                  </button>
                ) : (
                  <button
                    className="story-addback-button"
                    disabled={message.addBackLoading}
                    onClick={() => handleStoryAddBack(message)}
                  >
                    {message.addBackLoading ? "Please wait..." : "Add Back"}
                  </button>
                )
              )}
            </div>
          ) : (
            <>
              {renderMessageMedia(message)}

              {getMessageText(message) && (
                <p>{getMessageText(message)}</p>
              )}
            </>
          )}

          {message.reactions?.length > 0 && (
            <div className="message-reactions">
              {message.reactions.map((reaction, index) => (
                <span key={index}>{reaction.emoji}</span>
              ))}
            </div>
          )}

          {message.savedBy?.some(
            (id) => getUserId(id) === currentUserId
          ) && (
            <Bookmark size={13} className="saved-message-icon" />
          )}

          <div className="message-meta">
            <span>{getTime(message.createdAt)}</span>
            {isMine && renderReceipt(message)}

<button
  type="button"
  className="message-options-button"
  onClick={(event) => toggleMessageMenu(event, message)}
  title="Message options"
>
  <MoreVertical size={16} />
</button>
</div>

{activeMessageMenu === message._id &&
  createPortal(
    <div
      className="message-action-menu-backdrop"
      onClick={closeMessageMenu}
    >
      <div
        className="message-action-menu"
        onClick={(event) => event.stopPropagation()}
      >
        <button onClick={() => handleReply(message)}>
          <Reply size={15} /> Reply
        </button>

        <button onClick={() => handleCopyMessage(message)}>
          <Copy size={15} /> Copy
        </button>

        <button onClick={() => handleSaveMessage(message)}>
          <Bookmark size={15} />
          {message.savedBy?.some(
            (id) => getUserId(id) === currentUserId
          )
            ? "Unsave"
            : "Save"}
        </button>

        {isMine && message.messageType === "text" && (
          <button onClick={() => handleEditMessage(message)}>
            <Edit2 size={15} /> Edit
          </button>
        )}

        <button onClick={() => handleForward(message)}>
          <Forward size={15} /> Forward
        </button>

        <button onClick={() => handleReaction(message, "❤️")}>
          ❤️ React
        </button>

        <button onClick={() => handleDeleteForMe(message)}>
          <Trash2 size={15} /> Delete for me
        </button>

        <button onClick={() => startMessageSelection(message)}>
          <CheckCircle2 size={15} /> Delete selected
        </button>

        {isMine && (
          <button onClick={() => handleDeleteForEveryone(message)}>
            <Trash2 size={15} /> Delete for everyone
          </button>
        )}
           </div>
    </div>,
    document.body
  )}

        </div>
      </div>
    </Fragment>
  );
})}

<div ref={bottomRef} />

{isMessageSelectionMode && (
  <div className="bulk-delete-toolbar">
    <div className="bulk-delete-info">
      {bulkDeleteError && (
        <span className="bulk-delete-error">
          {bulkDeleteError}
        </span>
      )}

      <strong>{selectedMessageIds.length}</strong>
      <span>message(s) selected</span>
    </div>

    <button
      type="button"
      className="bulk-delete-cancel"
      onClick={cancelMessageSelection}
      disabled={isBulkDeleting}
    >
      Cancel
    </button>

    <button
      type="button"
      className="bulk-delete-confirm"
      onClick={handleDeleteSelectedMessages}
      disabled={!selectedMessageIds.length || isBulkDeleting}
    >
      <Trash2 size={16} />
      {isBulkDeleting ? "Deleting..." : "Delete"}
    </button>
  </div>
)}
  </>
)}
</div>

{/* MESSAGE INPUT */}
{(replyingTo || editingMessageId) && (
  <div className="message-composer-preview">
    <div>
      <strong>
        {editingMessageId
          ? "Editing message"
          : `Replying to ${getUserName(replyingTo.sender)}`}
      </strong>

      <p>
        {editingMessageId
          ? messageText
          : replyingTo.text || "Media message"}
      </p>
    </div>

    <button
      type="button"
      onClick={() => {
        setReplyingTo(null);
        setEditingMessageId(null);
        setMessageText("");
      }}
    >
      <X size={17} />
    </button>
  </div>
)}

<form
  className="chat-input-area"
  onSubmit={sendMessage}
>
  <input
    ref={fileInputRef}
    className="chat-file-input"
    type="file"
    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,application/pdf,.doc,.docx"
    onChange={handleMediaUpload}
  />

  <button
    type="button"
    className="chat-attach-button"
    onClick={() => fileInputRef.current?.click()}
    disabled={uploading || sending}
    title="Attach image, video or document"
  >
    {uploading ? (
      <LoaderCircle className="spin" size={19} />
    ) : (
      <Paperclip size={19} />
    )}
  </button>

  <input
    type="text"
    placeholder="Write a message..."
    value={messageText}
    onChange={(event) => handleTyping(event.target.value)}
    maxLength={5000}
  />

  <button
    type="submit"
    disabled={!messageText.trim() || sending || uploading}
    title="Send message"
  >
    {sending ? (
      <LoaderCircle className="spin" size={20} />
    ) : (
      <Send size={19} />
    )}
  </button>
</form>

          </>
        ) : (
          <div className="chat-placeholder">
            <div className="chat-placeholder-icon">
              <MessageCircle size={38} />
            </div>

            <h2>Your space to connect.</h2>

            <p>
              Choose a conversation or find someone new to start
              chatting.
            </p>

            <button onClick={() => setShowSearch(true)}>
              <Plus size={18} />
              Start a conversation
            </button>
          </div>
        )}
      </main>

      {/* CALL HISTORY MODAL */}
      {/* CHAT MEMORIES MODAL */}
{showChatMemories && (
  <div className="call-history-overlay">
    <div className="call-history-modal chat-memories-modal">

      <div className="call-history-header">
        <div>
          <span>HEYCHAM</span>
          <h2>Chat Memories</h2>
        </div>

        <button
          type="button"
          onClick={() => setShowChatMemories(false)}
        >
          <X size={20} />
        </button>
      </div>

      {loadingSavedMessages ? (
        <p>Loading your memories...</p>
      ) : savedMessages.length === 0 ? (
        <div className="chat-memories-empty">
          <Bookmark size={32} />
          <h3>No saved memories yet</h3>
          <p>Save messages, photos, videos and files to find them here.</p>
        </div>
      ) : (
        <div className="chat-memories-list">
          {savedMessages.map((message) => (
            <div
              className="chat-memory-item"
              key={message._id}
            >
              <div className="chat-memory-meta">
                <strong>
                  {getUserName(message.sender)}
                </strong>

                <span>{getTime(message.createdAt)}</span>
              </div>

              {message.text && (
                <p>{message.text}</p>
              )}

              {renderMessageMedia(message)}
{editingMemoryNoteId === message._id ? (
  <div className="chat-memory-note-editor">
    <textarea
      value={memoryNoteDraft}
      onChange={(event) =>
        setMemoryNoteDraft(event.target.value)
      }
      placeholder="Write a personal note..."
      maxLength={1000}
    />

    <div className="chat-memory-note-actions">
      <button
        type="button"
        onClick={() => handleSaveMemoryNote(message)}
        disabled={savingMemoryNote}
      >
        {savingMemoryNote ? "Saving..." : "Save Note"}
      </button>

      <button
        type="button"
        onClick={() => {
          setEditingMemoryNoteId(null);
          setMemoryNoteDraft("");
        }}
      >
        Cancel
      </button>
    </div>
  </div>
) : (
  <div className="chat-memory-note">
    {message.savedNote && <p>{message.savedNote}</p>}

    <button
      type="button"
      onClick={() => {
        setEditingMemoryNoteId(message._id);
        setMemoryNoteDraft(message.savedNote || "");
      }}
    >
      {message.savedNote ? "Edit Note" : "Add a note"}
    </button>
  </div>
)}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.patch(
                      `/chats/messages/${message._id}/save`
                    );

                    setSavedMessages((previous) =>
                      previous.filter(
                        (item) => item._id !== message._id
                      )
                    );
                  } catch (error) {
                    alert(
                      error.response?.data?.message ||
                      "Unable to remove saved memory."
                    );
                  }
                }}
              >
                <Bookmark size={15} />
                Remove from Memories
              </button>
            </div>
          ))}
        </div>
      )}

    </div>
  </div>
)}
{showCallHistory && (
  <div className="call-history-overlay">
    <div className="call-history-modal">
      <div className="call-history-header">
  <div>
    <span>HEYCHAM</span>
    <h2>Call History</h2>
  </div>

  <div className="call-history-header-actions">
    <button
      type="button"
      onClick={handleClearCallHistory}
      disabled={
        clearingCallHistory ||
        loadingCallHistory ||
        callActivities.length === 0
      }
      title="Clear your call history"
      className="clear-call-history-btn"
    >
      <Trash2 size={16} />
      {clearingCallHistory ? "Clearing..." : "Clear History"}
    </button>

    <button
      type="button"
      onClick={() => setShowCallHistory(false)}
    >
      <X size={20} />
    </button>
  </div>
</div>

      {loadingCallHistory ? (
        <p>Loading call history...</p>
      ) : callActivities.length === 0 ? (
        <p>No calls yet in this conversation.</p>
      ) : (
        <div className="call-history-list">
          {callActivities.map((call) => {
            const isOutgoing =
              String(call.caller?._id) === currentUserId;

            return (
              <div className="call-history-item" key={call._id}>
                {call.type === "video" ? (
                  <Video size={20} />
                ) : (
                  <Phone size={20} />
                )}

                <div>
                  <strong>
                    {isOutgoing ? "Outgoing" : "Incoming"}{" "}
                    {call.type} call
                  </strong>

                  <p>
                    {call.status} · {call.duration || 0}s
                  </p>

                  <small>
                    {new Date(call.createdAt).toLocaleString()}
                  </small>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </div>
)}

          {/* IMAGE PREVIEW */}
      {previewUrl && (
        <div
          className="chat-image-modal"
          onClick={() => setPreviewUrl("")}
        >
          <button
            type="button"
            className="chat-image-modal-close"
            onClick={() => setPreviewUrl("")}
            aria-label="Close image preview"
          >
            <X size={24} />
          </button>

          <img
            src={previewUrl}
            alt="Shared image preview"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}

      {/* SECRET PIN SETUP MODAL */}
      {showSecretPinModal && (
        <div
          className="secret-pin-overlay"
          onClick={() => setShowSecretPinModal(false)}
        >
          <div
            className="secret-pin-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="secret-pin-close"
              onClick={() => setShowSecretPinModal(false)}
            >
              <X size={20} />
            </button>

            <div className="secret-pin-icon">🔒</div>

            <h2>Set Your Secret PIN</h2>
            <p>
              Create a secret PIN or password to access your hidden chats.
            </p>

            <input
              type="password"
              value={secretPin}
              onChange={(e) => setSecretPin(e.target.value)}
              placeholder="Enter PIN or password"
              autoComplete="new-password"
            />

            <input
              type="password"
              value={confirmSecretPin}
              onChange={(e) => setConfirmSecretPin(e.target.value)}
              placeholder="Confirm PIN or password"
              autoComplete="new-password"
            />

            {secretPinError && (
              <p className="secret-pin-error">{secretPinError}</p>
            )}

            <button
              type="button"
              className="secret-pin-submit"
              onClick={createSecretPinAndHide}
              disabled={secretPinLoading}
            >
              {secretPinLoading ? "Please wait..." : "Set PIN & Hide Chat"}
            </button>
          </div>
        </div>
      )}

      {/* SECRET PIN MANAGEMENT MODAL */}
{showSecretPinManager && (
  <div
    className="secret-pin-overlay"
    onClick={() => setShowSecretPinManager(false)}
  >
    <div
      className="secret-pin-modal"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="secret-pin-close"
        onClick={() => setShowSecretPinManager(false)}
      >
        <X size={20} />
      </button>

      <div className="secret-pin-icon">🔐</div>

      <h2>
        {secretPinMode === "change"
          ? "Change Secret PIN"
          : "Remove Secret PIN"}
      </h2>

      <p>
        {secretPinMode === "change"
          ? "Verify your current PIN and create a new one."
          : "Enter your current PIN to remove PIN protection. Your hidden chats will remain hidden."}
      </p>

     <input
  type="password"
  name="secret-pin-entry"
  value={currentPin}
  onChange={(e) => setCurrentPin(e.target.value)}
  placeholder="Enter current PIN"
  autoComplete="new-password"
  autoCapitalize="off"
  spellCheck={false}
/>

      {secretPinMode === "change" && (
        <>
          <input
            type="password"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="Enter new PIN"
            autoComplete="new-password"
          />

          <input
            type="password"
            value={confirmNewPin}
            onChange={(e) => setConfirmNewPin(e.target.value)}
            placeholder="Confirm new PIN"
            autoComplete="new-password"
          />
        </>
      )}

      {secretPinError && (
        <p className="secret-pin-error">{secretPinError}</p>
      )}

      <div className="secret-pin-actions">
        <button
          type="button"
          className="secret-pin-submit"
          onClick={manageSecretPin}
          disabled={secretPinLoading}
        >
          {secretPinLoading
            ? "Please wait..."
            : secretPinMode === "change"
              ? "Update PIN"
              : "Remove PIN"}
        </button>

        <button
          type="button"
          className="secret-pin-submit secret-pin-secondary"
          onClick={() => {
            setSecretPinMode(
              secretPinMode === "change" ? "remove" : "change"
            );
            setCurrentPin("");
            setNewPin("");
            setConfirmNewPin("");
            setSecretPinError("");
          }}
        >
          {secretPinMode === "change"
            ? "Remove PIN instead"
            : "Change PIN instead"}
        </button>
      </div>
    </div>
  </div>
)}

{/* CREATE GROUP MODAL */}
{showCreateGroup && (
  <div
    className="group-modal-overlay"
    onClick={() => setShowCreateGroup(false)}
  >
    <div
      className="group-create-modal"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="group-modal-header">
        <div>
          <h2>Create New Group</h2>
          <p>Add friends and start a group conversation.</p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateGroup(false)}
        >
          <X size={20} />
        </button>
      </div>

      <input
        type="text"
        placeholder="Enter group name"
        value={groupName}
        maxLength={50}
        onChange={(event) => setGroupName(event.target.value)}
      />

      <input
        type="text"
        placeholder="Search friends..."
        value={groupSearch}
        onChange={(event) => setGroupSearch(event.target.value)}
      />

      <div className="group-selected-count">
        Selected members: {selectedGroupMembers.length}
      </div>

      <div className="group-member-results">
        {groupSearchResults.map((member) => {
          const memberId = getUserId(member);
          const selected = selectedGroupMembers.some(
            (item) => getUserId(item) === memberId
          );

          return (
            <button
              type="button"
              key={memberId}
              className={`group-member-option ${
                selected ? "selected" : ""
              }`}
              onClick={() => toggleGroupMember(member)}
            >
              <span className="group-member-avatar">
                {getInitials(member)}
              </span>

              <span>{getUserName(member)}</span>

              {selected && <Check size={18} />}
            </button>
          );
        })}

        {groupSearch.trim() && groupSearchResults.length === 0 && (
          <p className="group-empty-results">
            No users found.
          </p>
        )}
      </div>

      <button
        type="button"
        className="group-create-submit"
        onClick={handleCreateGroup}
        disabled={creatingGroup}
      >
        {creatingGroup ? "Creating..." : "Create Group"}
      </button>
    </div>
  </div>
)}
      </div>
  </>
  );
}

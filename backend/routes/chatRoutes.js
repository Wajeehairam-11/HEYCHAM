const express = require("express");
const router = express.Router();
const multer = require("multer");

const protect = require("../middleware/authMiddleware");

const {
  searchUsers,
    createGroup,
  addGroupMembers,
  removeGroupMember,
  updateGroupInfo,
  leaveGroup,
  makeGroupAdmin,
  removeGroupAdmin,
  getOrCreateConversation,
  getConversations,
  getMessages,
  sendMessage,
    addBackStoryMention,
  markAsRead,
  uploadMedia,
  updateChatSettings,
  deleteChat,
  clearChat,
  restoreChat,
  reactToMessage,
  toggleSaveMessage,
  updateSavedMessageNote,
  getSavedMessages,
  editMessage,
  deleteMessageForMe,
  deleteMessageForEveryone,
  forwardMessage,
getHiddenChats,
setSecretChatPin,
getSecretChatPinStatus,
unlockSecretChats,
changeSecretChatPin,
removeSecretChatPin,
deleteMessageRequest,
clearMessageRequests,

  // MESSAGE REQUESTS
  getMessageRequests,
  acceptMessageRequest,
  rejectMessageRequest,
} = require("../controllers/chatController");

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 100 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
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

    if (allowedTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    cb(new Error("Unsupported file type."));
  },
});

router.use(protect);

// SECRET PIN
router.get("/secret-pin/status", getSecretChatPinStatus);
router.post("/secret-pin", setSecretChatPin);
router.patch("/secret-pin", changeSecretChatPin);
router.delete("/secret-pin", removeSecretChatPin);
router.post("/secret-pin/unlock", unlockSecretChats);


// MESSAGE REQUESTS
router.get("/message-requests", getMessageRequests);

router.delete("/message-requests/clear", clearMessageRequests);
router.delete("/message-requests/:conversationId", deleteMessageRequest);

router.patch(
  "/message-requests/:conversationId/accept",
  acceptMessageRequest
);

router.patch(
  "/message-requests/:conversationId/reject",
  rejectMessageRequest
);

// MESSAGE ACTIONS
router.post("/messages/:messageId/reaction", reactToMessage);

router.patch("/messages/:messageId/save", toggleSaveMessage);
router.patch(
  "/messages/:messageId/note",
  updateSavedMessageNote
);
router.get("/messages/saved", getSavedMessages);

router.patch("/messages/:messageId/edit", editMessage);

router.delete("/messages/:messageId/for-me", deleteMessageForMe);

router.delete(
  "/messages/:messageId/for-everyone",
  deleteMessageForEveryone
);

router.post("/messages/:messageId/forward", forwardMessage);

router.post(
  "/messages/:messageId/story-add-back",
  addBackStoryMention
);

// USERS & CONVERSATIONS
router.get("/users", searchUsers);

// USERS & CONVERSATIONS
router.get("/users", searchUsers);

// GROUP CHAT ROUTES

router.post("/groups", createGroup);

router.patch(
  "/groups/:conversationId/members",
  addGroupMembers
);

router.delete(
  "/groups/:conversationId/members/:userId",
  removeGroupMember
);

router.patch(
  "/groups/:conversationId/info",
  updateGroupInfo
);

router.patch(
  "/groups/:conversationId/leave",
  leaveGroup
);

router.patch(
  "/groups/:conversationId/admins/:userId",
  makeGroupAdmin
);

router.delete(
  "/groups/:conversationId/admins/:userId",
  removeGroupAdmin
);

router.get("/conversations", getConversations);

router.post("/conversations/:userId", getOrCreateConversation);

// CHAT MESSAGES
router.get("/:conversationId/messages", getMessages);

router.post("/:conversationId/messages", sendMessage);

router.patch("/:conversationId/read", markAsRead);

// CHAT SETTINGS
router.patch("/:conversationId/settings", updateChatSettings);

router.delete("/secret-pin", removeSecretChatPin);

router.delete("/:conversationId", deleteChat);

router.delete("/:conversationId/clear", clearChat);

router.patch("/:conversationId/restore", restoreChat);

router.get("/hidden", getHiddenChats);



// MEDIA
router.post(
  "/:conversationId/media",
  upload.single("media"),
  uploadMedia
);

module.exports = router;
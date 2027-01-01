const mongoose = require("mongoose");

const participantSettingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isPinned: {
      type: Boolean,
      default: false,
    },

    isMuted: {
      type: Boolean,
      default: false,
    },

    // Hide chat only for this participant
    isHidden: {
      type: Boolean,
      default: false,
    },

    // Lock chat only for this participant
    isLocked: {
      type: Boolean,
      default: false,
    },

    clearedAt: {
      type: Date,
      default: null,
    },

    nickname: {
      type: String,
      default: "",
      maxlength: 40,
    },

    wallpaper: {
      type: String,
      default: "",
    },

    disappearingMode: {
      type: String,
      enum: ["off", "view_once", "24_hours", "after_seen"],
      default: "off",
    },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    participantKey: {
      type: String,
      required: true,
      unique: true,
    },

    participantSettings: {
      type: [participantSettingsSchema],
      default: [],
    },

    // SHARED CHAT APPEARANCE — visible to all conversation members
chatAppearance: {
  wallpaper: {
    type: String,
    default: "default",
    maxlength: 40,
  },

  fontStyle: {
    type: String,
    enum: ["modern", "rounded", "elegant", "handwritten", "classic"],
    default: "modern",
  },

  fontSize: {
    type: String,
    enum: ["small", "medium", "large", "extra-large"],
    default: "medium",
  },
},

    // MESSAGE REQUEST SYSTEM
    messageRequestStatus: {
      type: String,
      enum: ["none", "pending", "accepted", "rejected"],
      default: "none",
    },

    messageRequestSender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    messageRequestReceiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

        // Hide message request only for the current user
    messageRequestHiddenFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // GROUP CHAT
    isGroup: {
      type: Boolean,
      default: false,
    },

    groupName: {
      type: String,
      default: "",
      maxlength: 80,
    },

    groupAvatar: {
      type: String,
      default: "",
    },

    groupAdmins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    groupCreatedBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  default: null,
},

groupDescription: {
  type: String,
  default: "",
  maxlength: 500,
},

groupMembers: [
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["admin", "member"],
      default: "member",
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },

    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
],

groupSettings: {
  onlyAdminsCanSend: {
    type: Boolean,
    default: false,
  },

  onlyAdminsCanEditInfo: {
    type: Boolean,
    default: false,
  },
},

    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    lastMessageAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
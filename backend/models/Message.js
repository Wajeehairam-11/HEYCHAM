const mongoose = require("mongoose");

const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    emoji: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const savedNoteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },

    sender: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  default: null,
},

senderDeleted: {
  type: Boolean,
  default: false,
},

senderNameSnapshot: {
  type: String,
  default: "",
},

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // GROUP MESSAGE DELIVERY TRACKING
deliveredTo: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
],

readBy: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
],

    messageType: {
  type: String,
  enum: [
    "text",
    "image",
    "video",
    "audio",
    "file",
    "game_invite",
    "missed_call",
    "story_mention",
  ],
  default: "text",
},

callActivity: {
  callId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Call",
    default: null,
  },
  callType: {
    type: String,
    enum: ["voice", "video"],
    default: "voice",
  },
  status: {
    type: String,
    enum: ["missed"],
    default: "missed",
  },
},

missedCallSeenBy: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
],

    text: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },
    gameInvite: {
  gameId: {
    type: String,
    default: "",
  },
  gameName: {
    type: String,
    default: "",
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "GameSession",
    default: null,
  },
  status: {
    type: String,
    enum: ["pending", "accepted", "declined", "expired"],
    default: "pending",
  },
},

storyMention: {
  storyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Story",
  },
  storyOwnerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  storyOwnerUsername: {
    type: String,
    default: "",
  },
  storyMediaUrl: {
    type: String,
    default: "",
  },
  storyType: {
    type: String,
    enum: ["photo", "video", "text"],
  },
  addBackStatus: {
    type: String,
    enum: ["pending", "completed"],
    default: "pending",
  },
},

    mediaUrl: { type: String, default: "" },
    mediaPublicId: { type: String, default: "" },
    mediaName: { type: String, default: "", maxlength: 255 },
    mediaSize: { type: Number, default: 0 },
    mediaMimeType: { type: String, default: "" },

    // Message editing
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },

    // Reply
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // Forward
    forwardedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // Reactions
    reactions: {
      type: [reactionSchema],
      default: [],
    },

    // Save message per user
    savedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    savedNotes: {
  type: [savedNoteSchema],
  default: [],
},

    // Delete message only for selected users
    deletedFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    isDeleted: { type: Boolean, default: false },
    deletedForEveryone: { type: Boolean, default: false },

    // Disappearing messages
    expiresAt: { type: Date, default: null },
    viewedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // Delivery and seen status
    isRead: { type: Boolean, default: false },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ receiver: 1, isRead: 1 });


module.exports = mongoose.model("Message", messageSchema);
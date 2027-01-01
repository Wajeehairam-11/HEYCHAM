const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    type: {
      type: String,
      required: true,
      enum: [
        "follow_request",
        "new_follower",
        "follow_accepted",
        "follow_rejected",
        "unfollow",
        "block",

        "message",
        "message_request",

        "voice_call",
        "video_call",
        "missed_call",

        "game_invite",
        "streak",

        "like",
        "comment",
        "mention",
        "story",

        "system",
      ],
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    message: {
      type: String,
      required: true,
      maxlength: 500,
    },

    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    navigation: {
      page: {
        type: String,
        default: "",
      },
      conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
      },
      username: {
        type: String,
        default: "",
      },
      tab: {
        type: String,
        default: "",
      },
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({
  recipient: 1,
  isRead: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "Notification",
  notificationSchema,
  "notifications"
);
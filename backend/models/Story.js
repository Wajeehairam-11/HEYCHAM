const mongoose = require("mongoose");

const storySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: ["photo", "video", "text"],
      required: true,
    },

    media: [
      {
        url: { type: String, default: "" },
        publicId: { type: String, default: "" },
        resourceType: {
          type: String,
          enum: ["image", "video", "raw"],
          default: "image",
        },
      },
    ],

    caption: {
      type: String,
      default: "",
      maxlength: 500,
    },

    audience: {
  type: String,
  enum: ["everyone", "followers", "close_friends", "selected"],
  default: "everyone",
},

allowedUsers: [{
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
}],

    backgroundColor: {
      type: String,
      default: "#563047",
    },

    filters: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },

    music: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    stickers: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },

    // Individually positioned story elements
elements: {
  type: [mongoose.Schema.Types.Mixed],
  default: [],
},

// Users mentioned in this story
mentions: [{
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
}],

    views: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        viewedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    likes: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        likedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },

    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

storySchema.index({ owner: 1, expiresAt: 1, isArchived: 1 });

module.exports = mongoose.model("Story", storySchema);

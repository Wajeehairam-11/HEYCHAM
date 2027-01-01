const mongoose = require("mongoose");

const highlightStorySchema = new mongoose.Schema(
  {
    originalStory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Story",
      default: null,
    },
    type: {
      type: String,
      enum: ["photo", "video", "text"],
      required: true,
    },
    media: [
      {
        url: {
          type: String,
          default: "",
        },
        publicId: {
          type: String,
          default: "",
        },
        resourceType: {
          type: String,
          default: "image",
        },
      },
    ],
    caption: {
      type: String,
      default: "",
    },
   audience: {
  type: String,
  enum: ["everyone", "followers", "selected"],
  default: "everyone",
},
allowedUsers: [{
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
}],
    originalCreatedAt: {
      type: Date,
    },
  },
  { _id: true }
);

const storyHighlightSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    cover: {
      type: String,
      default: "",
    },
    coverPublicId: { type: String, default: "" },
    stories: {
      type: [highlightStorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("StoryHighlight", storyHighlightSchema);
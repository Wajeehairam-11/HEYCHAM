const mongoose = require("mongoose");

const MindGameContentSchema = new mongoose.Schema(
  {
    gameId: {
      type: String,
      required: true,
      enum: [
        "movie",
        "song",
        "lyrics",
        "personality",
        "emoji",
        "thisorthat",
        "mystery",
      ],
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
    },

    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    isPublished: {
  type: Boolean,
  default: false,
  index: true,
},
publishAt: {
  type: Date,
  default: null,
},
expiresAt: {
  type: Date,
  default: null,
},
  },
  { timestamps: true }
);

MindGameContentSchema.index({
  gameId: 1,
  isPublished: 1,
  publishAt: 1,
});

module.exports = mongoose.model(
  "MindGameContent",
  MindGameContentSchema
);
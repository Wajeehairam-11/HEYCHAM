const mongoose = require("mongoose");

const xpTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    sourceType: {
      type: String,
      enum: [
        "quiz",
        "riddle",
        "game",
        "challenge",
        "mystery",
        "achievement",
        "streak",
      ],
      required: true,
    },

    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    points: {
      type: Number,
      required: true,
      min: 1,
    },

    description: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// A user cannot receive XP twice for the same activity.
xpTransactionSchema.index(
  {
    user: 1,
    sourceType: 1,
    sourceId: 1,
  },
  { unique: true }
);

// Optimized period leaderboard queries.
xpTransactionSchema.index({
  createdAt: 1,
  user: 1,
});

module.exports = mongoose.model(
  "XPTransaction",
  xpTransactionSchema
);
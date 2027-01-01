const mongoose = require("mongoose");

const MindGameAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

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
    },

    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MindGameContent",
      required: true,
    },

    answers: [
      {
        questionId: String,
        answer: mongoose.Schema.Types.Mixed,
        isCorrect: Boolean,
        points: Number,
      },
    ],

    score: {
      type: Number,
      default: 0,
    },

    totalQuestions: {
      type: Number,
      default: 0,
    },

    xpEarned: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["started", "completed"],
      default: "started",
    },

    startedAt: {
      type: Date,
      default: Date.now,
    },

    completedAt: Date,
  },
  { timestamps: true }
);

MindGameAttemptSchema.index({
  user: 1,
  gameId: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "MindGameAttempt",
  MindGameAttemptSchema
);
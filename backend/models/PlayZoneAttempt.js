const mongoose = require("mongoose");

const playZoneAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    contentType: {
      type: String,
      enum: ["quiz", "riddle", "mystery"],
      required: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    answers: [
      {
        questionId: mongoose.Schema.Types.ObjectId,
        selectedOption: Number,
        isCorrect: Boolean,
      },
    ],
    submittedAnswer: {
      type: String,
      default: "",
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
    },
    isCorrect: {
      type: Boolean,
      default: false,
    },
    attemptsCount: {
      type: Number,
      default: 1,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

playZoneAttemptSchema.index(
  { user: 1, contentType: 1, contentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      contentType: { $in: ["quiz", "mystery"] },
    },
  }
);

playZoneAttemptSchema.index({
  user: 1,
  contentType: 1,
  contentId: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "PlayZoneAttempt",
  playZoneAttemptSchema
);
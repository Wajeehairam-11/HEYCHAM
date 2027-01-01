const mongoose = require("mongoose");

const knowledgeAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    category: {
      type: String,
      required: true,
    },

    difficulty: {
      type: String,
      required: true,
    },

    mode: {
      type: String,
      enum: ["standard", "quick"],
      required: true,
    },

    questionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "KnowledgeQuestion",
      },
    ],

    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
        },
        selectedOption: {
          type: Number,
          default: -1,
        },
        isCorrect: {
          type: Boolean,
          default: false,
        },
      },
    ],

    totalQuestions: {
      type: Number,
      default: 0,
    },

    correctAnswers: {
      type: Number,
      default: 0,
    },

    score: {
      type: Number,
      default: 0,
    },

    percentage: {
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

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

knowledgeAttemptSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model(
  "KnowledgeAttempt",
  knowledgeAttemptSchema
);
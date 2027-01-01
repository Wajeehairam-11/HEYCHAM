const mongoose = require("mongoose");

const knowledgeQuestionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["quiz", "discovery"],
      default: "quiz",
      required: true,
    },

    category: {
      type: String,
      enum: [
        "Science",
        "Technology",
        "History",
        "Geography",
        "Nature",
        "Space",
        "General Knowledge",
      ],
      required: true,
    },

    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Easy",
    },

    question: {
      type: String,
      required: true,
      trim: true,
    },

    options: {
      type: [String],
      default: [],
    },

    correctOption: {
      type: Number,
      default: null,
    },

    explanation: {
      type: String,
      default: "",
    },

    points: {
      type: Number,
      default: 10,
      min: 1,
    },

    isPublished: {
      type: Boolean,
      default: false,
    },

    publishAt: {
      type: Date,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

knowledgeQuestionSchema.index({
  type: 1,
  category: 1,
  difficulty: 1,
  isPublished: 1,
});

module.exports = mongoose.model(
  "KnowledgeQuestion",
  knowledgeQuestionSchema
);
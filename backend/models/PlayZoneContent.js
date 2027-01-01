const mongoose = require("mongoose");

const DIFFICULTIES = [
  "Tricky",
  "Hard",
  "Expert",
  "Master Mystery",
];

const PUZZLE_CATEGORIES = [
  "Detective Case",
  "Crime Scene",
  "Logical Deduction",
  "Hidden Clues",
  "Mathematical Mystery",
  "Code Breaking",
  "Psychological Puzzle",
  "Observation",
  "Impossible Case",
];

const questionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true,
    trim: true,
  },
  options: {
    type: [{ type: String, required: true, trim: true }],
    validate: {
      validator: (items) => items.length >= 2 && items.length <= 6,
      message: "Each question must have 2–6 options.",
    },
  },
  correctOption: {
    type: Number,
    required: true,
    min: 0,
  },
  explanation: {
    type: String,
    default: "",
  },
  points: {
    type: Number,
    default: 10,
    min: 1,
    max: 100,
  },
});

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        "General Knowledge",
        "Movies",
        "Sports",
        "Science",
        "Technology",
        "History",
        "Mixed",
      ],
    },
    description: {
      type: String,
      default: "",
    },
    questions: {
      type: [questionSchema],
      validate: (v) => v.length > 0,
    },
    durationSeconds: {
      type: Number,
      default: 300,
      min: 30,
      max: 3600,
    },
    publishAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
publishedForDate: {
  type: String,
  default: null,
},
    isPublished: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

quizSchema.index({
  isPublished: 1,
  publishAt: 1,
  expiresAt: 1,
});



const puzzleFields = {
  title: {
    type: String,
    required: true,
    trim: true,
  },
  prompt: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    enum: PUZZLE_CATEGORIES,
    default: "Logical Deduction",
  },
  difficulty: {
    type: String,
    enum: DIFFICULTIES,
    default: "Hard",
  },
  acceptedAnswers: {
    type: [{ type: String, required: true, trim: true }],
    validate: (v) => v.length > 0,
  },
  hints: [
    {
      type: String,
      trim: true,
    },
  ],
  explanation: {
    type: String,
    required: true,
    trim: true,
  },
  points: {
    type: Number,
    default: 25,
    min: 1,
    max: 200,
  },
  publishAt: {
    type: Date,
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  publishedForDate: {
  type: String,
  default: null,
},
  isPublished: {
    type: Boolean,
    default: false,
  },
  usedAt: {
    type: Date,
    default: null,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
};

const riddleSchema = new mongoose.Schema(
  { ...puzzleFields },
  { timestamps: true }
);

riddleSchema.index({
  isPublished: 1,
  publishAt: 1,
  expiresAt: 1,
});

riddleSchema.index({ usedAt: 1 });

const mysterySchema = new mongoose.Schema(
  {
    ...puzzleFields,
    instructions: {
      type: String,
      default: "",
    },
    rewardPoints: {
      type: Number,
      default: 100,
      min: 1,
      max: 1000,
    },
  },
  { timestamps: true }
);

mysterySchema.index({
  isPublished: 1,
  publishAt: 1,
  expiresAt: 1,
});

mysterySchema.index({ usedAt: 1 });

module.exports = {
  DailyQuiz: mongoose.model("DailyQuiz", quizSchema),
  DailyRiddle: mongoose.model("DailyRiddle", riddleSchema),
  MysteryDay: mongoose.model("MysteryDay", mysterySchema),
};
const mongoose = require("mongoose");

const userPlayStatsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    totalXP: {
      type: Number,
      default: 0,
      min: 0,
    },

    quizPoints: {
      type: Number,
      default: 0,
      min: 0,
    },

    riddlePoints: {
      type: Number,
      default: 0,
      min: 0,
    },

    mysteryPoints: {
  type: Number,
  default: 0,
  min: 0,
},

    gamesWon: {
      type: Number,
      default: 0,
      min: 0,
    },

    quizzesCompleted: {
      type: Number,
      default: 0,
      min: 0,
    },

    riddlesSolved: {
      type: Number,
      default: 0,
      min: 0,
    },

    mysteriesSolved: {
  type: Number,
  default: 0,
  min: 0,
},

    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastActivityDay: {
      type: String,
      default: "",
    },

    achievements: [
      {
        key: String,
        unlockedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

userPlayStatsSchema.virtual("level").get(function () {
  return Math.floor(this.totalXP / 500) + 1;
});

userPlayStatsSchema.set("toJSON", { virtuals: true });
userPlayStatsSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model(
  "UserPlayStats",
  userPlayStatsSchema
);
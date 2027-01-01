const mongoose = require("mongoose");

const dailySmileSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        "fact_comedy",
        "daily_comedy",
        "smile_therapy",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    factExplanation: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },

    category: {
      type: String,
      enum: [
        "Funny Facts",
        "Daily Comedy",
        "Relatable Humor",
        "Positive Vibes",
        "Cute Moments",
        "Life & Friendship",
      ],
      required: true,
    },

    isPublished: {
      type: Boolean,
      default: false,
    },

    publishAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    // Automatically managed by the backend
    displayedAt: {
  type: Date,
  default: null,
},

displayUntil: {
  type: Date,
  default: null,
},

  },
  {
    timestamps: true,
  }
);

dailySmileSchema.index({
  isPublished: 1,
  displayedAt: 1,
  displayUntil: 1,
});

dailySmileSchema.index({
  isPublished: 1,
  publishAt: 1,
  expiresAt: 1,
});

module.exports = mongoose.model("DailySmile", dailySmileSchema);
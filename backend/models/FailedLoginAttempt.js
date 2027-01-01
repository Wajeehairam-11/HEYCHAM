const mongoose = require("mongoose");

const failedLoginAttemptSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    count: {
      type: Number,
      default: 0,
    },

    windowStartedAt: {
      type: Date,
      default: Date.now,
    },

    alerted: {
      type: Boolean,
      default: false,
    },

    lastAttemptAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// One tracking record per account.
failedLoginAttemptSchema.index(
  { email: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "FailedLoginAttempt",
  failedLoginAttemptSchema
);

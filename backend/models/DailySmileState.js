const mongoose = require("mongoose");

const dailySmileStateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "global",
      unique: true,
    },

    currentSmile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DailySmile",
      default: null,
    },

    displayUntil: {
      type: Date,
      default: null,
    },

    lockUntil: {
      type: Date,
      default: null,
    },

    lockToken: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "DailySmileState",
  dailySmileStateSchema
);
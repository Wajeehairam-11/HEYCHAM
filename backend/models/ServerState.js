const mongoose = require("mongoose");

const serverStateSchema = new mongoose.Schema(
  {
    serviceKey: {
      type: String,
      required: true,
      unique: true,
      default: "heycham-backend",
    },

    status: {
      type: String,
      enum: ["running", "crashed", "stopped"],
      default: "stopped",
    },

    lastStartedAt: {
      type: Date,
      default: null,
    },

    lastStoppedAt: {
      type: Date,
      default: null,
    },

    lastCrashAt: {
      type: Date,
      default: null,
    },

    lastCrashMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ServerState", serverStateSchema);
const mongoose = require("mongoose");

const reportDeliverySchema = new mongoose.Schema(
  {
    reportKey: {
      type: String,
      required: true,
      unique: true,
    },

    reportType: {
      type: String,
      enum: ["daily", "weekly"],
      required: true,
    },

    status: {
      type: String,
      enum: ["sent", "failed"],
      default: "sent",
    },

    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "ReportDelivery",
  reportDeliverySchema
);
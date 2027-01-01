const mongoose = require("mongoose");
const Call = require("../models/Call");
const Conversation = require("../models/Conversation");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const getUserId = (value) =>
  String(value?._id || value);

const verifyConversation = async (conversationId, userId) => {
  if (!isValidId(conversationId)) return null;

  const conversation = await Conversation.findById(conversationId).lean();

  
  return Conversation.findOne({
    _id: conversationId,
    participants: userId,
  });
};

// Get call history for a conversation
exports.getCallHistory = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user?._id || req.user?.id;

    const conversation = await verifyConversation(
      conversationId,
      userId
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    const calls = await Call.find({
  conversation: conversationId,
  $or: [
    { caller: userId },
    { receiver: userId },
  ],
  clearedFor: { $ne: userId },
})
      .populate("caller", "username fullName avatar")
      .populate("receiver", "username fullName avatar")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({ calls });
  } catch (error) {
    console.error("Call history error:", error);

    return res.status(500).json({
      message: "Unable to load call history.",
    });
  }
};

// Clear call history for the current user only
exports.clearCallHistory = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user?._id || req.user?.id;

    const conversation = await verifyConversation(
      conversationId,
      userId
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    const result = await Call.updateMany(
      {
        conversation: conversationId,
        $or: [
          { caller: userId },
          { receiver: userId },
        ],
        clearedFor: { $ne: userId },
      },
      {
        $addToSet: {
          clearedFor: userId,
        },
      }
    );

    return res.status(200).json({
      message: "Call history cleared successfully.",
      clearedCount: result.modifiedCount,
    });

  } catch (error) {
    console.error("Clear call history error:", error);

    return res.status(500).json({
      message: "Unable to clear call history.",
    });
  }
};

// Get user's ringtone preferences
exports.getCallSettings = async (req, res) => {
  try {
    const User = require("../models/User");

    const user = await User.findById(req.user.id).select(
  "callSettings"
);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      settings: user.callSettings || {
        voiceRingtone: "heycham-original",
        videoRingtone: "heycham-original",
        volume: 70,
        vibration: true,
        silentMode: false,
      },
    });
  } catch (error) {
    console.error("Call settings error:", error);

    return res.status(500).json({
      message: "Unable to load call settings.",
    });
  }
};

// Update user's ringtone preferences
exports.updateCallSettings = async (req, res) => {
  try {
    const User = require("../models/User");

    const {
      voiceRingtone,
      videoRingtone,
      volume,
      vibration,
      silentMode,
    } = req.body;

    const allowedTones = [
      "heycham-original",
      "soft-melody",
      "cute-bells",
      "dreamy-tones",
    ];

    const settings = {};

    if (voiceRingtone !== undefined) {
      if (!allowedTones.includes(voiceRingtone)) {
        return res.status(400).json({
          message: "Invalid voice ringtone.",
        });
      }
      settings["callSettings.voiceRingtone"] = voiceRingtone;
    }

    if (videoRingtone !== undefined) {
      if (!allowedTones.includes(videoRingtone)) {
        return res.status(400).json({
          message: "Invalid video ringtone.",
        });
      }
      settings["callSettings.videoRingtone"] = videoRingtone;
    }

    if (volume !== undefined) {
      if (
        typeof volume !== "number" ||
        volume < 0 ||
        volume > 100
      ) {
        return res.status(400).json({
          message: "Volume must be between 0 and 100.",
        });
      }
      settings["callSettings.volume"] = volume;
    }

    if (vibration !== undefined) {
      if (typeof vibration !== "boolean") {
        return res.status(400).json({
          message: "Invalid vibration setting.",
        });
      }
      settings["callSettings.vibration"] = vibration;
    }

    if (silentMode !== undefined) {
      if (typeof silentMode !== "boolean") {
        return res.status(400).json({
          message: "Invalid silent mode setting.",
        });
      }
      settings["callSettings.silentMode"] = silentMode;
    }

    if (!Object.keys(settings).length) {
      return res.status(400).json({
        message: "No valid settings provided.",
      });
    }

    const user = await User.findByIdAndUpdate(
  req.user.id,
  { $set: settings },
  { new: true, runValidators: true }
).select("callSettings");

    return res.status(200).json({
      message: "Call settings updated.",
      settings: user.callSettings,
    });
  } catch (error) {
    console.error("Update call settings error:", error);

    return res.status(500).json({
      message: "Unable to update call settings.",
    });
  }
};
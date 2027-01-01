const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");

const getNotificationCategory = (type) => {
  const categories = {
    message: "messages",
    message_request: "messageRequests",

    follow_request: "friendRequests",
new_follower: "follows",
follow_accepted: "follows",
follow_rejected: "friendRequests",
unfollow: "follows",

    voice_call: "voiceCalls",
    video_call: "videoCalls",
    missed_call: "voiceCalls",

    like: "likes",
    comment: "comments",
    mention: "mentions",
    story: "stories",

    game_invite: "gameInvites",
    streak: "streaks",
  };

  return categories[type] || null;
};

// GET NOTIFICATIONS
exports.getNotifications = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("settings.appLockEnabled");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({
        recipient: req.user.id,
      })
        .populate("sender", "name username avatar isVerified")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),

      Notification.countDocuments({
        recipient: req.user.id,
        isRead: false,
      }),
    ]);

    const appLockEnabled =
      user.settings?.appLockEnabled === true;

    const safeNotifications = notifications.map((notification) => {
      if (!appLockEnabled) return notification;

      return {
        ...notification,
        message: "Open HEYCHAM to view this notification.",
        title: "New notification",
        sender: null,
      };
    });

    return res.json({
      success: true,
      notifications: safeNotifications,
      unreadCount,
    });
  } catch (error) {
    console.error("Get notifications:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load notifications.",
    });
  }
};

// MARK ONE AS READ
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification.",
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: req.user.id,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.json({
      success: true,
      notification,
    });
  } catch (error) {
    console.error("Mark notification read:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notification.",
    });
  }
};

// MARK ALL AS READ
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        recipient: req.user.id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    console.error("Mark all notifications read:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications.",
    });
  }
};

// DELETE ONE NOTIFICATION
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification.",
      });
    }

    const deleted = await Notification.findOneAndDelete({
      _id: id,
      recipient: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.json({
      success: true,
      message: "Notification deleted.",
    });
  } catch (error) {
    console.error("Delete notification:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete notification.",
    });
  }
};

// CLEAR ALL NOTIFICATIONS
exports.clearNotifications = async (req, res) => {
  try {
    await Notification.deleteMany({
      recipient: req.user.id,
    });

    return res.json({
      success: true,
      message: "Notifications cleared.",
    });
  } catch (error) {
    console.error("Clear notifications:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to clear notifications.",
    });
  }
};
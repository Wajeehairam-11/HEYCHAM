const Notification = require("../models/Notification");
const User = require("../models/User");
const PushSubscription = require("../models/PushSubscription");
const webpush = require("web-push");

// Configure Web Push
if (
  process.env.VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY &&
  process.env.VAPID_SUBJECT
) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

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

// SEND PHONE PUSH NOTIFICATION
const sendPushNotification = async ({
  recipient,
  title,
  message,
  appLockEnabled = false,
  navigation = {},
  senderName = "",
  senderAvatar = "",
  type = "",
}) => {
  try {
    if (
      !process.env.VAPID_PUBLIC_KEY ||
      !process.env.VAPID_PRIVATE_KEY
    ) {
      return;
    }

    const subscriptions = await PushSubscription.find({
      user: recipient,
    });

    if (!subscriptions.length) return;

   const payload = JSON.stringify({
  title: "HEYCHAM",

  body: appLockEnabled
    ? "You have a new notification."
    : type === "message"
      ? `${senderName || "Someone"}: ${message}`
      : message,

  url: navigation.page
  ? `/${navigation.page}${
      navigation.conversationId
        ? `?conversationId=${navigation.conversationId}`
        : ""
    }`
  : "/",

  icon: appLockEnabled
    ? "/favicon.svg"
    : senderAvatar || "/favicon.svg",

  badge: "/favicon.svg",

  tag: `heycham-${Date.now()}`,
});

    await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          await webpush.sendNotification(
  item.subscription,
  payload,
  {
    TTL: 60 * 60,
    urgency: "high",
  }
);
        } catch (error) {
          if (
            error.statusCode === 404 ||
            error.statusCode === 410
          ) {
            await PushSubscription.deleteOne({
              _id: item._id,
            });
          } else {
            console.error(
              "Web Push delivery error:",
              error.message
            );
          }
        }
      })
    );
  } catch (error) {
    console.error("Push notification service error:", error);
  }
};

const createNotification = async ({
  recipient,
  sender = null,
  type,
  title,
  message,
  relatedId = null,
  navigation = {},
  io = null,
}) => {
  try {
    if (!recipient || !type || !title || !message) {
      return null;
    }

    const category = getNotificationCategory(type);

    if (!category) return null;

    const recipientUser = await User.findById(recipient)
      .select("settings.notifications settings.appLockEnabled")
      .lean();

    if (!recipientUser) return null;

    const preferences = recipientUser.settings?.notifications || {};

    if (preferences[category] === false) {
      return null;
    }

    const notification = await Notification.create({
      recipient,
      sender,
      type,
      title,
      message,
      relatedId,

      navigation: {
        page: navigation.page || "",
        conversationId: navigation.conversationId || null,
        username: navigation.username || "",
        tab: navigation.tab || "",
      },
    });

    await notification.populate(
      "sender",
      "name username avatar isVerified"
    );
    const senderName =
  notification.sender?.name ||
  notification.sender?.fullName ||
  notification.sender?.username ||
  "";

const senderAvatar =
  notification.sender?.avatar || "";

    const appLockEnabled =
      recipientUser.settings?.appLockEnabled === true;

    let payload = notification.toObject();

    if (appLockEnabled) {
      payload = {
        ...payload,
        title: "New notification",
        message: "Open HEYCHAM to view this notification.",
        sender: null,
      };
    }

    // Existing Socket.IO notification
    if (io) {
      io.to(`user:${recipient.toString()}`).emit(
        "new_notification",
        payload
      );
    }

    // Actual phone/browser push notification
    await sendPushNotification({
  recipient,
  title,
  message,
  appLockEnabled,
  navigation,
  senderName,
  senderAvatar,
  type,
});

    return notification;
  } catch (error) {
    console.error("Notification service error:", error);
    return null;
  }
};

module.exports = {
  createNotification,
  getNotificationCategory,
};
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
      !process.env.VAPID_PRIVATE_KEY ||
      !process.env.VAPID_SUBJECT
    ) {
      console.error("PUSH ERROR: VAPID configuration missing");
      return;
    }

    const subscriptions = await PushSubscription.find({
      user: recipient,
    });

    console.log("PUSH CHECK:", {
      recipient: recipient.toString(),
      subscriptions: subscriptions.length,
      type,
    });

    if (!subscriptions.length) {
      console.log("PUSH SKIPPED: No subscription found");
      return;
    }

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

    const results = await Promise.allSettled(
      subscriptions.map(async (item) => {
        try {
          const response = await webpush.sendNotification(
            item.subscription,
            payload,
            {
              TTL: 3600,
              urgency: "high",
            }
          );

          console.log("PUSH SENT SUCCESSFULLY:", {
            statusCode: response.statusCode,
          });

          return response;
        } catch (error) {
          console.error("PUSH DELIVERY FAILED:", {
            statusCode: error.statusCode,
            message: error.message,
          });

          if (
            error.statusCode === 404 ||
            error.statusCode === 410
          ) {
            await PushSubscription.deleteOne({
              _id: item._id,
            });

            console.log("Expired subscription deleted");
          }

          throw error;
        }
      })
    );

    console.log("PUSH FINAL RESULTS:", results.map((result) => ({
      status: result.status,
      error: result.status === "rejected"
        ? result.reason?.message
        : undefined,
    })));

  } catch (error) {
    console.error("PUSH SERVICE ERROR:", error.message);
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
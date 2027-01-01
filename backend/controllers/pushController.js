const PushSubscription = require("../models/PushSubscription");

// SAVE PUSH SUBSCRIPTION
exports.savePushSubscription = async (req, res) => {
  try {
    const { subscription, deviceName } = req.body;

    if (
      !subscription ||
      !subscription.endpoint ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid push subscription.",
      });
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        user: req.user.id,
        endpoint: subscription.endpoint,
        subscription,
        deviceName: deviceName || "Unknown Device",
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Push notifications enabled successfully!",
    });
  } catch (error) {
    console.error("Save push subscription error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save push subscription.",
    });
  }
};

// REMOVE PUSH SUBSCRIPTION
exports.removePushSubscription = async (req, res) => {
  try {
    const { endpoint } = req.body;

    if (!endpoint) {
      return res.status(400).json({
        success: false,
        message: "Device endpoint is required.",
      });
    }

    await PushSubscription.deleteOne({
      user: req.user.id,
      endpoint,
    });

    return res.json({
      success: true,
      message: "Push notifications disabled for this device.",
    });
  } catch (error) {
    console.error("Remove push subscription error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove push subscription.",
    });
  }
};
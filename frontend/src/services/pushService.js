import API from "./api";

// Convert VAPID public key into Uint8Array
const urlBase64ToUint8Array = (base64String) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    [...rawData].map((char) => char.charCodeAt(0))
  );
};

// Check browser support
export const isPushSupported = () => {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
};

// ENABLE PUSH NOTIFICATIONS
export const enablePushNotifications = async () => {
  try {
    if (!isPushSupported()) {
      throw new Error(
        "Push notifications are not supported by this browser."
      );
    }

    const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

    if (!publicKey) {
      throw new Error("VAPID public key is missing.");
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error("Notification permission was not granted.");
    }

    const registration =
      await navigator.serviceWorker.ready;

    let subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    await API.post("/push/subscribe", {
      subscription: subscription.toJSON(),
      deviceName: navigator.userAgent,
    });

    return {
      success: true,
      message: "Push notifications enabled successfully!",
    };
  } catch (error) {
    console.error("Enable push notification error:", error);

    throw new Error(
      error.response?.data?.message ||
      error.message ||
      "Unable to enable push notifications."
    );
  }
};

// DISABLE PUSH NOTIFICATIONS
export const disablePushNotifications = async () => {
  try {
    const registration =
      await navigator.serviceWorker.ready;

    const subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      return {
        success: true,
        message: "No active push subscription found.",
      };
    }

    await API.delete("/push/unsubscribe", {
      data: {
        endpoint: subscription.endpoint,
      },
    });

    await subscription.unsubscribe();

    return {
      success: true,
      message: "Push notifications disabled successfully.",
    };
  } catch (error) {
    console.error("Disable push notification error:", error);

    throw new Error(
      error.response?.data?.message ||
      error.message ||
      "Unable to disable push notifications."
    );
  }
};

// CHECK CURRENT PUSH STATUS
export const getPushNotificationStatus = async () => {
  if (!isPushSupported()) {
    return {
      supported: false,
      enabled: false,
      permission: "unsupported",
    };
  }

  const registration =
    await navigator.serviceWorker.ready;

  const subscription =
    await registration.pushManager.getSubscription();

  return {
    supported: true,
    enabled: Boolean(subscription),
    permission: Notification.permission,
  };
};
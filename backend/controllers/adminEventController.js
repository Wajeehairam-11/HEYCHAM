const AdminEvent = require("../models/AdminEvent");
const { sendAdminAlert } = require("../services/adminEmailService");

const trackAndNotify = async ({
  eventKey,
  eventType,
  visitorId = null,
  subject,
  eventName,
  message,
}) => {
  try {
    let event = await AdminEvent.findOne({ eventKey });

    if (event?.status === "sent") {
      return { success: true, alreadyTracked: true };
    }

    if (!event) {
      try {
        event = await AdminEvent.create({
          eventKey,
          eventType,
          visitorId,
          subject,
          eventName,
          message,
          status: "pending",
          nextRetryAt: new Date(),
        });
      } catch (error) {
        if (error.code !== 11000) throw error;

        event = await AdminEvent.findOne({ eventKey });

        if (!event) throw error;

        if (event.status === "sent") {
          return { success: true, alreadyTracked: true };
        }
      }
    }

    event.subject = subject;
    event.eventName = eventName;
    event.message = message;
    event.visitorId = visitorId;
    event.status = "pending";
    event.attempts += 1;
    event.lastError = null;

    await event.save();

    const emailResult = await sendAdminAlert({
      subject: event.subject,
      eventName: event.eventName,
      message: `
${event.message}

Event time: ${event.createdAt.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      })} IST
      `,
    });

    if (!emailResult.success) {
      event.status = "failed";
      event.lastError = String(
        emailResult.message || "Email delivery failed."
      ).slice(0, 1000);

      event.nextRetryAt = new Date(Date.now() + 5 * 60 * 1000);

      await event.save();

      return {
        success: false,
        message: "Admin notification email could not be delivered.",
      };
    }

    event.status = "sent";
    event.sentAt = new Date();
    event.lastError = null;

    await event.save();

    return { success: true, tracked: true };
  } catch (error) {
    console.error("Admin event tracking error:", error);

    return {
      success: false,
      message: "Unable to process admin notification.",
    };
  }
};

const isValidVisitorId = (visitorId) =>
  typeof visitorId === "string" &&
  /^[a-f0-9-]{36}$/i.test(visitorId);

// FIRST WEBSITE VISIT
exports.trackFirstVisit = async (req, res) => {
  try {
    const { visitorId } = req.body;

    if (!isValidVisitorId(visitorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid visitor ID.",
      });
    }

    const result = await trackAndNotify({
      eventKey: `first-visit:${visitorId}`,
      eventType: "first_website_visit",
      visitorId,
      subject: "First Website Visit",
      eventName: "Someone Visited HEYCHAM for the First Time",
      message: "A new browser has visited the HEYCHAM website for the first time. This represents a unique browser, not necessarily a unique person.",
    });

    return res.status(result.success ? 200 : 503).json(result);
  } catch (error) {
    console.error("First visit tracking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to track website visit.",
    });
  }
};

// PWA INSTALLATION
exports.trackAppInstallation = async (req, res) => {
  try {
    const { visitorId } = req.body;

    if (!isValidVisitorId(visitorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid visitor ID.",
      });
    }

    const result = await trackAndNotify({
      eventKey: `app-installed:${visitorId}`,
      eventType: "pwa_installation",
      visitorId,
      subject: "HEYCHAM App Installed!",
      eventName: "New PWA Installation",
      message: "Someone has successfully installed HEYCHAM. The browser reported a successful PWA installation.",
    });

    return res.status(result.success ? 200 : 503).json(result);
  } catch (error) {
    console.error("PWA installation tracking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to track PWA installation.",
    });
  }
};

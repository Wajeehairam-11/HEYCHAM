const Feedback = require("../models/Feedback");
const User = require("../models/User");
const AdminEvent = require("../models/AdminEvent");

const {
  sendAdminAlert,
} = require("../services/adminEmailService");

const allowedCategories = [
  "Suggestion",
  "Bug Report",
  "Feature Request",
  "Other",
];

exports.submitFeedback = async (req, res) => {
  try {
    const { category, subject, message } = req.body;

    if (
      !allowedCategories.includes(category) ||
      typeof subject !== "string" ||
      typeof message !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid feedback details.",
      });
    }

    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (
      !cleanSubject ||
      cleanSubject.length > 120 ||
      cleanMessage.length < 10 ||
      cleanMessage.length > 4000
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject or message length.",
      });
    }

    if (req.file && req.file.size > 2 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "Screenshot must not exceed 2 MB.",
      });
    }

    const feedback = await Feedback.create({
      user: req.user.id,
      category,
      subject: cleanSubject,
      message: cleanMessage,
      screenshot: req.file
        ? {
            data: req.file.buffer,
            contentType: req.file.mimetype,
            originalName: req.file.originalname,
          }
        : undefined,
    });

    const user = await User.findById(req.user.id)
      .select("name username email")
      .lean();

    const eventMessage = `
A new feedback submission was received.

Category: ${category}
Subject: ${cleanSubject}

Username: @${user?.username || "Unknown"}
Email: ${user?.email || "Unknown"}

Message:
${cleanMessage}

Feedback ID: ${feedback._id}
Screenshot: ${req.file ? "Attached" : "Not provided"}
    `;

    // Save notification in MongoDB before sending email.
    const event = await AdminEvent.create({
      eventKey: `feedback:${feedback._id}`,
      eventType: "feedback_submission",
      visitorId: null,
      subject: `New HEYCHAM ${category}`,
      eventName: "User Feedback Received",
      message: eventMessage,
      status: "pending",
      attempts: 1,
      nextRetryAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    const attachments = req.file
      ? [
          {
            filename: req.file.originalname,
            content: req.file.buffer,
            contentType: req.file.mimetype,
          },
        ]
      : [];

    const emailResult = await sendAdminAlert({
      subject: event.subject,
      eventName: event.eventName,
      message: event.message,
      attachments,
    });

    if (emailResult.success) {
      event.status = "sent";
      event.sentAt = new Date();
      event.lastError = null;
    } else {
      event.status = "failed";
      event.lastError = String(
        emailResult.message || "Feedback email delivery failed."
      ).slice(0, 1000);
    }

    await event.save();

    return res.status(201).json({
      success: true,
      message: "Your feedback has been submitted successfully.",
      feedbackId: feedback._id,
    });

  } catch (error) {
    console.error("Feedback submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit feedback.",
    });
  }
};

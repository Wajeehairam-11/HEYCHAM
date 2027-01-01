const cron = require("node-cron");

const AdminEvent = require("../models/AdminEvent");
const Feedback = require("../models/Feedback");
const ReportDelivery = require("../models/ReportDelivery");

const { sendAdminAlert } = require("./adminEmailService");

let isRetryRunning = false;

const MAX_ATTEMPTS = 10;

const startAdminEmailRetryScheduler = () => {
  cron.schedule(
    "*/5 * * * *",
    async () => {
      if (isRetryRunning) return;

      isRetryRunning = true;

      try {
        const pendingEvents = await AdminEvent.find({
          status: { $in: ["pending", "failed"] },
          attempts: { $lt: MAX_ATTEMPTS },
          nextRetryAt: { $lte: new Date() },
        })
          .sort({ createdAt: 1 })
          .limit(20);

        for (const event of pendingEvents) {
          try {
            if (!event.subject || !event.eventName || !event.message) {
              event.status = "failed";
              event.attempts = MAX_ATTEMPTS;
              event.lastError = "Legacy event is missing email content.";
              await event.save();
              continue;
            }

            let attachments = [];

            // Restore feedback screenshot during retry.
            if (event.eventType === "feedback_submission") {
              const feedbackId = event.eventKey.replace(
                "feedback:",
                ""
              );

              const feedback = await Feedback.findById(feedbackId)
                .select("screenshot")
                .lean();

              if (feedback?.screenshot?.data) {
                attachments.push({
                  filename:
                    feedback.screenshot.originalName ||
                    "feedback-screenshot",
                  content: feedback.screenshot.data,
                  contentType: feedback.screenshot.contentType,
                });
              }
            }

            const nextAttempt = event.attempts + 1;

            const emailResult = await sendAdminAlert({
              subject: event.subject,
              eventName: event.eventName,
              message: `
${event.message}

Event time: ${event.createdAt.toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })} IST

Automatic retry attempt: ${nextAttempt}
              `,
              attachments,
            });

            event.attempts = nextAttempt;

            if (emailResult.success) {
  // Mark email as sent immediately.
  event.status = "sent";
  event.sentAt = new Date();
  event.lastError = null;

  await event.save();

  console.log(
    `Admin email retry successful: ${event.eventKey}`
  );

  // Report bookkeeping must not trigger another email retry.
  if (
    event.eventType === "admin_daily_report" ||
    event.eventType === "admin_weekly_report"
  ) {
    try {
      const reportType =
        event.eventType === "admin_daily_report"
          ? "daily"
          : "weekly";

      const reportKey = event.eventKey.replace(
        "admin-",
        ""
      );

      await ReportDelivery.updateOne(
        { reportKey },
        {
          $setOnInsert: {
            reportKey,
            reportType,
            status: "sent",
            sentAt: new Date(),
          },
        },
        { upsert: true }
      );
    } catch (reportError) {
      console.error(
        "Report delivery record update failed:",
        reportError.message
      );
    }
  }
} else {
  event.status = "failed";

  event.lastError = String(
    emailResult.message || "Email delivery failed."
  ).slice(0, 1000);

  const delayMinutes = Math.min(
    5 * Math.pow(2, event.attempts - 1),
    240
  );

  event.nextRetryAt = new Date(
    Date.now() + delayMinutes * 60 * 1000
  );

  console.error(
    `Admin email retry failed: ${event.eventKey}`
  );

  await event.save();
}

            await event.save();
          } catch (error) {
            console.error(
              "Admin email retry processing error:",
              error.message
            );

            event.attempts += 1;
            event.status = "failed";
            event.lastError = String(error.message).slice(0, 1000);

            const delayMinutes = Math.min(
              5 * Math.pow(2, event.attempts - 1),
              240
            );

            event.nextRetryAt = new Date(
              Date.now() + delayMinutes * 60 * 1000
            );

            await event.save().catch((saveError) => {
              console.error(
                "Unable to save retry failure:",
                saveError.message
              );
            });
          }
        }
      } catch (error) {
        console.error(
          "Admin email retry scheduler error:",
          error.message
        );
      } finally {
        isRetryRunning = false;
      }
    },
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log("HEYCHAM Admin Email Retry Scheduler Started!");
};

module.exports = { startAdminEmailRetryScheduler };

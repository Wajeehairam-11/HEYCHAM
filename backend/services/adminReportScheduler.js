const cron = require("node-cron");

const User = require("../models/User");
const AdminEvent = require("../models/AdminEvent");
const ReportDelivery = require("../models/ReportDelivery");

const {
  sendAdminAlert,
} = require("./adminEmailService");

const getISTDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const getISTStart = (dateString) => {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(
    Date.UTC(year, month - 1, day) - 330 * 60 * 1000
  );
};

const getNextDate = (dateString, days = 1) => {
  const date = new Date(`${dateString}T00:00:00.000Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
};

const sendReport = async (type) => {
  const today = getISTDate();

  const startDate =
    type === "daily"
      ? today
      : getNextDate(today, -6);

  const start = getISTStart(startDate);
  const end = getISTStart(getNextDate(today));

  const reportKey = `${type}-report:${today}`;

  const eventKey = `admin-${reportKey}`;

  try {
    // Already delivered successfully?
    const existingDelivery = await ReportDelivery.findOne({
      reportKey,
    });

    if (existingDelivery) return;

    // Check existing notification event.
    const existingEvent = await AdminEvent.findOne({
      eventKey,
    });

    if (existingEvent) {
      // Do not send duplicate emails.
      return;
    }

    const [
      totalUsers,
      newUsers,
      activeUsers,
    ] = await Promise.all([
      User.countDocuments(),

      User.countDocuments({
        createdAt: {
          $gte: start,
          $lt: end,
        },
      }),

      User.countDocuments({
        lastSeen: {
          $gte: start,
          $lt: end,
        },
      }),
    ]);

    const subject =
      type === "daily"
        ? "HEYCHAM Daily Activity Report"
        : "HEYCHAM Weekly Growth Report";

    const eventName =
      type === "daily"
        ? "Daily Platform Activity"
        : "Weekly Platform Growth";

    const message = `
HEYCHAM ${type === "daily" ? "Daily" : "Weekly"} Report

Report Date: ${today}

Total Registered Users: ${totalUsers}

New Registrations: ${newUsers}

Active Users: ${activeUsers}

Period: ${startDate} to ${today}

All figures are calculated from actual MongoDB user records.
    `;

    // Create durable event before sending email.
    const event = await AdminEvent.create({
      eventKey,
      eventType:
        type === "daily"
          ? "admin_daily_report"
          : "admin_weekly_report",
      subject,
      eventName,
      message,
      status: "pending",
      attempts: 0,
      nextRetryAt: new Date(),
    });

    const result = await sendAdminAlert({
      subject,
      eventName,
      message,
    });

    event.attempts += 1;

    if (result.success) {
      event.status = "sent";
      event.sentAt = new Date();
      event.lastError = null;

      await event.save();

      await ReportDelivery.updateOne(
  { reportKey },
  {
    $setOnInsert: {
      reportKey,
      reportType: type,
      status: "sent",
      sentAt: new Date(),
    },
  },
  { upsert: true }
);

      console.log(`${type} admin report sent successfully.`);
    } else {
      event.status = "failed";
      event.lastError = String(
        result.message || "Email delivery failed."
      ).slice(0, 1000);

      event.nextRetryAt = new Date(
        Date.now() + 5 * 60 * 1000
      );

      await event.save();

      console.error(
        `${type} report email failed. Automatic retry scheduled.`
      );
    }
  } catch (error) {
    if (error.code === 11000) return;

    console.error(`${type} report error:`, error);
  }
};

const startAdminReportScheduler = () => {
  // Daily report: 11:55 PM IST
  cron.schedule(
    "55 23 * * *",
    () => sendReport("daily"),
    {
      timezone: "Asia/Kolkata",
    }
  );

  // Weekly report: Sunday 11:50 PM IST
  cron.schedule(
    "50 23 * * 0",
    () => sendReport("weekly"),
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log("HEYCHAM Admin Report Scheduler started.");
};

module.exports = {
  startAdminReportScheduler,
};

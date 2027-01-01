const cron = require("node-cron");

const {
  DailyQuiz,
  DailyRiddle,
  MysteryDay,
} = require("../models/PlayZoneContent");

const AdminEvent = require("../models/AdminEvent");
const { sendAdminAlert } = require("./adminEmailService");

let isPublishing = false;

// ==========================================
// IST DATE HELPERS
// ==========================================

const getIndiaDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
};

const getIndiaMidnight = (dateString) => {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(
    Date.UTC(year, month - 1, day) - 330 * 60 * 1000
  );
};

const getNextIndiaDate = (dateString) => {
  const date = new Date(`${dateString}T00:00:00.000Z`);

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
};

const isSundayInIndia = (dateString) => {
  return new Date(
    `${dateString}T00:00:00.000Z`
  ).getUTCDay() === 0;
};

// ==========================================
// EXPIRE OLD CONTENT
// ==========================================

const expireOldContent = async (now) => {
  await Promise.all([
    DailyQuiz.updateMany(
      {
        isPublished: true,
        expiresAt: { $lte: now },
      },
      {
        $set: { isPublished: false },
      }
    ),

    DailyRiddle.updateMany(
      {
        isPublished: true,
        expiresAt: { $lte: now },
      },
      {
        $set: { isPublished: false },
      }
    ),

    MysteryDay.updateMany(
      {
        isPublished: true,
        expiresAt: { $lte: now },
      },
      {
        $set: { isPublished: false },
      }
    ),
  ]);
};

// ==========================================
// PUBLISH DAILY QUIZ
// ==========================================

const publishDailyQuiz = async (today, now, nextDay) => {
  const existing = await DailyQuiz.findOne({
    publishedForDate: today,
  }).select("_id");

  if (existing) return null;

  const quiz = await DailyQuiz.findOneAndUpdate(
    {
      isPublished: false,
      publishAt: { $lte: now },
      expiresAt: { $gt: now },
      publishedForDate: null,
    },
    {
      $set: {
        isPublished: true,
        publishedForDate: today,
        expiresAt: nextDay,
      },
    },
    {
      returnDocument: "after",
      sort: { publishAt: 1, createdAt: 1 },
    }
  );

  if (quiz) {
    console.log(`Daily Quiz published: ${quiz.title} | ${today}`);
  }

  return quiz;
};

// ==========================================
// PUBLISH DAILY RIDDLE
// ==========================================

const publishDailyRiddle = async (today, now, nextDay) => {
  const existing = await DailyRiddle.findOne({
    publishedForDate: today,
  }).select("_id");

  if (existing) return null;

  const riddle = await DailyRiddle.findOneAndUpdate(
    {
      isPublished: false,
      usedAt: null,
      publishAt: { $lte: now },
      expiresAt: { $gt: now },
      publishedForDate: null,
    },
    {
      $set: {
        isPublished: true,
        publishedForDate: today,
        expiresAt: nextDay,
      },
    },
    {
      returnDocument: "after",
      sort: { publishAt: 1, createdAt: 1 },
    }
  );

  if (riddle) {
    console.log(`Daily Riddle published: ${riddle.title} | ${today}`);
  }

  return riddle;
};

// ==========================================
// PUBLISH SUNDAY MASTER MYSTERY
// ==========================================

const publishSundayMystery = async (today, now, nextDay) => {
  if (!isSundayInIndia(today)) return null;

  const existing = await MysteryDay.findOne({
    publishedForDate: today,
  }).select("_id");

  if (existing) return null;

  const mystery = await MysteryDay.findOneAndUpdate(
    {
      isPublished: false,
      usedAt: null,
      publishAt: { $lte: now },
      expiresAt: { $gt: now },
      publishedForDate: null,
    },
    {
      $set: {
        isPublished: true,
        publishedForDate: today,
        expiresAt: nextDay,
      },
    },
    {
      returnDocument: "after",
      sort: { publishAt: 1, createdAt: 1 },
    }
  );

  if (mystery) {
    console.log(
      `Sunday Master Mystery published: ${mystery.title} | ${today}`
    );
  }

  return mystery;
};

// ==========================================
// ADMIN PUBLICATION EMAIL WITH RETRY
// ==========================================

const sendPublicationAlert = async (publishedItems, today) => {
  if (!publishedItems.length) return;

  for (const item of publishedItems) {
    const eventKey = `playzone-publication:${today}:${item.id}`;

    try {
      let event = await AdminEvent.findOne({ eventKey });

      if (event?.status === "sent") continue;

      if (!event) {
        try {
          event = await AdminEvent.create({
            eventKey,
            eventType: "playzone_automatic_publication",
            subject: "HEYCHAM Play Zone Content Published",
            eventName: item.label,
            message: `
New Play Zone content has been automatically published.

Publication Date: ${today}

Content Type: ${item.label}
Title: ${item.title}

All publication times follow Asia/Kolkata timezone.
            `,
            status: "pending",
            attempts: 0,
            nextRetryAt: new Date(),
          });
        } catch (error) {
          if (error.code !== 11000) throw error;

          event = await AdminEvent.findOne({ eventKey });

          if (!event || event.status === "sent") continue;
        }
      }

      event.attempts += 1;
      event.status = "pending";

      await event.save();

      const result = await sendAdminAlert({
        subject: event.subject,
        eventName: event.eventName,
        message: event.message,
      });

      if (result.success) {
        event.status = "sent";
        event.sentAt = new Date();
        event.lastError = null;

        console.log(
          `Play Zone notification sent: ${item.label}`
        );
      } else {
        event.status = "failed";

        event.lastError = String(
          result.message || "Play Zone email failed."
        ).slice(0, 1000);

        event.nextRetryAt = new Date(
          Date.now() + 5 * 60 * 1000
        );
      }

      await event.save();

    } catch (error) {
      console.error(
        `Play Zone notification error (${item.label}):`,
        error.message
      );
    }
  }
};

// ==========================================
// MAIN SCHEDULER
// ==========================================

const publishScheduledContent = async () => {
  if (isPublishing) return;

  isPublishing = true;

  try {
    const now = new Date();

    const today = getIndiaDate(now);
    const tomorrow = getNextIndiaDate(today);
    const nextDay = getIndiaMidnight(tomorrow);

    const launchDate = process.env.PLAYZONE_LAUNCH_DATE;

    if (
      !launchDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(launchDate)
    ) {
      throw new Error(
        "Invalid PLAYZONE_LAUNCH_DATE. Use YYYY-MM-DD."
      );
    }

    if (today < launchDate) {
      console.log(`Play Zone waiting for launch: ${launchDate}`);
      return;
    }

    await expireOldContent(now);

    const quiz = await publishDailyQuiz(today, now, nextDay);
    const riddle = await publishDailyRiddle(today, now, nextDay);
    const mystery = await publishSundayMystery(today, now, nextDay);

    const publishedItems = [
  quiz && {
    id: quiz._id,
    label: "Daily Quiz",
    title: quiz.title,
  },
  riddle && {
    id: riddle._id,
    label: "Daily Riddle",
    title: riddle.title,
  },
  mystery && {
    id: mystery._id,
    label: "Sunday Master Mystery",
    title: mystery.title,
  },
].filter(Boolean);

    if (publishedItems.length > 0) {
      console.log(
        `Play Zone: ${publishedItems.length} content item(s) published.`
      );

      await sendPublicationAlert(publishedItems, today);
    }

  } catch (error) {
    console.error("Play Zone scheduler error:", error);
  } finally {
    isPublishing = false;
  }
};

// ==========================================
// START SCHEDULER
// ==========================================

const startPlayZoneScheduler = () => {
  publishScheduledContent();

  cron.schedule(
    "* * * * *",
    () => {
      publishScheduledContent();
    },
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log("Play Zone scheduler started (Asia/Kolkata).");
};

module.exports = {
  startPlayZoneScheduler,
  publishScheduledContent,
};

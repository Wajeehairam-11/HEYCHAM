const cron = require("node-cron");
const crypto = require("crypto");

const DailySmile = require("../models/DailySmile");
const DailySmileState = require("../models/DailySmileState");
const AdminEvent = require("../models/AdminEvent");

const { sendAdminAlert } = require("./adminEmailService");

const DISPLAY_DURATION = 24 * 60 * 60 * 1000;
const LOCK_DURATION = 30 * 1000;

const notifyDailySmilePublication = async (smile, now) => {
  const eventKey = `daily-smile-publication:${smile._id}`;

  try {
    let event = await AdminEvent.findOne({ eventKey });

    if (event?.status === "sent") return;

    if (!event) {
      try {
        event = await AdminEvent.create({
          eventKey,
          eventType: "daily_smile_publication",
          subject: "New Daily Smile Published",
          eventName: "Daily Smile Content Activated",
          message: `
A new Daily Smile has become active on HEYCHAM.

Title: ${smile.title}
Category: ${smile.category || "Not specified"}

Publication Time: ${now.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })} IST

Display Until: ${smile.displayUntil.toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          })} IST
          `,
          status: "pending",
          attempts: 0,
          nextRetryAt: new Date(),
        });
      } catch (error) {
        if (error.code !== 11000) throw error;

        event = await AdminEvent.findOne({ eventKey });
        if (!event || event.status === "sent") return;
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
    } else {
      event.status = "failed";
      event.lastError = String(
        result.message || "Daily Smile email failed."
      ).slice(0, 1000);

      event.nextRetryAt = new Date(Date.now() + 5 * 60 * 1000);
    }
await event.save();
   
  } catch (error) {
    console.error("Daily Smile admin notification error:", error);
  }
};

const rotateDailySmile = async () => {
  const now = new Date();
  let lockToken = null;

  try {
    const launchDate = process.env.DAILY_SMILE_LAUNCH_DATE;

    if (
      !launchDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(launchDate)
    ) {
      throw new Error("Invalid DAILY_SMILE_LAUNCH_DATE. Use YYYY-MM-DD.");
    }

    const parsedDate = new Date(`${launchDate}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== launchDate
    ) {
      throw new Error("DAILY_SMILE_LAUNCH_DATE is not a valid calendar date.");
    }

    const indiaToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(now);

    if (indiaToday < launchDate) {
      console.log(`Daily Smile waiting for launch: ${launchDate}`);
      return;
    }

    lockToken = crypto.randomUUID();

    await DailySmileState.updateOne(
      { key: "global" },
      { $setOnInsert: { key: "global" } },
      { upsert: true }
    );

    const state = await DailySmileState.findOneAndUpdate(
      {
        key: "global",
        $or: [
          { lockUntil: { $exists: false } },
          { lockUntil: null },
          { lockUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          lockUntil: new Date(now.getTime() + LOCK_DURATION),
          lockToken,
        },
      },
      { returnDocument: "after" }
    );

    if (!state) return;

    if (
      state.currentSmile &&
      state.displayUntil &&
      state.displayUntil > now
    ) {
      await DailySmileState.updateOne(
        { key: "global", lockToken },
        { $unset: { lockUntil: 1, lockToken: 1 } }
      );
      return;
    }

    const nextSmile = await DailySmile.findOneAndUpdate(
      {
        isPublished: true,
        displayedAt: null,
        publishAt: { $lte: now },
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: now } },
        ],
      },
      {
        $set: {
          displayedAt: now,
          displayUntil: new Date(now.getTime() + DISPLAY_DURATION),
        },
      },
      {
        returnDocument: "after",
        sort: { createdAt: 1 },
      }
    );

    if (nextSmile) {
      await DailySmileState.updateOne(
        { key: "global", lockToken },
        {
          $set: {
            currentSmile: nextSmile._id,
            displayUntil: nextSmile.displayUntil,
          },
          $unset: { lockUntil: 1, lockToken: 1 },
        }
      );

      console.log("Daily Smile activated:", nextSmile.title);
      await notifyDailySmilePublication(nextSmile, now);
    } else {
      await DailySmileState.updateOne(
        { key: "global", lockToken },
        {
          $set: {
            currentSmile: null,
            displayUntil: null,
          },
          $unset: { lockUntil: 1, lockToken: 1 },
        }
      );

      console.log("Daily Smile: No unused content available.");
    }
  } catch (error) {
    console.error("Daily Smile Scheduler Error:", error);

    if (lockToken) {
      await DailySmileState.updateOne(
        { key: "global", lockToken },
        { $unset: { lockUntil: 1, lockToken: 1 } }
      ).catch(() => {});
    }
  }
};

const startDailySmileScheduler = () => {
  rotateDailySmile();

  cron.schedule("* * * * *", rotateDailySmile, {
    timezone: "Asia/Kolkata",
  });

  console.log("Daily Smile Scheduler started.");
};

module.exports = {
  startDailySmileScheduler,
};

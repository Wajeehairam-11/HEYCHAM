const mongoose = require("mongoose");

const AdminEvent = require("../models/AdminEvent");
const {
  sendAdminAlert,
} = require("../services/adminEmailService");

let databaseWasDisconnected = false;
let alertInProgress = false;
let currentOutageId = null;

// DIRECT EMAIL ALERT
// Used when MongoDB is unavailable.
const sendDirectDatabaseAlert = async ({
  subject,
  eventName,
  message,
}) => {
  try {
    const result = await sendAdminAlert({
      subject,
      eventName,
      message,
    });

    if (result.success) {
      console.log("Database admin alert email sent.");
    } else {
      console.error(
        "Database admin alert email failed:",
        result.message
      );
    }
  } catch (error) {
    console.error(
      "Direct database alert error:",
      error.message
    );
  }
};

// DATABASE RECOVERY NOTIFICATION
// Database is connected, so AdminEvent can be saved.
const notifyDatabaseRecovery = async ({
  eventKey,
  eventType,
  subject,
  eventName,
  message,
}) => {
  try {
    let event = await AdminEvent.findOne({ eventKey });

    if (event?.status === "sent") return;

    if (!event) {
      event = await AdminEvent.create({
        eventKey,
        eventType,
        subject,
        eventName,
        message,
        status: "pending",
        attempts: 0,
        nextRetryAt: new Date(),
      });
    }

    event.attempts += 1;

    const result = await sendAdminAlert({
      subject,
      eventName,
      message,
    });

    if (result.success) {
      event.status = "sent";
      event.sentAt = new Date();
      event.lastError = null;
    } else {
      event.status = "failed";
      event.lastError = String(
        result.message || "Email delivery failed."
      ).slice(0, 1000);

      event.nextRetryAt = new Date(
        Date.now() + 5 * 60 * 1000
      );
    }

    await event.save();
  } catch (error) {
    console.error(
      "Database recovery notification error:",
      error.message
    );
  }
};

// DATABASE DISCONNECTION
mongoose.connection.on("disconnected", async () => {
  console.error("MongoDB connection lost.");

  if (databaseWasDisconnected) return;

  databaseWasDisconnected = true;
  currentOutageId = new Date().toISOString();

  if (alertInProgress) return;

  alertInProgress = true;

  try {
    // Do not use AdminEvent here.
    // MongoDB is disconnected.
    await sendDirectDatabaseAlert({
      subject: "MongoDB Connection Lost",
      eventName: "Database Disconnection Alert",
      message: `
HEYCHAM database connection has been lost.

Please check MongoDB Atlas and backend connectivity.

Outage detected at:
${currentOutageId}
      `,
    });
  } finally {
    alertInProgress = false;
  }
});

// DATABASE RECOVERY
mongoose.connection.on("reconnected", async () => {
  console.log("MongoDB connection restored.");

  if (!databaseWasDisconnected) return;

  const outageId = currentOutageId;

  databaseWasDisconnected = false;
  currentOutageId = null;

  await notifyDatabaseRecovery({
    eventKey: `database-recovered:${outageId}`,
    eventType: "database_recovery",
    subject: "MongoDB Connection Restored",
    eventName: "Database Recovery",
    message: `
HEYCHAM successfully reconnected to MongoDB.

Database operations can resume.

Recovery time:
${new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    })} IST
    `,
  });
});

// INITIAL DATABASE CONNECTION
const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not configured.");
    }

    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("MongoDB Connected Successfully!");
    console.log("Database:", mongoose.connection.name);

  } catch (error) {
    console.error(
      "MongoDB Connection Failed:",
      error.message
    );

    // Database is unavailable.
    // Send email directly instead of saving AdminEvent.
    await sendDirectDatabaseAlert({
      subject: "MongoDB Startup Connection Failed",
      eventName: "Database Startup Failure",
      message: `
HEYCHAM could not establish its initial MongoDB connection.

Error:
${error.message}

Please check MongoDB Atlas and MONGO_URI configuration.
      `,
    });

    process.exit(1);
  }
};

module.exports = connectDB;
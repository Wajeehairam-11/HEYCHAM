// Nodemon restart test
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const connectDB = require("./config/db");
const User = require("./models/User");
const AdminEvent = require("./models/AdminEvent");
const ServerState = require("./models/ServerState");
const Conversation = require("./models/Conversation");
const Call = require("./models/Call");
const Message = require("./models/Message");
const {
  createNotification,
} = require("./services/notificationService");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const chatRoutes = require("./routes/chatRoutes");
const callRoutes = require("./routes/callRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const pushRoutes = require("./routes/pushRoutes");
const gameRoutes = require("./routes/gameRoutes");
const playZoneRoutes = require("./routes/playZoneRoutes");
const knowspaceRoutes = require("./routes/knowspaceRoutes");
const mindGamesRoutes = require("./routes/mindGamesRoutes");
const dailySmileRoutes = require("./routes/dailySmileRoutes");
const adminContentRoutes = require("./routes/adminContentRoutes");
const storyRoutes = require("./routes/storyRoutes");
const adminEventRoutes = require("./routes/adminEventRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const cookieParser = require("cookie-parser");
const {
  startAdminEmailRetryScheduler,
} = require("./services/adminEmailRetryScheduler");

const {
  startAccountDeletionScheduler,
} = require("./services/accountDeletionScheduler");

const { sendAdminAlert } = require("./services/adminEmailService");

const {
  startDailySmileScheduler,
} = require("./services/dailySmileScheduler");

const {
  startPlayZoneScheduler,
} = require("./services/playZoneScheduler");

const {
  startAdminReportScheduler,
} = require("./services/adminReportScheduler");

const {
  deliverPendingMessages,
} = require("./controllers/chatController");

const app = express();
app.set("trust proxy", 1);
const server = http.createServer(app);

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://192.168.31.227:5174",
  "https://heycham.vercel.app",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(helmet());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(cookieParser());

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 20 : 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Please try again later.",
  },
});

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true,
  },
});

app.set("io", io);

const onlineUsers = new Map();
io.onlineUsers = onlineUsers;

// Track unanswered call timers.
const callTimers = new Map();

const emitToUser = (userId, event, payload) => {
  io.to(`user:${userId.toString()}`).emit(event, payload);
};

const acknowledge = (callback, result) => {
  if (typeof callback === "function") {
    callback(result);
  }
};

const getCallForParticipant = async (callId, userId) => {
  if (!callId) return null;

  const call = await Call.findById(callId);

  if (!call) return null;

  const isParticipant =
    call.caller.toString() === userId ||
    call.receiver.toString() === userId;

  if (!isParticipant) return null;

  return call;
};

// Notify conversation partners about presence changes.
const broadcastPresence = async (userId, isOnline) => {
  try {
    const user = await User.findById(userId)
      .select("settings.activityStatus")
      .lean();

    const activityEnabled =
      user?.settings?.activityStatus !== false;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .select("participants")
      .lean();

    const contacts = new Set();

    conversations.forEach((conversation) => {
      conversation.participants.forEach((participantId) => {
        const id = participantId.toString();

        if (id !== userId.toString()) {
          contacts.add(id);
        }
      });
    });

    contacts.forEach((contactId) => {
      emitToUser(contactId, "user_status", {
        userId: userId.toString(),
        isVisible: activityEnabled,
        isOnline: activityEnabled ? isOnline : null,
        lastSeen: activityEnabled && !isOnline
          ? new Date()
          : null,
      });
    });
  } catch (error) {
    console.error("Presence update:", error);
  }
};

// SOCKET AUTHENTICATION
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required."));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.id) {
      return next(new Error("Invalid authentication token."));
    }

    const user = await User.findById(decoded.id)
  .select("_id isActive");

if (!user || user.isActive === false) {
  return next(new Error("Account unavailable."));
}
    socket.userId = user._id.toString();

    next();
  } catch (error) {
    next(new Error("Invalid authentication token."));
  }
});

// SOCKET CONNECTION
io.on("connection", async (socket) => {
  const userId = socket.userId;
  const wasOnline = onlineUsers.has(userId);

  const socketSet = onlineUsers.get(userId) || new Set();

  socketSet.add(socket.id);
  onlineUsers.set(userId, socketSet);

  socket.join(`user:${userId}`);

  console.log("User connected:", userId);

  if (!wasOnline) {
    await User.updateOne(
      { _id: userId },
      { $set: { lastSeen: new Date() } }
    );

    broadcastPresence(userId, true);
  }

  deliverPendingMessages(userId, io);

 // TYPING INDICATOR
socket.on("typing", async ({ conversationId, isTyping } = {}) => {
  try {
    if (!conversationId || typeof isTyping !== "boolean") return;

    // Check sender's privacy preference.
    const user = await User.findById(userId)
      .select("settings.typingIndicator")
      .lean();

    const typingEnabled =
      user?.settings?.typingIndicator !== false;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    }).select("participants");

    if (!conversation) return;

    const receiverIds = conversation.participants
      .map((participant) => participant.toString())
      .filter((id) => id !== userId);

    if (!receiverIds.length) return;

    // If disabled, never broadcast typing=true.
    // Send false to clear any previously visible typing state.
    receiverIds.forEach((receiverId) => {
      emitToUser(receiverId, "typing_status", {
        conversationId,
        userId,
        isTyping: typingEnabled ? isTyping : false,
      });
    });
  } catch (error) {
    console.error("Typing event:", error);
  }
});

  // INITIATE VOICE / VIDEO CALL
  socket.on("call:initiate", async (payload = {}, callback) => {
    try {
      const { conversationId, type } = payload;

      if (
        !conversationId ||
        !["voice", "video"].includes(type)
      ) {
        return acknowledge(callback, {
          success: false,
          message: "Invalid call details.",
        });
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
      }).select("participants");

      if (!conversation) {
        return acknowledge(callback, {
          success: false,
          message: "Conversation not found.",
        });
      }

      const receiver = conversation.participants.find(
        (participant) => participant.toString() !== userId
      );

      if (!receiver) {
        return acknowledge(callback, {
          success: false,
          message: "Receiver not found.",
        });
      }

      const receiverId = receiver.toString();

      // Prevent overlapping calls involving either participant.
      const existingCall = await Call.findOne({
        status: { $in: ["ringing", "accepted"] },
        $or: [
          { caller: userId },
          { receiver: userId },
          { caller: receiverId },
          { receiver: receiverId },
        ],
      });

      if (existingCall) {
        return acknowledge(callback, {
          success: false,
          message: "One of the users is already on a call.",
        });
      }

      const call = await Call.create({
        conversation: conversation._id,
        caller: userId,
        receiver: receiverId,
        type,
        status: "ringing",
      });

      const caller = await User.findById(userId)
        .select("username fullName avatar")
        .lean();

      const incomingPayload = {
        callId: call._id.toString(),
        conversationId: conversation._id.toString(),
        caller: {
          _id: userId,
          username: caller?.username || "",
          fullName: caller?.fullName || "",
          avatar: caller?.avatar || "",
        },
        receiverId,
        type,
        status: "ringing",
        createdAt: call.createdAt,
      };

      emitToUser(receiverId, "call:incoming", incomingPayload);

      acknowledge(callback, {
        success: true,
        call: incomingPayload,
      });

     // Mark unanswered calls as missed after 45 seconds.
const timer = setTimeout(async () => {
  try {
    const updatedCall = await Call.findOneAndUpdate(
      {
        _id: call._id,
        status: "ringing",
      },
      {
        $set: {
          status: "missed",
          endedAt: new Date(),
        },
      },
      { new: true }
    );

    // Stop if the call was accepted, rejected, or cancelled.
    if (!updatedCall) return;

    // Save missed-call activity permanently in MongoDB.
    const missedActivity = await Message.create({
      conversation: conversation._id,
      sender: userId,
      receiver: receiverId,
      messageType: "missed_call",
      text: "",
      callActivity: {
        callId: updatedCall._id,
        callType: type,
        status: "missed",
      },
      isRead: true,
    });

    // Update conversation's latest activity.
await Conversation.findByIdAndUpdate(conversation._id, {
  $set: {
    lastMessage: missedActivity._id,
    lastMessageAt: missedActivity.createdAt,
  },
});

    const populatedActivity = await Message.findById(missedActivity._id)
      .populate("sender", "username fullName avatar")
      .populate("receiver", "username fullName avatar")
      .lean();

    const missedPayload = {
      callId: updatedCall._id.toString(),
      conversationId: conversation._id.toString(),
      status: "missed",
      type,
      activity: populatedActivity,
    };

   // Notify both participants through Socket.IO.
emitToUser(userId, "call:missed", missedPayload);
emitToUser(receiverId, "call:missed", missedPayload);

// Send actual phone/browser push notification to receiver.
try {
  const callerName =
    caller?.fullName ||
    caller?.username ||
    "Someone";

  await createNotification({
    recipient: receiverId,
    sender: userId,
    type: "missed_call",
    title: type === "video" ? "Missed Video Call" : "Missed Voice Call",
    message: `${callerName} tried calling you.`,
    relatedId: updatedCall._id,
    navigation: {
      page: "chats",
      conversationId: conversation._id.toString(),
    },
    io,
  });
} catch (notificationError) {
  console.error(
    "Missed call push notification:",
    notificationError
  );
}

  } catch (error) {
    console.error("Missed call update:", error);
  } finally {
    callTimers.delete(call._id.toString());
  }
}, 45000);

callTimers.set(call._id.toString(), timer);
    } catch (error) {
      console.error("Call initiation:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to initiate call.",
      });
    }
  });

  // ACCEPT CALL
  socket.on("call:accept", async ({ callId } = {}, callback) => {
    try {
      const call = await getCallForParticipant(callId, userId);

      if (!call || call.receiver.toString() !== userId) {
        return acknowledge(callback, {
          success: false,
          message: "Call not found or unauthorized.",
        });
      }

      if (call.status !== "ringing") {
        return acknowledge(callback, {
          success: false,
          message: "This call is no longer available.",
        });
      }

      call.status = "accepted";
      call.answeredAt = new Date();

      await call.save();

      const timer = callTimers.get(callId);

      if (timer) clearTimeout(timer);
      callTimers.delete(callId);

      const acceptedPayload = {
        callId: call._id.toString(),
        conversationId: call.conversation.toString(),
        status: "accepted",
        type: call.type,
      };

      emitToUser(call.caller, "call:accepted", acceptedPayload);

      acknowledge(callback, {
        success: true,
        call: acceptedPayload,
      });
    } catch (error) {
      console.error("Call acceptance:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to accept call.",
      });
    }
  });

  // REJECT CALL
  socket.on("call:reject", async ({ callId } = {}, callback) => {
    try {
      const call = await getCallForParticipant(callId, userId);

      if (!call || call.receiver.toString() !== userId) {
        return acknowledge(callback, {
          success: false,
          message: "Call not found or unauthorized.",
        });
      }

      if (call.status !== "ringing") {
        return acknowledge(callback, {
          success: false,
          message: "Call is no longer ringing.",
        });
      }

      call.status = "rejected";
      call.endedAt = new Date();
      call.endedBy = userId;

      await call.save();

      const timer = callTimers.get(callId);

      if (timer) clearTimeout(timer);
      callTimers.delete(callId);

      const rejectedPayload = {
        callId: call._id.toString(),
        conversationId: call.conversation.toString(),
        status: "rejected",
        type: call.type,
        endedBy: userId,
      };

      emitToUser(call.caller, "call:rejected", rejectedPayload);

      acknowledge(callback, {
        success: true,
        call: rejectedPayload,
      });
    } catch (error) {
      console.error("Call rejection:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to reject call.",
      });
    }
  });

  // WEBRTC OFFER
  socket.on("call:offer", async ({ callId, offer } = {}, callback) => {
    try {
      if (!offer) {
        return acknowledge(callback, {
          success: false,
          message: "Offer is required.",
        });
      }

      const call = await getCallForParticipant(callId, userId);

      if (!call || call.status !== "accepted") {
        return acknowledge(callback, {
          success: false,
          message: "Active call not found.",
        });
      }

      const receiverId =
        call.caller.toString() === userId
          ? call.receiver.toString()
          : call.caller.toString();

      emitToUser(receiverId, "call:offer", {
        callId,
        offer,
        senderId: userId,
      });

      acknowledge(callback, { success: true });
    } catch (error) {
      console.error("WebRTC offer:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to send offer.",
      });
    }
  });

  // WEBRTC ANSWER
  socket.on("call:answer", async ({ callId, answer } = {}, callback) => {
    try {
      if (!answer) {
        return acknowledge(callback, {
          success: false,
          message: "Answer is required.",
        });
      }

      const call = await getCallForParticipant(callId, userId);

      if (!call || call.status !== "accepted") {
        return acknowledge(callback, {
          success: false,
          message: "Active call not found.",
        });
      }

      const receiverId =
        call.caller.toString() === userId
          ? call.receiver.toString()
          : call.caller.toString();

      emitToUser(receiverId, "call:answer", {
        callId,
        answer,
        senderId: userId,
      });

      acknowledge(callback, { success: true });
    } catch (error) {
      console.error("WebRTC answer:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to send answer.",
      });
    }
  });

  // WEBRTC ICE CANDIDATE
  socket.on(
    "call:ice-candidate",
    async ({ callId, candidate } = {}, callback) => {
      try {
        if (!candidate) {
          return acknowledge(callback, {
            success: false,
            message: "ICE candidate is required.",
          });
        }

        const call = await getCallForParticipant(callId, userId);

        if (!call || call.status !== "accepted") {
          return acknowledge(callback, {
            success: false,
            message: "Active call not found.",
          });
        }

        const receiverId =
          call.caller.toString() === userId
            ? call.receiver.toString()
            : call.caller.toString();

        emitToUser(receiverId, "call:ice-candidate", {
          callId,
          candidate,
          senderId: userId,
        });

        acknowledge(callback, { success: true });
      } catch (error) {
        console.error("ICE candidate:", error);

        acknowledge(callback, {
          success: false,
          message: "Unable to send ICE candidate.",
        });
      }
    }
  );

  // END / CANCEL CALL
  socket.on("call:end", async ({ callId } = {}, callback) => {
    try {
      const call = await getCallForParticipant(callId, userId);

      if (!call) {
        return acknowledge(callback, {
          success: false,
          message: "Call not found or unauthorized.",
        });
      }

      if (!["ringing", "accepted"].includes(call.status)) {
        return acknowledge(callback, {
          success: false,
          message: "Call has already ended.",
        });
      }

      const wasAccepted = call.status === "accepted";

      call.status = wasAccepted ? "ended" : "cancelled";
      call.endedAt = new Date();
      call.endedBy = userId;

      if (call.answeredAt) {
        call.duration = Math.max(
          0,
          Math.floor(
            (call.endedAt.getTime() - call.answeredAt.getTime()) / 1000
          )
        );
      }

      await call.save();

      const timer = callTimers.get(callId);

      if (timer) clearTimeout(timer);
      callTimers.delete(callId);

      const otherUserId =
        call.caller.toString() === userId
          ? call.receiver.toString()
          : call.caller.toString();

      const endedPayload = {
        callId: call._id.toString(),
        conversationId: call.conversation.toString(),
        status: call.status,
        type: call.type,
        duration: call.duration,
        endedBy: userId,
      };

      emitToUser(otherUserId, "call:ended", endedPayload);

      acknowledge(callback, {
        success: true,
        call: endedPayload,
      });
    } catch (error) {
      console.error("Call ending:", error);

      acknowledge(callback, {
        success: false,
        message: "Unable to end call.",
      });
    }
  });

  // DISCONNECT
  socket.on("disconnect", async () => {
    const currentSockets = onlineUsers.get(userId);

    if (!currentSockets) return;

    currentSockets.delete(socket.id);

    if (currentSockets.size > 0) return;

    onlineUsers.delete(userId);

    const lastSeen = new Date();

    await User.updateOne(
      { _id: userId },
      { $set: { lastSeen } }
    );

    console.log("User disconnected:", userId);

    broadcastPresence(userId, false);
  });
});

// API ROUTES
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "HEYCHAM API is running!",
  });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/calls", callRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/games", gameRoutes);
app.use("/api/playzone", playZoneRoutes);
app.use("/api/knowspace", knowspaceRoutes);
app.use("/api/mind-games", mindGamesRoutes);
app.use("/api/daily-smile", dailySmileRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/admin/content", adminContentRoutes);
app.use("/api/stories", storyRoutes);
app.use("/api/admin-events", adminEventRoutes);
app.use("/api/feedback", feedbackRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

// GLOBAL BACKEND ERROR HANDLER
app.use((error, req, res, next) => {
  console.error("CRITICAL BACKEND ERROR:", error);

  const errorId = require("crypto").randomUUID();

  queueAdminNotification({
    eventKey: `critical-backend-error:${errorId}`,
    eventType: "critical_backend_error",
    subject: "Critical Backend Error",
    eventName: "HEYCHAM Backend Error Alert",
    message: `
An unexpected backend error occurred.

Method: ${req.method}
Route: ${req.originalUrl}
Error: ${error.message}
Time: ${new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    })} IST
    `,
  });

  if (res.headersSent) {
    return next(error);
  }

  return res.status(error.status || 500).json({
    success: false,
    message: "An unexpected server error occurred.",
  });
});

// DURABLE ADMIN NOTIFICATION
const queueAdminNotification = async ({
  eventKey,
  eventType,
  subject,
  eventName,
  message,
}) => {
  try {
    const event = await AdminEvent.findOneAndUpdate(
      { eventKey },
      {
        $setOnInsert: {
          eventKey,
          eventType,
          subject,
          eventName,
          message,
          status: "pending",
          attempts: 0,
          nextRetryAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    if (event.status === "sent") return;

    const result = await sendAdminAlert({
      subject,
      eventName,
      message,
    });

    if (result.success) {
      await AdminEvent.updateOne(
        { _id: event._id },
        {
          $set: {
            status: "sent",
            sentAt: new Date(),
            lastError: null,
          },
          $inc: { attempts: 1 },
        }
      );
    } else {
      await AdminEvent.updateOne(
        { _id: event._id },
        {
          $set: {
            status: "failed",
            lastError: result.message,
            nextRetryAt: new Date(Date.now() + 5 * 60 * 1000),
          },
          $inc: { attempts: 1 },
        }
      );
    }
  } catch (error) {
    console.error("Admin notification queue error:", error.message);

    // MongoDB unavailable: attempt direct email as fallback.
    await sendAdminAlert({
      subject,
      eventName,
      message,
    });
  }
};

const PORT = process.env.PORT || 5000;

// SERVER LIFECYCLE MANAGEMENT

let crashAlertSent = false;
let shuttingDown = false;

const markServerCrashed = async (error) => {
  try {
    await ServerState.findOneAndUpdate(
      { serviceKey: "heycham-backend" },
      {
        $set: {
          status: "crashed",
          lastCrashAt: new Date(),
          lastCrashMessage: error?.message || String(error),
        },
      },
      { upsert: true }
    );
  } catch (dbError) {
    console.error("Unable to save crash state:", dbError.message);
  }
};

// UNCAUGHT EXCEPTION
process.on("uncaughtException", async (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);

  if (crashAlertSent) return;
  crashAlertSent = true;

  const timeout = setTimeout(() => process.exit(1), 10000);

  try {
    await markServerCrashed(error);

    await queueAdminNotification({
      eventKey: `server-crash:${Date.now()}`,
      eventType: "server_crash",
      subject: "HEYCHAM Server Critical Crash",
      eventName: "Unexpected Server Crash",
      message: `
HEYCHAM encountered an uncaught exception.

Error: ${error.message}
Stack: ${error.stack || "Not available"}

The server process will now exit.
      `,
    });
  } finally {
    clearTimeout(timeout);
    process.exit(1);
  }
});

// UNHANDLED PROMISE REJECTION
process.on("unhandledRejection", async (reason) => {
  console.error("UNHANDLED PROMISE REJECTION:", reason);

  await queueAdminNotification({
    eventKey: `unhandled-rejection:${Date.now()}`,
    eventType: "unhandled_rejection",
    subject: "HEYCHAM Unhandled Promise Rejection",
    eventName: "Backend Promise Error",
    message: reason instanceof Error
      ? reason.stack || reason.message
      : String(reason),
  });
});

// GRACEFUL SHUTDOWN
const gracefulShutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`${signal} received. Shutting down HEYCHAM...`);

  try {
    await ServerState.findOneAndUpdate(
      { serviceKey: "heycham-backend" },
      {
        $set: {
          status: "stopped",
          lastStoppedAt: new Date(),
        },
      }
    );
  } catch (error) {
    console.error("Shutdown state update failed:", error.message);
  }

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10000).unref();
};

// GRACEFUL SHUTDOWN HANDLERS

process.on("SIGTERM", () => {
  gracefulShutdown("SIGTERM");
});

process.on("SIGINT", () => {
  gracefulShutdown("SIGINT");
});

// Nodemon development restart handler
process.on("SIGUSR2", () => {
  console.log("Nodemon restart detected.");
  gracefulShutdown("SIGUSR2");
});

// START SERVER
const startServer = async () => {
  try {
    await connectDB();

    // Detect unexpected server crash.
// Recovery email is only allowed in production.

const isProduction = process.env.NODE_ENV === "production";

const previousState = await ServerState.findOne({
  serviceKey: "heycham-backend",
});

if (
  isProduction &&
  previousState &&
  previousState.status === "crashed"
) {
  await queueAdminNotification({
    eventKey: `server-recovered:${previousState.lastCrashAt?.getTime() || Date.now()}`,
    eventType: "server_recovery",
    subject: "HEYCHAM Server Recovered",
    eventName: "Server Recovery Notification",
    message: `
HEYCHAM backend has recovered after an unexpected crash.

Previous status: ${previousState.status}
Crash time: ${previousState.lastCrashAt || "Unknown"}

Recovery time: ${new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
    })} IST

The backend is running again.
`,
  });
}

    await ServerState.findOneAndUpdate(
      { serviceKey: "heycham-backend" },
      {
        $set: {
          status: "running",
          lastStartedAt: new Date(),
        },
      },
      { upsert: true }
    );

    startPlayZoneScheduler();
startDailySmileScheduler();
startAdminReportScheduler();
startAdminEmailRetryScheduler();
startAccountDeletionScheduler();

    server.listen(PORT, () => {
      console.log(`HEYCHAM Server running on port ${PORT}`);
      console.log("HEYCHAM backend is accepting connections.");
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
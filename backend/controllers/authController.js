const User = require("../models/User");
const AdminEvent = require("../models/AdminEvent");
const FailedLoginAttempt = require("../models/FailedLoginAttempt");
const RefreshSession = require("../models/RefreshSession");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const DELETION_RECOVERY_DAYS = 30;

const {
  sendAdminAlert,
  sendPasswordResetOtp,
} = require("../services/adminEmailService");


// FAILED LOGIN TRACKING
const LOGIN_WINDOW = 15 * 60 * 1000;
const LOGIN_ALERT_THRESHOLD = 5;

const trackFailedLogin = async (username) => {
  const now = new Date();
  const normalizedUsername = username.trim().toLowerCase();

  try {
    let record = await FailedLoginAttempt.findOne({
      email: normalizedUsername,
    });

    if (!record) {
      try {
        record = await FailedLoginAttempt.create({
          email: normalizedUsername,
          count: 1,
          windowStartedAt: now,
          lastAttemptAt: now,
          alerted: false,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;

        record = await FailedLoginAttempt.findOne({
          email: normalizedUsername,
        });
      }
    } else {
      const windowExpired =
        now.getTime() -
          new Date(record.windowStartedAt).getTime() >
        LOGIN_WINDOW;

      if (windowExpired) {
        record.count = 1;
        record.windowStartedAt = now;
        record.alerted = false;
      } else {
        record.count += 1;
      }

      record.lastAttemptAt = now;
      await record.save();
    }

    if (
      record &&
      record.count >= LOGIN_ALERT_THRESHOLD &&
      !record.alerted
    ) {
      record.alerted = true;
      await record.save();

      await notifyAdmin({
        eventKey: `suspicious-login:${normalizedUsername}:${record.windowStartedAt.getTime()}`,
        eventType: "suspicious_login_activity",
        subject: "Suspicious Login Activity",
        eventName: "Repeated Failed Login Attempts",
        message: `
Repeated failed login attempts were detected.

Username: @${normalizedUsername}
Failed attempts: ${record.count}
Monitoring window: 15 minutes.

Please review the account security.
        `,
      });
    }
  } catch (error) {
    console.error("Failed login tracking error:", error);
  }
};


// REUSABLE ADMIN NOTIFICATION WITH RETRY SUPPORT
const notifyAdmin = async ({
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
      try {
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
      } catch (error) {
        if (error.code !== 11000) throw error;

        event = await AdminEvent.findOne({ eventKey });

        if (!event || event.status === "sent") return;
      }
    }

    event.attempts += 1;
    event.status = "pending";
    event.subject = subject;
    event.eventName = eventName;
    event.message = message;

    await event.save();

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

      event.nextRetryAt = new Date(Date.now() + 5 * 60 * 1000);
    }

    await event.save();
  } catch (error) {
    console.error("Admin notification error:", error.message);
  }
};

// GENERATE SHORT-LIVED ACCESS TOKEN
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
};

// GENERATE REFRESH TOKEN
const generateRefreshToken = () => {
  return crypto.randomBytes(64).toString("hex");
};

// HASH REFRESH TOKEN BEFORE DATABASE STORAGE
const hashRefreshToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

// REFRESH SESSION CONFIGURATION
const REFRESH_TOKEN_COOKIE = "heycham_refresh";
const REFRESH_SESSION_DAYS = 30;

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api/auth",
  maxAge: REFRESH_SESSION_DAYS * 24 * 60 * 60 * 1000,
});

// REGISTER
exports.register = async (req, res) => {
  try {
    const { name, username, email, password } = req.body;

    if (!name || !username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    const normalizedName = name.trim();
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
      return res.status(400).json({
        success: false,
        message:
          "Username must be 3-20 characters using letters, numbers or underscores.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    // CHECK USERNAME UNIQUENESS
const existingUsername = await User.findOne({
  username: normalizedUsername,
});

if (existingUsername) {
  return res.status(409).json({
    success: false,
    message: "Username is already taken.",
  });
}

// MAXIMUM 4 ACCOUNTS PER EMAIL
const emailAccountCount = await User.countDocuments({
  email: normalizedEmail,
});

if (emailAccountCount >= 4) {
  return res.status(409).json({
    success: false,
    message: "This email has already been used for 4 HEYCHAM accounts.",
  });
}

    const user = await User.create({
      name: normalizedName,
      username: normalizedUsername,
      email: normalizedEmail,
      password,
    });

    const token = generateToken(user._id);

    // CREATE REFRESH SESSION
const refreshToken = generateRefreshToken();

const expiresAt = new Date(
  Date.now() +
    REFRESH_SESSION_DAYS * 24 * 60 * 60 * 1000
);

await RefreshSession.create({
  user: user._id,
  tokenHash: hashRefreshToken(refreshToken),
  familyId: crypto.randomBytes(16).toString("hex"),
  expiresAt,
  userAgent: req.headers["user-agent"] || "",
  lastUsedAt: new Date(),
});

// SET REFRESH TOKEN COOKIE
res.cookie(
  REFRESH_TOKEN_COOKIE,
  refreshToken,
  getRefreshCookieOptions()
);

    // NEW REGISTRATION ALERT
    await notifyAdmin({
      eventKey: `new-registration:${user._id}`,
      eventType: "new_user_registration",
      subject: "New User Registration",
      eventName: "New Member Joined HEYCHAM",
      message: `
A new user has successfully registered.

Name: ${user.name}
Username: @${user.username}
Email: ${user.email}

Registration Time: ${new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      })} IST
      `,
    });

    // USER MILESTONE ALERTS
    const userCount = await User.countDocuments();

    const milestones = [100, 500, 1000];

    if (milestones.includes(userCount)) {
      await notifyAdmin({
        eventKey: `user-milestone:${userCount}`,
        eventType: "user_growth_milestone",
        subject: `HEYCHAM Reached ${userCount} Users!`,
        eventName: "User Growth Milestone",
        message: `
Congratulations!

HEYCHAM has reached ${userCount} registered users.

Current registered user count: ${userCount}

Keep growing HEYCHAM!
        `,
      });
    }

    const userData = user.toJSON();

    return res.status(201).json({
      success: true,
      message: "HEYCHAM account created successfully!",
      token,
      user: userData,
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or username is already registered.",
      });
    }

    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create account.",
    });
  }
};

// LOGIN
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const normalizedUsername = username.trim().toLowerCase();

    const user = await User.findOne({
      username: normalizedUsername,
    }).select("+password");

    if (!user) {
      await trackFailedLogin(normalizedUsername);

      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      await trackFailedLogin(normalizedUsername);

      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    // RECOVER ACCOUNT DURING 30-DAY PERIOD
    if (user.deletionScheduledAt) {
      const now = new Date();
      const deletionDate = new Date(user.deletionScheduledAt);

      if (now >= deletionDate) {
        return res.status(401).json({
          success: false,
          message: "Your account recovery period has expired.",
        });
      }

      user.isActive = true;
      user.deletionRequestedAt = null;
      user.deletionScheduledAt = null;

      await user.save();

      // REVOKE ALL REFRESH SESSIONS
await RefreshSession.updateMany(
  {
    user: user._id,
    revokedAt: null,
  },
  {
    $set: { revokedAt: new Date() },
  }
);

    } else if (user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: "This account is unavailable.",
      });
    }

    // RESET FAILED LOGIN TRACKING
    await FailedLoginAttempt.findOneAndUpdate(
      { email: normalizedUsername },
      {
        $set: {
          count: 0,
          windowStartedAt: new Date(),
          lastAttemptAt: new Date(),
          alerted: false,
        },
      }
    );

    await User.updateOne(
      { _id: user._id },
      { $set: { lastSeen: new Date() } }
    );

    // GENERATE ACCESS TOKEN
    const token = generateToken(user._id);

    // GENERATE REFRESH SESSION
    const refreshToken = generateRefreshToken();

    const expiresAt = new Date(
      Date.now() +
        REFRESH_SESSION_DAYS * 24 * 60 * 60 * 1000
    );

    await RefreshSession.create({
      user: user._id,
      tokenHash: hashRefreshToken(refreshToken),
      familyId: crypto.randomBytes(16).toString("hex"),
      expiresAt,
      userAgent: req.headers["user-agent"] || "",
      lastUsedAt: new Date(),
    });

    // SET SECURE HTTP-ONLY COOKIE
    res.cookie(
      REFRESH_TOKEN_COOKIE,
      refreshToken,
      getRefreshCookieOptions()
    );

    const userData = user.toJSON();
    userData.name = userData.name || userData.fullName || "";

    return res.status(200).json({
      success: true,
      message: "Welcome back to HEYCHAM!",
      token,
      user: userData,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to login.",
    });
  }
};

// REFRESH ACCESS TOKEN
exports.refreshSession = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh session not found.",
      });
    }

    const tokenHash = hashRefreshToken(refreshToken);

    const session = await RefreshSession.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      res.clearCookie(
        REFRESH_TOKEN_COOKIE,
        getRefreshCookieOptions()
      );

      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    const user = await User.findById(session.user);

    if (!user || user.isActive === false) {
      session.revokedAt = new Date();
      await session.save();

      res.clearCookie(
        REFRESH_TOKEN_COOKIE,
        getRefreshCookieOptions()
      );

      return res.status(401).json({
        success: false,
        message: "Account unavailable.",
      });
    }

    // ROTATE REFRESH TOKEN
    const newRefreshToken = generateRefreshToken();

    session.tokenHash = hashRefreshToken(newRefreshToken);
    session.expiresAt = new Date(
      Date.now() +
        REFRESH_SESSION_DAYS * 24 * 60 * 60 * 1000
    );
    session.lastUsedAt = new Date();

    await session.save();

    res.cookie(
      REFRESH_TOKEN_COOKIE,
      newRefreshToken,
      getRefreshCookieOptions()
    );

    return res.status(200).json({
      success: true,
      token: generateToken(user._id),
    });

  } catch (error) {
    console.error("Refresh session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to refresh session.",
    });
  }
};

// LOGOUT AND REVOKE REFRESH SESSION
exports.logout = async (req, res) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (refreshToken) {
      await RefreshSession.findOneAndUpdate(
        {
          tokenHash: hashRefreshToken(refreshToken),
          revokedAt: null,
        },
        {
          $set: { revokedAt: new Date() },
        }
      );
    }

    res.clearCookie(
      REFRESH_TOKEN_COOKIE,
      getRefreshCookieOptions()
    );

    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to logout.",
    });
  }
};


// GET CURRENT USER
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user || user.isActive === false) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const userData = user.toJSON();
    userData.name = userData.name || userData.fullName || "";

    return res.status(200).json({
      success: true,
      user: userData,
    });

  } catch (error) {
    console.error("Get current user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch account.",
    });
  }
};

// CHANGE PASSWORD
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All password fields are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 characters.",
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match.",
      });
    }

    const user = await User.findById(req.user.id).select("+password");

    if (!user || user.isActive === false) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    user.password = newPassword;
    await user.save();

    // REVOKE ALL EXISTING REFRESH SESSIONS
await RefreshSession.updateMany(
  {
    user: user._id,
    revokedAt: null,
  },
  {
    $set: { revokedAt: new Date() },
  }
);

    return res.status(200).json({
      success: true,
      message: "Password changed successfully!",
    });

  } catch (error) {
    console.error("Change password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change password.",
    });
  }
};

// REQUEST ACCOUNT DELETION
exports.requestAccountDeletion = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Password is required to delete your account.",
      });
    }

    const user = await User.findById(req.user.id)
      .select("+password");

    if (!user || user.isActive === false) {
      return res.status(404).json({
        success: false,
        message: "Account not found or unavailable.",
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Incorrect password.",
      });
    }

    const now = new Date();

    const deletionDate = new Date(
      now.getTime() +
      DELETION_RECOVERY_DAYS * 24 * 60 * 60 * 1000
    );

    user.deletionRequestedAt = now;
    user.deletionScheduledAt = deletionDate;
    user.isActive = false;

    await user.save();

    // DISCONNECT ALL ACTIVE USER SOCKETS
const io = req.app.get("io");

if (io) {
  const userId = user._id.toString();
  const sockets = io.onlineUsers?.get(userId);

  if (sockets) {
    for (const socketId of sockets) {
      const socket = io.sockets.sockets.get(socketId);

      if (socket) {
        socket.emit("account_deactivated");
        socket.disconnect(true);
      }
    }

    io.onlineUsers.delete(userId);
  }
}

    return res.status(200).json({
      success: true,
      message:
        "Your account has been deactivated. You can recover it within 30 days by logging in again.",
      recoveryDeadline: deletionDate,
    });

  } catch (error) {
    console.error("Account deletion request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process account deletion.",
    });
  }
};

// REQUEST PASSWORD RESET OTP
exports.requestPasswordResetOtp = async (req, res) => {
  try {
    const { username, email } = req.body;

    if (!username || !email) {
      return res.status(400).json({
        success: false,
        message: "Username and email are required.",
      });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      username: normalizedUsername,
      email: normalizedEmail,
      isActive: { $ne: false },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No matching account found. Check your username and email.",
      });
    }

    const now = new Date();

    if (
      user.passwordResetOtpRequestedAt &&
      now.getTime() -
        new Date(user.passwordResetOtpRequestedAt).getTime() <
        60 * 1000
    ) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    user.passwordResetOtpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    user.passwordResetOtpExpires = new Date(
      now.getTime() + 10 * 60 * 1000
    );

    user.passwordResetOtpRequestedAt = now;

    await user.save();

    try {
      await sendPasswordResetOtp({
        to: normalizedEmail,
        otp,
      });
    } catch (emailError) {
      user.passwordResetOtpHash = null;
      user.passwordResetOtpExpires = null;
      user.passwordResetOtpRequestedAt = null;
      await user.save();

      throw emailError;
    }

    return res.status(200).json({
      success: true,
      message: "Password reset OTP sent to your registered email.",
    });
  } catch (error) {
    console.error("Password reset OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send password reset OTP.",
    });
  }
};


// CONFIRM PASSWORD RESET
exports.confirmPasswordReset = async (req, res) => {
  try {
    const {
      username,
      email,
      otp,
      newPassword,
      confirmPassword,
    } = req.body;

    if (
      !username ||
      !email ||
      !otp ||
      !newPassword ||
      !confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit OTP.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      username: normalizedUsername,
      email: normalizedEmail,
    }).select(
      "+passwordResetOtpHash +passwordResetOtpExpires"
    );

    if (
      !user ||
      !user.passwordResetOtpHash ||
      !user.passwordResetOtpExpires ||
      new Date(user.passwordResetOtpExpires) < new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "OTP is invalid or expired. Request a new OTP.",
      });
    }

    const submittedOtpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    const storedHash = Buffer.from(
      user.passwordResetOtpHash,
      "hex"
    );

    const submittedHash = Buffer.from(
      submittedOtpHash,
      "hex"
    );

    if (
      storedHash.length !== submittedHash.length ||
      !crypto.timingSafeEqual(storedHash, submittedHash)
    ) {
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    user.password = newPassword;
    user.passwordResetOtpHash = null;
    user.passwordResetOtpExpires = null;
    user.passwordResetOtpRequestedAt = null;

    await user.save();

    // REVOKE ALL EXISTING REFRESH SESSIONS
await RefreshSession.updateMany(
  {
    user: user._id,
    revokedAt: null,
  },
  {
    $set: { revokedAt: new Date() },
  }
);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please login.",
    });
  } catch (error) {
    console.error("Confirm password reset error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });
  }
};
const User = require("../models/User");

const playZoneAdminOnly = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

    if (!adminEmail) {
      return res.status(500).json({
        success: false,
        message: "Play Zone admin is not configured.",
      });
    }

    const user = await User.findById(req.user.id)
      .select("_id email isActive")
      .lean();

    if (
      !user ||
      !user.isActive ||
      user.email?.trim().toLowerCase() !== adminEmail
    ) {
      return res.status(403).json({
        success: false,
        message: "Play Zone admin access only.",
      });
    }

    next();
  } catch (error) {
    console.error("Play Zone admin authorization:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify admin access.",
    });
  }
};

module.exports = playZoneAdminOnly;
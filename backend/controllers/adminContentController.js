const mongoose = require("mongoose");
const AdminEvent = require("../models/AdminEvent");
const {
  sendAdminAlert,
} = require("../services/adminEmailService");

const {
  DailyQuiz,
  DailyRiddle,
  MysteryDay,
} = require("../models/PlayZoneContent");

const CONTENT_MODELS = {
  dailyQuiz: {
    Model: DailyQuiz,
    label: "Daily Quiz",
    type: "quiz",
  },
  dailyMystery: {
    Model: DailyRiddle,
    label: "Daily Riddle",
    type: "riddle",
  },
  sundayMystery: {
    Model: MysteryDay,
    label: "Sunday Master Mystery",
    type: "sunday",
  },
};

const getModel = (type) => CONTENT_MODELS[type];

const getStatus = (item, type, now = new Date()) => {
  if (item.expiresAt && new Date(item.expiresAt) <= now) {
    return "Expired";
  }

  if (type !== "dailyQuiz" && item.usedAt) {
    return "Used";
  }

  if (item.publishAt && new Date(item.publishAt) > now) {
    return "Scheduled";
  }

  if (item.isPublished) {
    return "Published";
  }

  return "Draft";
};

const getInventory = async (Model, type, now) => {
  const records = await Model.find({})
    .select("title question publishAt expiresAt isPublished usedAt")
    .lean();

  const inventory = {
    total: records.length,
    published: 0,
    upcoming: 0,
    used: 0,
    available: 0,
    expired: 0,
    draft: 0,
    nextPublishAt: null,
  };

  records.forEach((item) => {
    const status = getStatus(item, type, now);

    if (status === "Published") inventory.published++;
    if (status === "Scheduled") inventory.upcoming++;
    if (status === "Used") inventory.used++;
    if (status === "Expired") inventory.expired++;
    if (status === "Draft") inventory.draft++;

    if (
      status === "Draft" ||
      status === "Scheduled"
    ) {
      inventory.available++;
    }

    if (
      status === "Scheduled" &&
      (!inventory.nextPublishAt ||
        new Date(item.publishAt) < new Date(inventory.nextPublishAt))
    ) {
      inventory.nextPublishAt = item.publishAt;
    }
  });

  return {
    type,
    ...inventory,
    stockStatus:
      inventory.available === 0
        ? "out_of_stock"
        : inventory.available <= 5
        ? "low_stock"
        : "healthy",
  };
};

// DASHBOARD OVERVIEW
exports.getAdminContentOverview = async (req, res) => {
  try {
    const now = new Date();

    const [dailyQuiz, dailyMystery, sundayMystery] =
      await Promise.all([
        getInventory(DailyQuiz, "dailyQuiz", now),
        getInventory(DailyRiddle, "dailyMystery", now),
        getInventory(MysteryDay, "sundayMystery", now),
      ]);

    const items = [
      dailyQuiz,
      dailyMystery,
      sundayMystery,
    ];

    const totals = items.reduce(
      (acc, item) => {
        acc.total += item.total;
        acc.published += item.published;
        acc.upcoming += item.upcoming;
        acc.used += item.used;
        acc.available += item.available;
        acc.expired += item.expired;
        acc.draft += item.draft;

        return acc;
      },
      {
        total: 0,
        published: 0,
        upcoming: 0,
        used: 0,
        available: 0,
        expired: 0,
        draft: 0,
      }
    );

    return res.json({
      success: true,
      generatedAt: now,
      totals,
      items,
    });
  } catch (error) {
    console.error("Admin overview:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load Play Zone inventory.",
    });
  }
};

// GET CONTENT LIST
exports.getAdminContentList = async (req, res) => {
  try {
    const config = getModel(req.params.type);

    if (!config) {
      return res.status(400).json({
        success: false,
        message: "Invalid content type.",
      });
    }

    const { Model, label } = config;

    const records = await Model.find({})
      .sort({ publishAt: -1, createdAt: -1 })
      .lean();

    const now = new Date();

    const content = records.map((item) => ({
      ...item,
      contentType: req.params.type,
      contentLabel: label,
      status: getStatus(item, req.params.type, now),
    }));

    return res.json({
      success: true,
      count: content.length,
      content,
    });
  } catch (error) {
    console.error("Get admin content:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load content.",
    });
  }
};

// CREATE CONTENT
exports.createAdminContent = async (req, res) => {
  try {
    const config = getModel(req.params.type);

    if (!config) {
      return res.status(400).json({
        success: false,
        message: "Invalid content type.",
      });
    }

    const { Model } = config;

    const data = {
      ...req.body,
      isPublished: false,
      createdBy: req.user.id,
    };

    if (
      !data.publishAt ||
      !data.expiresAt ||
      new Date(data.expiresAt) <= new Date(data.publishAt)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid publish and expiry dates are required.",
      });
    }

    const content = new Model(data);

    await content.validate();
    await content.save();

    return res.status(201).json({
      success: true,
      message: "Content created successfully.",
      content,
    });
  } catch (error) {
    console.error("Create admin content:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to create content.",
    });
  }
};

// UPDATE CONTENT
exports.updateAdminContent = async (req, res) => {
  try {
    const config = getModel(req.params.type);

    if (!config) {
      return res.status(400).json({
        success: false,
        message: "Invalid content type.",
      });
    }

    const { Model } = config;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid content ID.",
      });
    }

    const content = await Model.findById(id);

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Content not found.",
      });
    }

    const updates = { ...req.body };

    // Reset automatic publication eligibility when rescheduling
if (updates.publishAt || updates.expiresAt) {
  updates.isPublished = false;
  updates.publishedForDate = null;
}

    delete updates._id;
    delete updates.createdBy;
    delete updates.createdAt;
    delete updates.updatedAt;

    const finalPublishAt = updates.publishAt
  ? new Date(updates.publishAt)
  : content.publishAt;

const finalExpiresAt = updates.expiresAt
  ? new Date(updates.expiresAt)
  : content.expiresAt;

if (
  !Number.isFinite(finalPublishAt.getTime()) ||
  !Number.isFinite(finalExpiresAt.getTime()) ||
  finalExpiresAt <= finalPublishAt
) {
  return res.status(400).json({
    success: false,
    message: "Expiry must be after publish date.",
  });
}
 
    Object.assign(content, updates);

    await content.validate();
    await content.save();

    return res.json({
      success: true,
      message: "Content updated successfully.",
      content,
    });
  } catch (error) {
    console.error("Update admin content:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to update content.",
    });
  }
};

// DELETE CONTENT
exports.deleteAdminContent = async (req, res) => {
  try {
    const config = getModel(req.params.type);

    if (!config) {
      return res.status(400).json({
        success: false,
        message: "Invalid content type.",
      });
    }

    const { Model } = config;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid content ID.",
      });
    }

    const content = await Model.findByIdAndDelete(req.params.id);

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Content not found.",
      });
    }

    return res.json({
      success: true,
      message: "Content deleted successfully.",
    });
  } catch (error) {
    console.error("Delete admin content:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete content.",
    });
  }
};

// PUBLISH / UNPUBLISH
exports.toggleAdminContentPublish = async (req, res) => {
  try {
    const config = getModel(req.params.type);

    if (!config) {
      return res.status(400).json({
        success: false,
        message: "Invalid content type.",
      });
    }

    const { Model } = config;
    const { id } = req.params;
    const { isPublished } = req.body;

    if (typeof isPublished !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isPublished must be true or false.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid content ID.",
      });
    }

    const content = await Model.findById(id);

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Content not found.",
      });
    }

    const now = new Date();

    if (isPublished) {
      if (new Date(content.expiresAt) <= now) {
        return res.status(400).json({
          success: false,
          message: "Expired content cannot be published.",
        });
      }

      if (new Date(content.publishAt) > now) {
        return res.status(400).json({
          success: false,
          message: "Scheduled content cannot be published early.",
        });
      }

      if (content.usedAt) {
        return res.status(400).json({
          success: false,
          message: "Used content cannot be published again.",
        });
      }
    }

    const previousStatus = content.isPublished;

    content.isPublished = isPublished;

    await content.save();

    // Notify admin only when status actually changes.
    if (previousStatus !== isPublished) {
      const action = isPublished ? "published" : "unpublished";

      const eventKey =
        `manual-content:${req.params.type}:${id}:${action}:${content.updatedAt.getTime()}`;

      const subject = isPublished
        ? "Play Zone Content Manually Published"
        : "Play Zone Content Unpublished";

      const eventName = isPublished
        ? "Manual Content Publication"
        : "Manual Content Unpublication";

      const message = `
An administrator manually changed Play Zone content status.

Content Type: ${config.label}
Content Title: ${content.title}
Previous Status: ${previousStatus ? "Published" : "Unpublished"}
New Status: ${isPublished ? "Published" : "Unpublished"}

Time: ${new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      })} IST
      `;

      try {
        const event = await AdminEvent.create({
          eventKey,
          eventType: "manual_content_publication",
          subject,
          eventName,
          message,
          status: "pending",
          attempts: 0,
          nextRetryAt: new Date(),
        });

        const emailResult = await sendAdminAlert({
          subject,
          eventName,
          message,
        });

        event.attempts += 1;

        if (emailResult.success) {
          event.status = "sent";
          event.sentAt = new Date();
          event.lastError = null;
        } else {
          event.status = "failed";
          event.lastError =
            emailResult.message || "Email delivery failed.";

          event.nextRetryAt = new Date(
            Date.now() + 5 * 60 * 1000
          );
        }

        await event.save();
      } catch (emailError) {
        console.error(
          "Manual publication notification error:",
          emailError
        );
      }
    }

    return res.json({
      success: true,
      message: isPublished
        ? "Content published successfully."
        : "Content unpublished successfully.",
      content,
    });
  } catch (error) {
    console.error("Toggle content publish:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to change publishing status.",
    });
  }
};
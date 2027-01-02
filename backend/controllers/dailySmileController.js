const mongoose = require("mongoose");

const DailySmile = require("../models/DailySmile");
const DailySmileState = require("../models/DailySmileState");

const ALLOWED_TYPES = [
  "fact_comedy",
  "daily_comedy",
  "smile_therapy",
];

const ALLOWED_CATEGORIES = [
  "Funny Facts",
  "Daily Comedy",
  "Relatable Humor",
  "Positive Vibes",
  "Cute Moments",
  "Life & Friendship",
];

// Validate one post
const validateSmile = (item) => {
  if (
    !item ||
    !ALLOWED_TYPES.includes(item.type) ||
    !item.title?.trim() ||
    !item.content?.trim() ||
    !ALLOWED_CATEGORIES.includes(item.category)
  ) {
    return "Each post must have a valid type, title, content and category.";
  }

  if (item.title.trim().length > 120) {
    return "Title cannot exceed 120 characters.";
  }

  if (item.content.trim().length > 1000) {
    return "Content cannot exceed 1000 characters.";
  }

  if ((item.factExplanation || "").trim().length > 1000) {
    return "Fact explanation cannot exceed 1000 characters.";
  }

  return null;
};

// GET active Daily Smile
const getTodayDailySmile = async (req, res) => {
  try {
    const now = new Date();

    const state = await DailySmileState.findOne({
      key: "global",
      displayUntil: { $gt: now },
    })
      .populate({
        path: "currentSmile",
        match: { isPublished: true },
        select: "type title content factExplanation category displayedAt displayUntil",
      })
      .lean();

    if (!state || !state.currentSmile) {
      return res.status(200).json({
        success: true,
        available: false,
        message: "A new smile is getting ready!",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      available: true,
      data: state.currentSmile,
    });
  } catch (error) {
    console.error("Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load today's smile.",
    });
  }
};

// ADMIN: GET ALL CONTENT
const getAllDailySmiles = async (req, res) => {
  try {
    const content = await DailySmile.find()
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: content.length,
      data: content,
    });
  } catch (error) {
    console.error("Admin Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch Daily Smile content.",
    });
  }
};

// ADMIN: CREATE SINGLE CONTENT
const createDailySmile = async (req, res) => {
  try {
    const errorMessage = validateSmile(req.body);

    if (errorMessage) {
      return res.status(400).json({
        success: false,
        message: errorMessage,
      });
    }

    const newSmile = await DailySmile.create({
      type: req.body.type,
      title: req.body.title.trim(),
      content: req.body.content.trim(),
      factExplanation: req.body.factExplanation?.trim() || "",
      category: req.body.category,
      isPublished: true,
      publishAt: new Date(),
      expiresAt: null,
      displayedAt: null,
      displayUntil: null,
    });

    return res.status(201).json({
      success: true,
      message: "Daily Smile content added to the queue.",
      data: newSmile,
    });
  } catch (error) {
    console.error("Create Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create Daily Smile content.",
    });
  }
};

// ADMIN: BULK CREATE (MAXIMUM 50 POSTS)
const bulkCreateDailySmiles = async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide an array of posts.",
      });
    }

    if (items.length > 50) {
      return res.status(400).json({
        success: false,
        message: "You can add a maximum of 50 posts at once.",
      });
    }

    for (let index = 0; index < items.length; index++) {
      const errorMessage = validateSmile(items[index]);

      if (errorMessage) {
        return res.status(400).json({
          success: false,
          message: `Post ${index + 1}: ${errorMessage}`,
        });
      }
    }

    const publishAt = new Date();

    const documents = items.map((item) => ({
      type: item.type,
      title: item.title.trim(),
      content: item.content.trim(),
      factExplanation: item.factExplanation?.trim() || "",
      category: item.category,
      isPublished: true,
      publishAt,
      expiresAt: null,
      displayedAt: null,
      displayUntil: null,
    }));

    const createdPosts = await DailySmile.insertMany(documents);

    return res.status(201).json({
      success: true,
      message: `${createdPosts.length} Daily Smile posts added to the queue successfully.`,
      count: createdPosts.length,
      data: createdPosts,
    });
  } catch (error) {
    console.error("Bulk Create Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add Daily Smile posts.",
    });
  }
};

// ADMIN: UPDATE CONTENT
const updateDailySmile = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid content ID.",
      });
    }

    const allowedFields = [
      "type",
      "title",
      "content",
      "factExplanation",
      "category",
      "isPublished",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (updates.content !== undefined) {
      updates.content = updates.content.trim();
    }

    if (updates.factExplanation !== undefined) {
      updates.factExplanation = updates.factExplanation.trim();
    }

    if (updates.isPublished === false) {
  updates.displayedAt = null;
  updates.displayUntil = null;
}

    const updatedSmile = await DailySmile.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        runValidators: true,
        returnDocument: "after",
      }
    );

    if (!updatedSmile) {
      return res.status(404).json({
        success: false,
        message: "Daily Smile content not found.",
      });
    }

    if (updates.isPublished === false) {
  await DailySmileState.updateOne(
    {
      key: "global",
      currentSmile: updatedSmile._id,
    },
    {
      $set: {
        currentSmile: null,
        displayUntil: null,
      },
    }
  );
}

    return res.status(200).json({
      success: true,
      message: "Daily Smile content updated.",
      data: updatedSmile,
    });
  } catch (error) {
    console.error("Update Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update Daily Smile content.",
    });
  }
};

// ADMIN: DELETE CONTENT
const deleteDailySmile = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid content ID.",
      });
    }

    const deletedSmile = await DailySmile.findByIdAndDelete(id);

    if (!deletedSmile) {
      return res.status(404).json({
        success: false,
        message: "Daily Smile content not found.",
      });
    }

    await DailySmileState.updateOne(
      {
        key: "global",
        currentSmile: deletedSmile._id,
      },
      {
        $set: {
          currentSmile: null,
          displayUntil: null,
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Daily Smile content deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Daily Smile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete Daily Smile content.",
    });
  }
};

module.exports = {
  getTodayDailySmile,
  getAllDailySmiles,
  createDailySmile,
  bulkCreateDailySmiles,
  updateDailySmile,
  deleteDailySmile,
};
const express = require("express");
const router = express.Router();

const {
  getTodayDailySmile,
  getAllDailySmiles,
  createDailySmile,
  bulkCreateDailySmiles,
  updateDailySmile,
  deleteDailySmile,
} = require("../controllers/dailySmileController");

const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// Public route
router.get("/today", getTodayDailySmile);

// Admin-only routes
router.get("/admin", protect, adminOnly, getAllDailySmiles);

router.post("/bulk", protect, adminOnly, bulkCreateDailySmiles);

router.post("/", protect, adminOnly, createDailySmile);

router.patch("/:id", protect, adminOnly, updateDailySmile);

router.delete("/:id", protect, adminOnly, deleteDailySmile);

module.exports = router;
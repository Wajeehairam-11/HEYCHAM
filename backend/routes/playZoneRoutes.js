const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getOverview,
  submitQuiz,
  submitRiddle,
  submitMystery,
  getLeaderboard,
  getMyStats,
} = require("../controllers/playZoneController");

// All Play Zone routes require authentication
router.use(protect);

// Play Zone overview
router.get("/overview", getOverview);

// Daily quiz
router.post("/quiz/submit", submitQuiz);

// Daily riddle
router.post("/riddle/submit", submitRiddle);

// Sunday Master Mystery
router.post("/mystery/submit", submitMystery);

// Leaderboard
router.get("/leaderboard", getLeaderboard);

// User statistics
router.get("/stats", getMyStats);

module.exports = router;
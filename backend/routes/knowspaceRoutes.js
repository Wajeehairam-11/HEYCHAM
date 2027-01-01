const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getOverview,
  startQuiz,
  submitQuiz,
  getHistory,
  getLeaderboard,
  getMindGameContent,
} = require("../controllers/knowspaceController");

router.use(protect);

router.get("/overview", getOverview);
router.get("/questions", startQuiz);
router.post("/submit", submitQuiz);
router.get("/history", getHistory);
router.get("/leaderboard", getLeaderboard);
router.get("/games/:gameId", getMindGameContent);

module.exports = router;
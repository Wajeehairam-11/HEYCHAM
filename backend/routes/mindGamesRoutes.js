const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getGames,
  startGame,
  submitGame,
  getGameHistory,
} = require("../controllers/mindGamesController");

router.use(protect);

router.get("/", getGames);
router.get("/history", getGameHistory);
router.get("/:gameId/start", startGame);
router.post("/attempts/:attemptId/submit", submitGame);

module.exports = router;
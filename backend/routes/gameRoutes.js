const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getGameFriends,
  inviteFriend,
  acceptGameInvite,
  getGameSession,
  makeGameMove,
  getLastGame,
  getPulseGames,
  hidePulseGame,
clearPulseGames,
} = require("../controllers/gameController");

const {
  submitGameAction,
  rematchGame,
} = require("../controllers/gameMultiplayerController");

router.use(protect);

router.get("/friends", getGameFriends);
router.get("/resume", getLastGame);
router.get("/pulse", getPulseGames);

router.post("/invite", inviteFriend);
router.patch("/:sessionId/accept", acceptGameInvite);

router.delete("/pulse/clear", clearPulseGames);
router.delete("/pulse/:sessionId", hidePulseGame);

router.get("/:sessionId", getGameSession);
router.post("/:sessionId/move", makeGameMove);
router.post("/:sessionId/action", submitGameAction);
router.post("/:sessionId/rematch", rematchGame);

module.exports = router;
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getCallHistory,
  clearCallHistory,
  getCallSettings,
  updateCallSettings,
} = require("../controllers/callController");

router.use(authMiddleware);

router.get(
  "/settings",
  getCallSettings
);

router.patch(
  "/settings",
  updateCallSettings
);

router.get(
  "/history/:conversationId",
  getCallHistory
);

router.delete(
  "/history/:conversationId",
  clearCallHistory
);

module.exports = router;
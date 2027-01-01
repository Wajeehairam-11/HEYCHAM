const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
  savePushSubscription,
  removePushSubscription,
} = require("../controllers/pushController");

const router = express.Router();

router.use(protect);

router.post("/subscribe", savePushSubscription);
router.delete("/unsubscribe", removePushSubscription);

module.exports = router;
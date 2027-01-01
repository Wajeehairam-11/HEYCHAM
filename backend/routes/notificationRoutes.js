const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearNotifications,
} = require("../controllers/notificationController");

const router = express.Router();

router.use(protect);

router.get("/", getNotifications);

router.patch("/read-all", markAllAsRead);

router.delete("/clear", clearNotifications);

router.patch("/:id/read", markAsRead);

router.delete("/:id", deleteNotification);

module.exports = router;
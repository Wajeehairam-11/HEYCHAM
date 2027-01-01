const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const playZoneAdminOnly = require(
  "../middleware/playZoneAdminMiddleware"
);

const {
  getAdminContentOverview,
  getAdminContentList,
  createAdminContent,
  updateAdminContent,
  deleteAdminContent,
  toggleAdminContentPublish,
} = require("../controllers/adminContentController");

router.use(protect, playZoneAdminOnly);

router.get("/overview", getAdminContentOverview);

router.get("/:type", getAdminContentList);

router.post("/:type", createAdminContent);

router.put("/:type/:id", updateAdminContent);

router.delete("/:type/:id", deleteAdminContent);

router.patch(
  "/:type/:id/publish",
  toggleAdminContentPublish
);

module.exports = router;
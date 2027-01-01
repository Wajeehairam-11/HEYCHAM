const express = require("express");
const router = express.Router();

const {
  trackFirstVisit,
  trackAppInstallation,
} = require("../controllers/adminEventController");

router.post("/first-visit", trackFirstVisit);

router.post("/app-installed", trackAppInstallation);

module.exports = router;
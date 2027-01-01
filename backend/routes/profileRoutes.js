const express = require("express");
const multer = require("multer");

const protect = require("../middleware/authMiddleware");

const {
  getMyProfile,
  updateProfile,
  uploadAvatar,
  requestEmailChange,
verifyEmailChange,
  getPublicProfile,
  getFollowersFollowing,
  followUser,
  unfollowUser,
  searchUsers,
  getFollowRequests,
  acceptFollowRequest,
  rejectFollowRequest,
  cancelFollowRequest,
    blockUser,
  unblockUser,
  getSettings,
updateSettings,
setAppLock,
verifyAppLock,
disableAppLock,
getBlockedAccounts,
  getMoods,
  updateMood,
  deleteMood,
deleteAvatar,
  deleteReceivedFollowRequest,
clearReceivedFollowRequests,
} = require("../controllers/profileController");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed."));
    }
  },
});

router.use(protect);

// SETTINGS
router.get("/settings", getSettings);
router.patch("/settings", updateSettings);

// APP LOCK
router.post("/settings/app-lock", setAppLock);
router.post("/settings/app-lock/verify", verifyAppLock);
router.post("/settings/app-lock/disable", disableAppLock);

// BLOCKED ACCOUNTS
router.get("/blocked", getBlockedAccounts);

router.get("/me", getMyProfile);
router.patch("/me", updateProfile);
// EMAIL CHANGE VERIFICATION
router.post("/email-change/request", requestEmailChange);
router.post("/email-change/verify", verifyEmailChange);
router.post("/avatar", upload.single("avatar"), uploadAvatar);
router.delete("/avatar", deleteAvatar);

router.get("/search", searchUsers);

// FOLLOW REQUESTS
router.get("/requests", getFollowRequests);
router.delete("/requests/received/clear", clearReceivedFollowRequests);
router.delete("/requests/received/:userId", deleteReceivedFollowRequest);
router.post("/requests/:userId/accept", acceptFollowRequest);
router.post("/requests/:userId/reject", rejectFollowRequest);
router.delete("/requests/:userId", cancelFollowRequest);

// MOOD
router.get("/moods", getMoods);
router.patch("/mood", updateMood);
router.delete("/mood", deleteMood);

// USER PROFILE
router.get("/:username/followers", (req, res, next) => {
  req.params.list = "followers";
  next();
}, getFollowersFollowing);

router.get("/:username/following", (req, res, next) => {
  req.params.list = "following";
  next();
}, getFollowersFollowing);
router.get("/:username", getPublicProfile);
router.post("/:username/follow", followUser);
router.delete("/:username/follow", unfollowUser);

// BLOCK / UNBLOCK USER
router.post("/:username/block", blockUser);
router.delete("/:username/block", unblockUser);
module.exports = router;
const express = require("express");
const multer = require("multer");

const protect = require("../middleware/authMiddleware");

const {
  getStories,
  createStory,
  viewStory,
  toggleStoryLike,
  deleteStory,
  getStoryArchive,
  updateArchiveSettings,
  deleteArchivedStory,
  getStoryInsights,
addStoryToHighlight,
getMyHighlights,
getPublicHighlights,
updateHighlightCover,
updateHighlight,
deleteHighlight,
removeStoryFromHighlight,
getCloseFriends,
addCloseFriend,
removeCloseFriend,
} = require("../controllers/storyController");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 10,
  },

  fileFilter: (req, file, callback) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ];

    if (!allowed.includes(file.mimetype)) {
      return callback(
        new Error("Unsupported story media format.")
      );
    }

    callback(null, true);
  },
});

router.use(protect);

// CLOSE FRIENDS
router.get("/close-friends", getCloseFriends);

router.post("/close-friends", addCloseFriend);

router.delete(
  "/close-friends/:userId",
  removeCloseFriend
);

router.put(
  "/highlights/:highlightId/cover",
  upload.single("cover"),
  updateHighlightCover
);

router.get("/", getStories);

router.get("/archive", getStoryArchive);

router.put("/archive/settings", updateArchiveSettings);

router.delete("/archive/:storyId", deleteArchivedStory);

router.post(
  "/",
  upload.array("media", 10),
  createStory
);

router.post("/:storyId/view", viewStory);

router.post("/:storyId/like", toggleStoryLike);

router.delete("/:storyId", deleteStory);

router.get("/highlights", getMyHighlights);

router.patch(
  "/highlights/:highlightId",
  updateHighlight
);

router.delete(
  "/highlights/:highlightId",
  deleteHighlight
);

router.delete(
  "/highlights/:highlightId/stories/:storyId",
  removeStoryFromHighlight
);

router.get("/highlights/profile/:username", getPublicHighlights);

router.get("/:storyId/insights", getStoryInsights);

router.post("/:storyId/highlight", addStoryToHighlight);

module.exports = router;

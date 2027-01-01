const mongoose = require("mongoose");
const Story = require("../models/Story");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const StoryHighlight = require("../models/StoryHighlight");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const {
  createNotification,
} = require("../services/notificationService");

const uploadToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/")
      ? "video"
      : "image";

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "hey charm/stories",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) return reject(error);

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType,
        });
      }
    );

    stream.end(file.buffer);
  });
};

const deleteCloudinaryMedia = async (media = []) => {
  await Promise.allSettled(
    media
      .filter((item) => item.publicId)
      .map((item) =>
        cloudinary.uploader.destroy(item.publicId, {
          resource_type: item.resourceType || "image",
        })
      )
  );
};

const isOfficialAdmin = (owner) => {
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

  return Boolean(
    adminEmail &&
    owner?.email?.toLowerCase() === adminEmail
  );
};

const getViewer = async (userId) => {
  return User.findById(userId)
    .select("_id following followers blockedUsers isPrivate closeFriends")
    .lean();
};

const canViewStory = (story, viewer) => {
  const owner = story.owner;

  if (!owner || !viewer) return false;

  const viewerId = viewer._id.toString();
  const ownerId = owner._id.toString();

  // Owner can always view their own story
  if (viewerId === ownerId) return true;

  // Block restrictions
  const ownerBlockedViewer = (owner.blockedUsers || []).some(
    id => id.toString() === viewerId
  );

  const viewerBlockedOwner = (viewer.blockedUsers || []).some(
    id => id.toString() === ownerId
  );

  if (ownerBlockedViewer || viewerBlockedOwner) return false;

  // Official HEYCHAM admin stories are visible to everyone
  if (isOfficialAdmin(owner)) return true;

  const isFollower = (owner.followers || []).some(
    id => id.toString() === viewerId
  );

  // Private account: approved followers only
  if (owner.isPrivate && !isFollower) return false;

  // Followers-only audience
  if (story.audience === "followers" && !isFollower) {
    return false;
  }

  // Close Friends audience
  if (story.audience === "close_friends") {
    const isCloseFriend = (owner.closeFriends || []).some(
      id => id.toString() === viewerId
    );

    if (!isCloseFriend) return false;
  }

  // Selected audience
  if (story.audience === "selected") {
    return (story.allowedUsers || []).some(
      id => id.toString() === viewerId
    );
  }

  return true;
};

const formatStory = (story, viewerId) => {
  const data =
    typeof story.toObject === "function"
      ? story.toObject()
      : { ...story };

  const owner = data.owner;

  if (owner) {
    data.owner = {
      _id: owner._id,
      username: owner.username,
      name: owner.name,
      avatar: owner.avatar,
    };
  }

  data.views = data.views || [];
  data.likes = data.likes || [];

  data.hasViewed = data.views.some(
    (view) => view.user.toString() === viewerId.toString()
  );

  data.hasLiked = data.likes.some(
    (like) => like.user.toString() === viewerId.toString()
  );

  data.viewCount = data.views.length;
  data.likeCount = data.likes.length;

  return data;
};

// GET STORIES FEED
exports.getStories = async (req, res) => {
  try {
    const viewer = await getViewer(req.user.id);

    if (!viewer) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const stories = await Story.find({
      expiresAt: { $gt: new Date() },
      isArchived: false,
    })
     .populate(
  "owner",
  "username name avatar email isPrivate followers blockedUsers closeFriends"
)
      .sort({ createdAt: 1 })
      .lean();

    const visibleStories = stories.filter((story) =>
      canViewStory(story, viewer)
    );

    const grouped = new Map();

    visibleStories.forEach((story) => {
      const ownerId = story.owner._id.toString();

      if (!grouped.has(ownerId)) {
        grouped.set(ownerId, {
  user: {
    _id: story.owner._id,
    username: story.owner.username,
    name: story.owner.name,
    avatar: story.owner.avatar,
  },
  stories: [],
  hasUnseen: false,
  hasCloseFriendsStory: false,
});
      }

      const group = grouped.get(ownerId);

      const hasViewed = story.views.some(
        (view) => view.user.toString() === req.user.id
      );

      if (!hasViewed) group.hasUnseen = true;

      group.stories.push(formatStory(story, req.user.id));
      if (story.audience === "close_friends") {
  group.hasCloseFriendsStory = true;
}
    });

    res.json({
      success: true,
      stories: Array.from(grouped.values()),
    });
  } catch (error) {
    console.error("Get stories:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load stories.",
    });
  }
};

// CREATE STORY
exports.createStory = async (req, res) => {
  let uploadedMedia = [];

  try {
    console.log("STORY REQUEST BODY:", req.body);
console.log("STORY REQUEST FILES:", req.files?.length);
    const {
  type,
  caption,
  audience,
  backgroundColor,
  filters,
  music,
  stickers,
  allowedUsers,
  elements,
  mentions,
} = req.body;

    const storyType = (
  typeof type === "string" && type.trim()
    ? type.trim().toLowerCase()
    : req.files?.length
      ? req.files[0].mimetype.startsWith("video/")
        ? "video"
        : "photo"
      : "text"
);

console.log("DETECTED STORY TYPE:", storyType);

if (!["photo", "video", "text"].includes(storyType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid story type.",
      });
    }

    if (caption && caption.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Caption cannot exceed 500 characters.",
      });
    }

    if (storyType === "text" && !caption?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Text story cannot be empty.",
      });
    }

    if (
      storyType !== "text" &&
      (!req.files || req.files.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Story media is required.",
      });
    }

    if (storyType === "video" && req.files.length !== 1) {
      return res.status(400).json({
        success: false,
        message: "Upload one video per story.",
      });
    }

    if (
      storyType === "photo" &&
      req.files.some((file) => !file.mimetype.startsWith("image/"))
    ) {
      return res.status(400).json({
        success: false,
        message: "Photo stories accept image files only.",
      });
    }

    if (
      storyType === "video" &&
      !req.files[0].mimetype.startsWith("video/")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please upload a valid video.",
      });
    }

    const storyAudience =
  typeof audience === "string" && audience.trim()
    ? audience.trim().toLowerCase()
    : "everyone";

console.log("RECEIVED AUDIENCE:", audience);
console.log("DETECTED AUDIENCE:", storyAudience);

if (
  ![
    "everyone",
    "followers",
    "close_friends",
    "selected"
  ].includes(storyAudience)
) {
  return res.status(400).json({
    success: false,
    message: "Invalid story audience.",
  });
}

    let selectedUsers = [];
    if (storyAudience === "close_friends") {
  const currentUser = await User.findById(req.user.id)
    .select("closeFriends");

  if (!currentUser) {
    return res.status(404).json({
      success: false,
      message: "User not found.",
    });
  }

  if (!currentUser.closeFriends?.length) {
    return res.status(400).json({
      success: false,
      message: "Add friends to your Close Friends list first.",
    });
  }
}

    if (storyAudience === "selected") {
      try {
        selectedUsers = JSON.parse(allowedUsers || "[]");
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid selected audience.",
        });
      }

      if (
        !Array.isArray(selectedUsers) ||
        selectedUsers.some((id) => !mongoose.isValidObjectId(id))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid audience users.",
        });
      }

      const currentUser = await User.findById(req.user.id)
        .select("blockedUsers");

      const validUsers = await User.find({
        _id: { $in: selectedUsers },
        isActive: true,
      }).select("_id");

      if (validUsers.length !== new Set(selectedUsers).size) {
        return res.status(400).json({
          success: false,
          message: "One or more selected users are unavailable.",
        });
      }

      const blockedIds = (currentUser.blockedUsers || []).map(
        (id) => id.toString()
      );

      if (selectedUsers.some((id) => blockedIds.includes(id))) {
        return res.status(400).json({
          success: false,
          message: "Blocked users cannot be selected.",
        });
      }
    }

    if (req.files?.length) {
      for (const file of req.files) {
        console.time("STORY_CLOUDINARY_UPLOAD");
console.log("CLOUDINARY UPLOAD STARTED:", file.originalname, file.size);

const uploaded = await uploadToCloudinary(file);

console.log("CLOUDINARY UPLOAD COMPLETED:", uploaded.url);

console.timeEnd("STORY_CLOUDINARY_UPLOAD");

        uploadedMedia.push(uploaded);
      }
    }

    // Parse and validate draggable story elements
let storyElements = [];

try {
  storyElements = elements ? JSON.parse(elements) : [];
} catch {
  return res.status(400).json({
    success: false,
    message: "Invalid story elements.",
  });
}

if (!Array.isArray(storyElements) || storyElements.length > 50) {
  return res.status(400).json({
    success: false,
    message: "Invalid story elements.",
  });
}

const validElementTypes = ["text", "sticker", "mention"];

for (const element of storyElements) {
  if (
    !element ||
    !validElementTypes.includes(element.type) ||
    typeof element.value !== "string" ||
    !Number.isFinite(Number(element.x)) ||
    !Number.isFinite(Number(element.y)) ||
    Number(element.x) < 0 ||
    Number(element.x) > 100 ||
    Number(element.y) < 0 ||
    Number(element.y) > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid story element data.",
    });
  }
}

// Parse and validate mentioned users
let mentionedUserIds = [];

try {
  mentionedUserIds = mentions ? JSON.parse(mentions) : [];
} catch {
  return res.status(400).json({
    success: false,
    message: "Invalid story mentions.",
  });
}

if (
  !Array.isArray(mentionedUserIds) ||
  mentionedUserIds.length > 20 ||
  mentionedUserIds.some((id) => !mongoose.isValidObjectId(id))
) {
  return res.status(400).json({
    success: false,
    message: "Invalid mentioned users.",
  });
}

mentionedUserIds = [
  ...new Set(mentionedUserIds.map(String)),
].filter((id) => id !== req.user.id);

    const story = await Story.create({
      owner: req.user.id,
      type: storyType,
      media: uploadedMedia,
      caption: caption || "",
      audience: storyAudience,
      allowedUsers: selectedUsers,
      elements: storyElements,
mentions: mentionedUserIds,
      backgroundColor: backgroundColor || "#563047",
      filters: filters ? JSON.parse(filters) : [],
      music: music ? JSON.parse(music) : null,
      stickers: stickers ? JSON.parse(stickers) : [],
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // ======================================
// STORY MENTIONS: PULSE + DM
// ======================================

try {
  if (mentionedUserIds.length > 0) {
    const [owner, mentionedUsers] = await Promise.all([
      User.findById(req.user.id)
        .select("_id username name avatar followers blockedUsers closeFriends")
        .lean(),

      User.find({
        _id: { $in: mentionedUserIds },
        isActive: true,
      })
        .select("_id username name avatar followers blockedUsers isPrivate")
        .lean(),
    ]);

    const io = req.app.get("io");

    const eligibleUsers = mentionedUsers.filter((person) => {
      const personId = person._id.toString();
      const ownerId = owner._id.toString();

      const ownerBlockedPerson = (owner.blockedUsers || []).some(
        (id) => id.toString() === personId
      );

      const personBlockedOwner = (person.blockedUsers || []).some(
        (id) => id.toString() === ownerId
      );

      if (ownerBlockedPerson || personBlockedOwner) return false;

      const isOwnerFollower = (owner.followers || []).some(
        (id) => id.toString() === personId
      );

      if (person.isPrivate && !isOwnerFollower) return false;

      if (storyAudience === "followers" && !isOwnerFollower) {
        return false;
      }

      if (
  storyAudience === "close_friends" &&
  !(owner.closeFriends || []).some(
    id => id.toString() === personId
  )
) {
  return false;
}

      if (
        storyAudience === "selected" &&
        !selectedUsers.includes(personId)
      ) {
        return false;
      }

      return true;
    });

    for (const person of eligibleUsers) {
      const recipientId = person._id;

      const participantKey = [
        req.user.id,
        recipientId.toString(),
      ].sort().join("_");

      let conversation = await Conversation.findOne({
        participantKey,
      });

      if (!conversation) {
        try {
          conversation = await Conversation.create({
            participants: [req.user.id, recipientId],
            participantKey,
          });
        } catch (conversationError) {
          if (conversationError.code !== 11000) {
            throw conversationError;
          }

          conversation = await Conversation.findOne({
            participantKey,
          });
        }
      }

      // Prevent duplicate mention messages for this story.
      const existingMentionMessage = await Message.findOne({
        conversation: conversation._id,
        receiver: recipientId,
        sender: req.user.id,
        messageType: "story_mention",
        "storyMention.storyId": story._id,
      });

      if (!existingMentionMessage) {
        const recipientFollowsOwner = (owner.followers || []).some(
          (id) => id.toString() === recipientId.toString()
        );

        // Preserve existing message-request rules.
        if (!conversation.messageRequestStatus) {
          conversation.messageRequestStatus =
            recipientFollowsOwner ? "accepted" : "pending";

          if (!recipientFollowsOwner) {
            conversation.messageRequestSender = req.user.id;
            conversation.messageRequestReceiver = recipientId;
          }
        }

        const message = await Message.create({
          conversation: conversation._id,
          sender: req.user.id,
          receiver: recipientId,
          messageType: "story_mention",
          text: `@${owner.username} mentioned you in their story.`,
          storyMention: {
            storyId: story._id,
            storyOwnerId: owner._id,
            storyOwnerUsername: owner.username,
            storyMediaUrl: story.media?.[0]?.url || "",
            storyType: story.type,
            addBackStatus: "pending",
          },
        });

        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.createdAt;
        await conversation.save();

        // Deliver real-time DM only when message requests allow it.
        if (
          conversation.messageRequestStatus === "accepted" ||
          recipientFollowsOwner
        ) {
          const populatedMessage = await Message.findById(message._id)
            .populate("sender", "name fullName username avatar")
            .lean();

          io?.to(`user:${recipientId}`).emit(
            "new_message",
            populatedMessage
          );

          io?.to(`user:${req.user.id}`).emit(
            "new_message",
            populatedMessage
          );
        } else {
          io?.to(`user:${recipientId}`).emit(
            "message_request_received",
            { conversationId: conversation._id }
          );
        }
      }

      // Notification service respects user's Mentions preference.
      await createNotification({
        recipient: recipientId,
        sender: req.user.id,
        type: "mention",
        title: "You were mentioned",
        message: `@${owner.username} mentioned you in their story.`,
        relatedId: story._id,
        navigation: {
          page: "pulse",
          tab: "activity",
          conversationId: conversation._id,
          username: owner.username,
        },
        io,
      });
    }
  }
} catch (mentionError) {
  console.error("Story mention delivery error:", mentionError);
}

    await story.populate("owner", "username name avatar");

    res.status(201).json({
      success: true,
      message: "Story published successfully.",
      story: formatStory(story, req.user.id),
    });
  } catch (error) {
    await deleteCloudinaryMedia(uploadedMedia);

    console.error("Create story:", error);

    res.status(500).json({
      success: false,
      message: "Unable to publish story.",
    });
  }
};



// VIEW STORY
exports.viewStory = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const storyId = req.params.storyId;

    console.log("========== STORY VIEW REQUEST ==========");
    console.log("STORY ID:", storyId);
    console.log("VIEWER ID:", viewerId);

    const viewer = await getViewer(viewerId);

    console.log("VIEWER FOUND:", !!viewer);

    const story = await Story.findOne({
      _id: storyId,
      expiresAt: { $gt: new Date() },
      isArchived: false,
    }
  ).populate(
  "owner",
  "username name avatar email isPrivate followers blockedUsers closeFriends"
);
    console.log("STORY FOUND:", !!story);

    if (!story) {
      return res.status(404).json({
        success: false,
        message: "Story not found.",
      });
    }

    console.log("OWNER ID:", story.owner?._id?.toString());
    console.log("CAN VIEW:", canViewStory(story, viewer));
    console.log("VIEWS BEFORE:", story.views);

    if (!canViewStory(story, viewer)) {
      return res.status(403).json({
        success: false,
        message: "You cannot view this story.",
      });
    }

    if (story.owner._id.toString() === viewerId.toString()) {
      return res.json({
        success: true,
        message: "Owner opened their story.",
        viewCount: story.views.length,
      });
    }

    const alreadyViewed = story.views.some(
      (view) => view.user?.toString() === viewerId.toString()
    );

    if (!alreadyViewed) {
      story.views.push({
        user: viewerId,
        viewedAt: new Date(),
      });

      await story.save();

      console.log("VIEW SAVED SUCCESSFULLY");
    } else {
      console.log("VIEW ALREADY EXISTS");
    }

    console.log("VIEWS AFTER:", story.views);
    console.log("========================================");

    return res.json({
      success: true,
      message: "Story view recorded.",
      viewCount: story.views.length,
    });

  } catch (error) {
    console.error("VIEW STORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// LIKE / UNLIKE STORY
exports.toggleStoryLike = async (req, res) => {
  try {
    const viewer = await getViewer(req.user.id);

    const story = await Story.findOne({
      _id: req.params.storyId,
      expiresAt: { $gt: new Date() },
      isArchived: false,
    }
  ).populate(
  "owner",
  "username name avatar email isPrivate followers blockedUsers closeFriends"
);

    if (!story || !canViewStory(story, viewer)) {
      return res.status(404).json({
        success: false,
        message: "Story not found.",
      });
    }

    const existingIndex = story.likes.findIndex(
      (like) => like.user.toString() === req.user.id
    );

    let liked;

    if (existingIndex >= 0) {
      story.likes.splice(existingIndex, 1);
      liked = false;
    } else {
      story.likes.push({ user: req.user.id });
      liked = true;
    }

    await story.save();

    res.json({
      success: true,
      liked,
      likeCount: story.likes.length,
    });
  } catch (error) {
    console.error("Story like:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update story like.",
    });
  }
};

// DELETE OWN STORY
exports.deleteStory = async (req, res) => {
  try {
    const story = await Story.findOne({
      _id: req.params.storyId,
      owner: req.user.id,
    });

    if (!story) {
      return res.status(404).json({
        success: false,
        message: "Story not found.",
      });
    }

    await deleteCloudinaryMedia(story.media);

    await story.deleteOne();

    res.json({
      success: true,
      message: "Story deleted successfully.",
    });
  } catch (error) {
    console.error("Delete story:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete story.",
    });
  }
};

// GET OWN STORY ARCHIVE
exports.getStoryArchive = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("settings.storyArchiveEnabled");

    const archiveEnabled =
      user?.settings?.storyArchiveEnabled === true;

    if (archiveEnabled) {
      await Story.updateMany(
        {
          owner: req.user.id,
          expiresAt: { $lte: new Date() },
          isArchived: false,
        },
        {
          $set: {
            isArchived: true,
            archivedAt: new Date(),
          },
        }
      );
    }

    const stories = await Story.find({
      owner: req.user.id,
      isArchived: true,
    }).sort({ archivedAt: -1 });

    res.json({
      success: true,
      archiveEnabled,
      stories: stories.map((story) =>
        formatStory(story, req.user.id)
      ),
    });
  } catch (error) {
    console.error("Story archive:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load story archive.",
    });
  }
};

// UPDATE ARCHIVE SETTING
exports.updateArchiveSettings = async (req, res) => {
  try {
    const { enabled } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid archive setting is required.",
      });
    }

    await User.updateOne(
      { _id: req.user.id },
      {
        $set: {
          "settings.storyArchiveEnabled": enabled,
        },
      }
    );

    if (!enabled) {
      await Story.updateMany(
        {
          owner: req.user.id,
          expiresAt: { $lte: new Date() },
          isArchived: true,
        },
        {
          $set: {
            isArchived: false,
            archivedAt: null,
          },
        }
      );
    }

    res.json({
      success: true,
      archiveEnabled: enabled,
    });
  } catch (error) {
    console.error("Archive settings:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update archive settings.",
    });
  }
};

// DELETE ARCHIVED STORY
exports.deleteArchivedStory = async (req, res) => {
  try {
    const story = await Story.findOne({
      _id: req.params.storyId,
      owner: req.user.id,
      isArchived: true,
    });

    if (!story) {
      return res.status(404).json({
        success: false,
        message: "Archived story not found.",
      });
    }

    await deleteCloudinaryMedia(story.media);
    await story.deleteOne();

    res.json({
      success: true,
      message: "Archived story deleted.",
    });
  } catch (error) {
    console.error("Delete archived story:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete archived story.",
    });
  }
};
// GET STORY VIEWERS AND LIKES
exports.getStoryInsights = async (req, res) => {
  try {
    const story = await Story.findOne({
      _id: req.params.storyId,
      owner: req.user.id,
    })
      .populate("views.user", "name username avatar")
      .populate("likes.user", "name username avatar")
      .lean();

    if (!story) {
      return res.status(404).json({
        success: false,
        message: "Story not found.",
      });
    }

    const viewers = (story.views || [])
      .filter((item) => item.user)
      .map((item) => ({
        _id: item.user._id,
        name: item.user.name,
        username: item.user.username,
        avatar: item.user.avatar,
        viewedAt: item.viewedAt,
      }));

    const likes = (story.likes || [])
      .filter((item) => item.user)
      .map((item) => ({
        _id: item.user._id,
        name: item.user.name,
        username: item.user.username,
        avatar: item.user.avatar,
        likedAt: item.likedAt,
      }));

    res.json({
      success: true,
      viewers,
      likes,
      viewCount: viewers.length,
      likeCount: likes.length,
    });
  } catch (error) {
    console.error("Story insights:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load story insights.",
    });
  }
};


// ADD STORY TO HIGHLIGHT
exports.addStoryToHighlight = async (req, res) => {
  try {
    const { title, highlightId } = req.body;

    const story = await Story.findOne({
      _id: req.params.storyId,
      owner: req.user.id,
    });

    if (!story) {
      return res.status(404).json({
        success: false,
        message: "Your story was not found.",
      });
    }

    let highlight;

    if (highlightId) {
      highlight = await StoryHighlight.findOne({
        _id: highlightId,
        owner: req.user.id,
      });

      if (!highlight) {
        return res.status(404).json({
          success: false,
          message: "Highlight not found.",
        });
      }
    } else {
      if (!title || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please enter a highlight name.",
        });
      }

      highlight = new StoryHighlight({
        owner: req.user.id,
        title: title.trim(),
      });
    }

    const alreadyAdded = highlight.stories.some(
      (item) =>
        item.originalStory?.toString() === story._id.toString()
    );

    if (!alreadyAdded) {
     highlight.stories.push({
  originalStory: story._id,
  type: story.type,
  media: story.media,
  caption: story.caption,
  originalCreatedAt: story.createdAt,
  audience: story.audience || "everyone",
  allowedUsers: story.allowedUsers || [],
});

      if (!highlight.cover && story.media?.[0]?.url) {
        highlight.cover = story.media[0].url;
      }
    }

    await highlight.save();

    res.status(201).json({
      success: true,
      message: "Story added to highlight.",
      highlight,
    });
  } catch (error) {
    console.error("Add story highlight:", error);

    res.status(500).json({
      success: false,
      message: "Unable to add story to highlight.",
    });
  }
};


// GET MY HIGHLIGHTS
exports.getMyHighlights = async (req, res) => {
  try {
    const highlights = await StoryHighlight.find({
      owner: req.user.id,
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      highlights,
    });
  } catch (error) {
    console.error("Get highlights:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load highlights.",
    });
  }
};
exports.updateHighlightCover = async (req, res) => {
  let uploadedAsset = null;

  try {
    const { highlightId } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a cover image.",
      });
    }

    if (!req.file.mimetype.startsWith("image/")) {
      return res.status(400).json({
        success: false,
        message: "Only image files are allowed.",
      });
    }

    if (req.file.size > 5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "Image size must be below 5MB.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      owner: req.user.id,
    });

    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: "Highlight not found.",
      });
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "hey charm/highlights",
          resource_type: "image",
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      stream.end(req.file.buffer);
    });

    uploadedAsset = result;

    highlight.cover = result.secure_url;
    highlight.coverPublicId = result.public_id;

    await highlight.save();

    return res.status(200).json({
      success: true,
      message: "Highlight cover updated.",
      highlight,
    });
  } catch (error) {
    if (uploadedAsset?.public_id) {
      await cloudinary.uploader.destroy(uploadedAsset.public_id).catch(() => {});
    }

    console.error("Update highlight cover error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update highlight cover.",
    });
  }
};

// UPDATE HIGHLIGHT TITLE
exports.updateHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;
    const { title } = req.body;

    if (!mongoose.isValidObjectId(highlightId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid highlight ID.",
      });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Highlight name is required.",
      });
    }

    if (title.trim().length > 40) {
      return res.status(400).json({
        success: false,
        message: "Highlight name cannot exceed 40 characters.",
      });
    }

    const highlight = await StoryHighlight.findOneAndUpdate(
      {
        _id: highlightId,
        owner: req.user.id,
      },
      {
        $set: {
          title: title.trim(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: "Highlight not found.",
      });
    }

    res.json({
      success: true,
      message: "Highlight updated successfully.",
      highlight,
    });
  } catch (error) {
    console.error("Update highlight:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update highlight.",
    });
  }
};


// DELETE COMPLETE HIGHLIGHT
exports.deleteHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;

    if (!mongoose.isValidObjectId(highlightId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid highlight ID.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      owner: req.user.id,
    });

    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: "Highlight not found.",
      });
    }

    // Delete only custom uploaded cover.
    // Original story media must remain untouched.
    if (highlight.coverPublicId) {
      await cloudinary.uploader.destroy(
        highlight.coverPublicId,
        { resource_type: "image" }
      ).catch((error) => {
        console.error("Highlight cover cleanup:", error);
      });
    }

    await highlight.deleteOne();

    res.json({
      success: true,
      message: "Highlight deleted successfully.",
    });
  } catch (error) {
    console.error("Delete highlight:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete highlight.",
    });
  }
};


// REMOVE ONE STORY FROM HIGHLIGHT
exports.removeStoryFromHighlight = async (req, res) => {
  try {
    const { highlightId, storyId } = req.params;

    if (
      !mongoose.isValidObjectId(highlightId) ||
      !mongoose.isValidObjectId(storyId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid highlight or story ID.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      owner: req.user.id,
    });

    if (!highlight) {
      return res.status(404).json({
        success: false,
        message: "Highlight not found.",
      });
    }

    const storyIndex = highlight.stories.findIndex(
      (item) =>
        item.originalStory?.toString() === storyId
    );

    if (storyIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Story not found in this highlight.",
      });
    }

    const removedStory = highlight.stories[storyIndex];

    highlight.stories.splice(storyIndex, 1);

    // If the removed story was being used as the cover,
    // switch to the next available story.
    if (
      !highlight.coverPublicId &&
      removedStory.media?.[0]?.url === highlight.cover
    ) {
      highlight.cover =
        highlight.stories[0]?.media?.[0]?.url || "";
    }

    await highlight.save();

    res.json({
      success: true,
      message: "Story removed from highlight.",
      highlight,
    });
  } catch (error) {
    console.error("Remove story from highlight:", error);

    res.status(500).json({
      success: false,
      message: "Unable to remove story.",
    });
  }
};

// GET PUBLIC PROFILE HIGHLIGHTS
exports.getPublicHighlights = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const { username } = req.params;

    const owner = await User.findOne({
      username: username.toLowerCase(),
      isActive: true,
    }).select("_id username followers blockedUsers isPrivate closeFriends");

    if (!owner) {
      return res.status(404).json({
        success: false,
        message: "Profile not found.",
      });
    }

    const ownerId = owner._id.toString();

    const viewer = await User.findById(viewerId)
      .select("blockedUsers");

    if (!viewer) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const ownerBlockedViewer = (owner.blockedUsers || []).some(
      id => id.toString() === viewerId
    );

    const viewerBlockedOwner = (viewer.blockedUsers || []).some(
      id => id.toString() === ownerId
    );

    if (ownerBlockedViewer || viewerBlockedOwner) {
      return res.status(403).json({
        success: false,
        message: "You cannot view these highlights.",
      });
    }

    const isOwner = ownerId === viewerId;

    const isFollower = (owner.followers || []).some(
      id => id.toString() === viewerId
    );

    if (owner.isPrivate && !isOwner && !isFollower) {
      return res.status(403).json({
        success: false,
        message: "Follow this private account to view highlights.",
      });
    }

    const highlights = await StoryHighlight.find({
      owner: owner._id,
    }).sort({ createdAt: -1 }).lean();

    const visibleHighlights = [];

    for (const highlight of highlights) {
      const visibleStories = [];

      for (const item of highlight.stories || []) {
        // Original story is checked to preserve its actual audience.
        const originalStory = item.originalStory
          ? await Story.findById(item.originalStory)
              .select("audience allowedUsers")
              .lean()
          : null;

        // Older highlights without a valid original story are hidden
        // instead of accidentally exposing restricted content.
        if (!originalStory) continue;

        const audience = originalStory.audience || item.audience || "everyone";

        const allowedUsers = (
          originalStory.allowedUsers ||
          item.allowedUsers ||
          []
        ).map(id => id.toString());

        let canView = isOwner;

        if (!canView && audience === "everyone") {
          canView = true;
        }

        if (!canView && audience === "followers") {
          canView = isFollower;
        }

        if (!canView && audience === "selected") {
          canView = allowedUsers.includes(viewerId);
        }

        if (!canView && audience === "close_friends") {
  canView = (owner.closeFriends || []).some(
    id => id.toString() === viewerId
  );
}

        if (canView) {
          visibleStories.push({
            ...item,
            audience,
          });
        }
      }

      if (visibleStories.length > 0) {
        visibleHighlights.push({
          ...highlight,
          stories: visibleStories,
        });
      }
    }

    res.json({
      success: true,
      highlights: visibleHighlights,
    });

  } catch (error) {
    console.error("Public highlights error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load highlights.",
    });
  }
};

// GET CLOSE FRIENDS
exports.getCloseFriends = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate(
        "closeFriends",
        "name username usernameDisplay avatar isVerified"
      )
      .select("closeFriends");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    res.json({
      success: true,
      closeFriends: user.closeFriends || [],
    });

  } catch (error) {
    console.error("Get close friends:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load close friends.",
    });
  }
};


// ADD CLOSE FRIEND
exports.addCloseFriend = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user.",
      });
    }

    if (userId === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot add yourself.",
      });
    }

    const [owner, target] = await Promise.all([
      User.findById(req.user.id).select("closeFriends blockedUsers"),
      User.findById(userId).select("_id isActive"),
    ]);

    if (!owner || !target || !target.isActive) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const blocked = [
      ...(owner.blockedUsers || []),
    ].some(id => id.toString() === userId);

    const reverseBlocked = await User.exists({
      _id: userId,
      blockedUsers: req.user.id,
    });

    if (blocked || reverseBlocked) {
      return res.status(403).json({
        success: false,
        message: "This user cannot be added.",
      });
    }

    const alreadyAdded = (owner.closeFriends || []).some(
  id => id.toString() === userId
);

    if (alreadyAdded) {
      return res.json({
        success: true,
        message: "Already in Close Friends.",
      });
    }

    owner.closeFriends.push(userId);

    await owner.save();

    res.json({
      success: true,
      message: "Added to Close Friends.",
    });

  } catch (error) {
    console.error("Add close friend:", error);

    res.status(500).json({
      success: false,
      message: "Unable to add close friend.",
    });
  }
};


// REMOVE CLOSE FRIEND
exports.removeCloseFriend = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user.",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.closeFriends = (user.closeFriends || []).filter(
  id => id.toString() !== userId
);

    await user.save();

    res.json({
      success: true,
      message: "Removed from Close Friends.",
    });

  } catch (error) {
    console.error("Remove close friend:", error);

    res.status(500).json({
      success: false,
      message: "Unable to remove close friend.",
    });
  }
};
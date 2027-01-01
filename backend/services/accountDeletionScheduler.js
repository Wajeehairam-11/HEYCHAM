const cron = require("node-cron");

const User = require("../models/User");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const Story = require("../models/Story");
const StoryHighlight = require("../models/StoryHighlight");
const Notification = require("../models/Notification");
const PushSubscription = require("../models/PushSubscription");
const SecretChatLock = require("../models/SecretChatLock");
const Feedback = require("../models/Feedback");
const Call = require("../models/Call");
const GameSession = require("../models/GameSession");
const UserPlayStats = require("../models/UserPlayStats");
const XPTransaction = require("../models/XPTransaction");
const PlayZoneAttempt = require("../models/PlayZoneAttempt");
const KnowledgeAttempt = require("../models/KnowledgeAttempt");
const MindGameAttempt = require("../models/MindGameAttempt");

const cloudinary = require("../config/cloudinary");

let isRunning = false;

// ==========================================
// DELETE CLOUDINARY ASSET
// ==========================================

const deleteCloudinaryAsset = async (
  publicId,
  resourceType = "image"
) => {
  if (!publicId) return;

  const result = await cloudinary.uploader.destroy(
    publicId,
    {
      resource_type: resourceType,
    }
  );

  if (
    result.result !== "ok" &&
    result.result !== "not found"
  ) {
    throw new Error(
      `Cloudinary deletion failed: ${publicId}`
    );
  }
};

// ==========================================
// PERMANENT ACCOUNT DELETION
// ==========================================

const permanentlyDeleteAccount = async (user) => {
  const userId = user._id;

  // SAFETY CHECK
  if (
  user.isActive !== false ||
  !user.deletionScheduledAt ||
  !user.deletionProcessingAt ||
  new Date(user.deletionScheduledAt) > new Date()
) {
    console.log(
      "Account deletion skipped:",
      userId.toString()
    );

    return;
  }

  console.log(
    "Starting permanent account deletion:",
    userId.toString()
  );

  // ========================================
  // 1. COLLECT OWNED STORIES AND HIGHLIGHTS
  // ========================================

  const stories = await Story.find({
    owner: userId,
  }).lean();

  const highlights = await StoryHighlight.find({
    owner: userId,
  }).lean();

  // ========================================
  // 2. DELETE OWNED CLOUDINARY MEDIA FIRST
  // ========================================

  // Delete original story media.
  for (const story of stories) {
    for (const media of story.media || []) {
      await deleteCloudinaryAsset(
        media.publicId,
        media.resourceType || "image"
      );
    }
  }

  // Delete only highlight cover media.
  // Embedded highlight story media is not separately
  // deleted because it may reference original story media.
  for (const highlight of highlights) {
    if (highlight.coverPublicId) {
      await deleteCloudinaryAsset(
        highlight.coverPublicId,
        "image"
      );
    }
  }

  // Delete avatar only when it belongs to HEYCHAM avatars.
  if (user.avatar) {
    const match = user.avatar.match(
      /\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/
    );

    if (
      match &&
      match[1].startsWith("heycham/avatars/")
    ) {
      await deleteCloudinaryAsset(
        match[1],
        "image"
      );
    }
  }

  // ========================================
  // 3. DELETE OWNED STORIES
  // ========================================

  await Story.deleteMany({
    owner: userId,
  });

  // Remove deleted user's personal references
  // from stories belonging to other users.
  await Story.updateMany(
    {
      owner: { $ne: userId },
    },
    {
      $pull: {
        allowedUsers: userId,
        views: {
          user: userId,
        },
        likes: {
          user: userId,
        },
        mentions: userId,
      },
    }
  );

  // ========================================
  // 4. DELETE OWNED HIGHLIGHTS
  // ========================================

  await StoryHighlight.deleteMany({
    owner: userId,
  });

  // Remove deleted user from other highlight audiences.
  await StoryHighlight.updateMany(
    {
      owner: { $ne: userId },
    },
    {
      $pull: {
        allowedUsers: userId,
      },
    }
  );

  // ========================================
  // 5. PRESERVE AND ANONYMIZE CHAT MESSAGES
  // ========================================

  await Message.updateMany(
    {
      sender: userId,
    },
    {
      $set: {
        sender: null,
        senderDeleted: true,
        senderNameSnapshot: "Deleted Account",
      },
    }
  );

  // Remove personal references from messages.
  await Message.updateMany(
    {},
    {
      $pull: {
        reactions: {
          user: userId,
        },
        savedBy: userId,
        deletedFor: userId,
        viewedBy: userId,
        missedCallSeenBy: userId,
      },
    }
  );

  // Remove deleted user as receiver.
  await Message.updateMany(
    {
      receiver: userId,
    },
    {
      $set: {
        receiver: null,
      },
    }
  );

  // ========================================
  // 6. PRESERVE CONVERSATIONS
  // ========================================

  // Clean only conversations containing message requests
  // involving this user.
  await Conversation.updateMany(
    {
      $or: [
        {
          messageRequestSender: userId,
        },
        {
          messageRequestReceiver: userId,
        },
      ],
    },
    {
      $unset: {
        messageRequestSender: "",
        messageRequestReceiver: "",
      },
    }
  );

  // Remove deleted user's personal conversation settings.
  await Conversation.updateMany(
    {},
    {
      $pull: {
        participantSettings: {
          user: userId,
        },
        groupAdmins: userId,
        messageRequestHiddenFor: userId,
      },
    }
  );

  // IMPORTANT:
  // Do not delete conversations.
  // Do not delete participants or participantKey.
  // Preserve group and one-to-one chat history.

  // ========================================
  // 7. DELETE PERSONAL NOTIFICATIONS
  // ========================================

  await Notification.deleteMany({
    $or: [
      {
        recipient: userId,
      },
      {
        sender: userId,
      },
    ],
  });

  // ========================================
  // 8. DELETE PUSH SUBSCRIPTIONS
  // ========================================

  await PushSubscription.deleteMany({
    user: userId,
  });

  // ========================================
  // 9. DELETE SECRET CHAT LOCK
  // ========================================

  await SecretChatLock.deleteMany({
    user: userId,
  });

  // ========================================
  // 10. DELETE PERSONAL FEEDBACK
  // ========================================

  await Feedback.deleteMany({
    user: userId,
  });

    // ========================================
  // REMOVE PERSONAL CALL RECORDS
  // ========================================

  await Call.deleteMany({
    $or: [
      { caller: userId },
      { receiver: userId },
    ],
  });

  // Remove user references from remaining call records.
  await Call.updateMany(
    {
      endedBy: userId,
    },
    {
      $set: {
        endedBy: null,
      },
    }
  );

  await Call.updateMany(
    {},
    {
      $pull: {
        clearedFor: userId,
      },
    }
  );

  // ========================================
  // CLEAN SHARED GAME SESSIONS
  // ========================================

  await GameSession.updateMany(
    {},
    {
      $pull: {
        players: userId,
        hiddenFor: userId,
        scores: {
          player: userId,
        },
        moveHistory: {
          player: userId,
        },
      },
      $unset: {
        // No other player's game data is deleted.
      },
    }
  );

  await GameSession.updateMany(
    {
      currentTurn: userId,
    },
    {
      $set: {
        currentTurn: null,
      },
    }
  );

  await GameSession.updateMany(
    {
      winner: userId,
    },
    {
      $set: {
        winner: null,
      },
    }
  );

  await GameSession.updateMany(
  {
    createdBy: userId,
  },
  {
    $set: {
      createdBy: null,
    },
  }
);

  // ========================================
  // REMOVE PERSONAL GAME PROGRESS
  // ========================================

  await UserPlayStats.deleteMany({
    user: userId,
  });

  await XPTransaction.deleteMany({
    user: userId,
  });

  await PlayZoneAttempt.deleteMany({
    user: userId,
  });

  await KnowledgeAttempt.deleteMany({
    user: userId,
  });

  await MindGameAttempt.deleteMany({
    user: userId,
  });

  // ========================================
  // 11. REMOVE SOCIAL REFERENCES
  // ========================================

  await User.updateMany(
    {
      _id: {
        $ne: userId,
      },
    },
    {
      $pull: {
        followers: userId,
        following: userId,
        closeFriends: userId,
        followRequests: userId,
        rejectedRequests: userId,
        blockedUsers: userId,
      },
    }
  );

  // ========================================
  // 12. FINAL ACCOUNT DELETION
  // ========================================

  // Recheck eligibility immediately before deleting.
  const finalCheck = await User.findOne({
  _id: userId,
  isActive: false,
  deletionScheduledAt: {
    $lte: new Date(),
  },
  deletionProcessingAt: user.deletionProcessingAt,
}).select("_id");

  if (!finalCheck) {
    console.log(
      "Account deletion cancelled during final check:",
      userId.toString()
    );

    return;
  }

  const deletionResult = await User.deleteOne({
    _id: userId,
    isActive: false,
    deletionScheduledAt: {
      $lte: new Date(),
    },
    deletionProcessingAt: user.deletionProcessingAt,
  });

  if (deletionResult.deletedCount !== 1) {
    throw new Error(
      "User document could not be permanently deleted."
    );
  }

  console.log(
    "Permanent account deletion completed:",
    userId.toString()
  );
};

// ==========================================
// PROCESS EXPIRED ACCOUNTS WITH ATOMIC LOCK
// ==========================================

const processExpiredAccounts = async () => {
  if (isRunning) return;

  isRunning = true;

  try {
    const expiredUsers = await User.find({
      isActive: false,
      deletionScheduledAt: {
        $lte: new Date(),
      },
    })
      .select("_id")
      .limit(20)
      .lean();

    for (const candidate of expiredUsers) {
      const processingTime = new Date();

      // Claim account atomically.
      // A stale lock older than 30 minutes can be retried.
      const user = await User.findOneAndUpdate(
        {
          _id: candidate._id,
          isActive: false,
          deletionScheduledAt: {
            $lte: new Date(),
          },
          $or: [
            { deletionProcessingAt: null },
            {
              deletionProcessingAt: {
                $lt: new Date(Date.now() - 30 * 60 * 1000),
              },
            },
          ],
        },
        {
          $set: {
            deletionProcessingAt: processingTime,
          },
        },
        {
          new: true,
        }
      );

      // Another process may already have claimed this account.
      if (!user) continue;

      try {
        await permanentlyDeleteAccount(user);
      } catch (error) {
        console.error(
          "Permanent account deletion failed:",
          user._id.toString(),
          error.message
        );

        // Release lock so the next scheduler run can retry.
        await User.updateOne(
          {
            _id: user._id,
            deletionProcessingAt: processingTime,
          },
          {
            $set: {
              deletionProcessingAt: null,
            },
          }
        );
      }
    }
  } catch (error) {
    console.error(
      "Account deletion scheduler error:",
      error
    );
  } finally {
    isRunning = false;
  }
};

// ==========================================
// START ACCOUNT DELETION SCHEDULER
// ==========================================

const startAccountDeletionScheduler = () => {
  processExpiredAccounts();

  cron.schedule(
    "*/15 * * * *",
    processExpiredAccounts,
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log(
    "Account Deletion Scheduler started."
  );
};

module.exports = {
  startAccountDeletionScheduler,
};

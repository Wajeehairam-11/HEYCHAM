const User = require("../models/User");
const crypto = require("crypto");
const { sendVerificationEmail } = require("../services/adminEmailService");
const cloudinary = require("../config/cloudinary");
const Notification = require("../models/Notification");
const bcrypt = require("bcryptjs");
const sharp = require("sharp");
const {
  createNotification,
} = require("../services/notificationService");
const Story = require("../models/Story");

const getProfileData = (user) => {
  const data = user.toJSON();

  data.name = data.name || data.fullName || "";
  data.followersCount = data.followers?.length || 0;
  data.followingCount = data.following?.length || 0;

  return data;
};

// REQUEST EMAIL CHANGE OTP
exports.requestEmailChange = async (req, res) => {
  try {
    const newEmail = String(req.body.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findById(req.user.id)
      .select("+emailChangeOtpHash +emailChangeOtpExpires +emailChangeOtpRequestedAt");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (newEmail === user.email.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "This is already your current email.",
      });
    }

    const existingUser = await User.findOne({
      email: newEmail,
      _id: { $ne: user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    const now = new Date();

    if (
      user.emailChangeOtpRequestedAt &&
      now - user.emailChangeOtpRequestedAt < 60 * 1000
    ) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    user.pendingEmail = newEmail;
    user.emailChangeOtpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");
    user.emailChangeOtpExpires = new Date(now.getTime() + 10 * 60 * 1000);
    user.emailChangeOtpRequestedAt = now;

    await user.save();

    try {
      await sendVerificationEmail({
        to: newEmail,
        subject: "HEYCHAM - Verify Your New Email",
        text: `Your HEYCHAM email verification OTP is ${otp}. It expires in 10 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>HEYCHAM Email Verification</h2>
            <p>Use this OTP to verify your new email address:</p>
            <h1 style="letter-spacing: 8px;">${otp}</h1>
            <p>This OTP expires in 10 minutes.</p>
            <p>If you did not request this change, you can ignore this email.</p>
          </div>
        `,
      });
    } catch (mailError) {
      user.pendingEmail = null;
      user.emailChangeOtpHash = null;
      user.emailChangeOtpExpires = null;
      user.emailChangeOtpRequestedAt = null;
      await user.save();

      console.error("Email change OTP delivery error:", mailError);

      return res.status(500).json({
        success: false,
        message: "Unable to send verification email. Please try again.",
      });
    }

    return res.json({
      success: true,
      message: "Verification OTP sent to your new email.",
    });
  } catch (error) {
    console.error("Request email change error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to request email change.",
    });
  }
};

// VERIFY EMAIL CHANGE OTP
exports.verifyEmailChange = async (req, res) => {
  try {
    const otp = String(req.body.otp || "").trim();

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit OTP.",
      });
    }

    const user = await User.findById(req.user.id).select(
      "+emailChangeOtpHash +emailChangeOtpExpires +emailChangeOtpRequestedAt"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (
      !user.pendingEmail ||
      !user.emailChangeOtpHash ||
      !user.emailChangeOtpExpires
    ) {
      return res.status(400).json({
        success: false,
        message: "No pending email verification found. Request a new OTP.",
      });
    }

    if (user.emailChangeOtpExpires < new Date()) {
      user.pendingEmail = null;
      user.emailChangeOtpHash = null;
      user.emailChangeOtpExpires = null;
      user.emailChangeOtpRequestedAt = null;
      await user.save();

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    if (submittedHash !== user.emailChangeOtpHash) {
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP. Please try again.",
      });
    }

    const existingUser = await User.findOne({
      email: user.pendingEmail,
      _id: { $ne: user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.emailChangeOtpHash = null;
    user.emailChangeOtpExpires = null;
    user.emailChangeOtpRequestedAt = null;

    await user.save();

    return res.json({
      success: true,
      message: "Email address updated successfully!",
      email: user.email,
    });
  } catch (error) {
    console.error("Verify email change error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to verify email.",
    });
  }
};

// GET MY PROFILE
exports.getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Profile not found.",
      });
    }

    return res.json({
      success: true,
      user: getProfileData(user),
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile.",
    });
  }
};

// UPDATE PROFILE
exports.updateProfile = async (req, res) => {
  try {
    const { name, username, bio } = req.body;

    if (name === undefined && username === undefined && bio === undefined) {
      return res.status(400).json({
        success: false,
        message: "No profile changes provided.",
      });
    }

    const updates = {};

    if (name !== undefined) {
      const value = name.trim();

      if (!value || value.length > 60) {
        return res.status(400).json({
          success: false,
          message: "Name must contain 1-60 characters.",
        });
      }

      updates.name = value;
    }

    if (username !== undefined) {
  const displayValue = username.trim();
  const value = displayValue.toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(value)) {
    return res.status(400).json({
      success: false,
      message: "Username must be 3-20 characters using letters, numbers or underscores.",
    });
  }

  const existing = await User.findOne({
    username: value,
    _id: { $ne: req.user.id },
  });

  if (existing) {
    return res.status(409).json({
      success: false,
      message: "Username is already taken.",
    });
  }

  updates.username = value;
  updates.usernameDisplay = displayValue;
}

    if (bio !== undefined) {
      if (bio.length > 160) {
        return res.status(400).json({
          success: false,
          message: "Bio cannot exceed 160 characters.",
        });
      }

      updates.bio = bio.trim();
    }

    await User.updateOne(
      { _id: req.user.id },
      { $set: updates },
      { runValidators: true }
    );

    const updatedUser = await User.findById(req.user.id);

    return res.json({
      success: true,
      message: "Profile updated successfully!",
      user: getProfileData(updatedUser),
    });
  } catch (error) {
    console.error("Profile update error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Username is already taken.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update profile.",
    });
  }
};

// UPLOAD PROFILE PHOTO
exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image.",
      });
    }

    // Compress and resize profile image
const optimizedImage = await sharp(req.file.buffer)
  .rotate()
  .resize(500, 500, {
    fit: "cover",
    position: "attention",
  })
  .webp({
    quality: 80,
    effort: 4,
  })
  .toBuffer();

// Upload optimized image to Cloudinary
const uploadResult = await cloudinary.uploader.upload(
  `data:image/webp;base64,${optimizedImage.toString("base64")}`,
  {
    folder: "heycham/avatars",
    resource_type: "image",
    timeout: 120000,
  }
);

    await User.updateOne(
      { _id: req.user.id },
      { $set: { avatar: uploadResult.secure_url } }
    );

    const updatedUser = await User.findById(req.user.id);

    return res.json({
      success: true,
      message: "Profile photo updated!",
      user: getProfileData(updatedUser),
    });
  } catch (error) {
    console.error("Avatar upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload profile photo.",
    });
  }
};

// DELETE PROFILE PHOTO
exports.deleteAvatar = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.avatar) {
      return res.status(400).json({
        success: false,
        message: "No profile photo to remove.",
      });
    }

    // Extract Cloudinary public ID
    const match = user.avatar.match(
      /\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/
    );

    if (match && match[1].startsWith("heycham/avatars/")) {
      await cloudinary.uploader.destroy(match[1], {
        resource_type: "image",
      });
    }

    user.avatar = "";
    await user.save();

    return res.json({
      success: true,
      message: "Profile photo removed successfully.",
      user: getProfileData(user),
    });

  } catch (error) {
    console.error("Delete avatar error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove profile photo.",
    });
  }
};

// GET FOLLOWERS / FOLLOWING LIST
exports.getFollowersFollowing = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const { username, list } = req.params;

    if (!["followers", "following"].includes(list)) {
      return res.status(400).json({
        success: false,
        message: "Invalid list type.",
      });
    }

    const targetUser = await User.findOne({
      username: username.toLowerCase(),
    }).select("_id username isPrivate followers following blockedUsers");

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const targetUserId = targetUser._id.toString();
    const isOwnProfile = targetUserId === currentUserId;

    if (!isOwnProfile) {
      const currentUser = await User.findById(currentUserId)
        .select("blockedUsers");

      const blockedByMe = (currentUser?.blockedUsers || []).some(
        id => id.toString() === targetUserId
      );

      const blockedMe = (targetUser.blockedUsers || []).some(
        id => id.toString() === currentUserId
      );

      if (blockedByMe || blockedMe) {
        return res.status(403).json({
          success: false,
          blocked: true,
          message: "This list is unavailable.",
        });
      }
    }

    const isApprovedFollower = (targetUser.followers || []).some(
      id => id.toString() === currentUserId
    );

    // PRIVATE ACCOUNT: ONLY OWNER AND APPROVED FOLLOWERS
    if (
      targetUser.isPrivate &&
      !isOwnProfile &&
      !isApprovedFollower
    ) {
      return res.status(403).json({
        success: false,
        private: true,
        message: "Follow this account to see this list.",
      });
    }

    const ids =
      list === "followers"
        ? targetUser.followers
        : targetUser.following;

    const users = await User.find({
      _id: { $in: ids },
      isActive: { $ne: false },
      blockedUsers: { $ne: targetUser._id },
    }).select("_id name fullName username usernameDisplay avatar isVerified");

    // Preserve the actual followers/following order
    const userMap = new Map(
      users.map(user => [user._id.toString(), user])
    );

    const orderedUsers = ids
      .map(id => userMap.get(id.toString()))
      .filter(Boolean)
      .map(user => ({
        _id: user._id,
        name: user.name || user.fullName || "",
        username: user.username,
        usernameDisplay: user.usernameDisplay || user.username,
        avatar: user.avatar || "",
        isVerified: user.isVerified || false,
      }));

    return res.json({
      success: true,
      list,
      count: orderedUsers.length,
      users: orderedUsers,
    });
  } catch (error) {
    console.error("Followers/following list error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load this list.",
    });
  }
};

// GET PUBLIC PROFILE
exports.getPublicProfile = async (req, res) => {
  try {
    const currentUserId = req.user.id;

    const user = await User.findOne({
      username: req.params.username.toLowerCase(),
    }).select(
      "_id name fullName username avatar bio followers following followRequests blockedUsers isVerified isPrivate"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const targetUserId = user._id.toString();
    const isOwnProfile = targetUserId === currentUserId;

    let isBlockedByMe = false;
    let blockedMe = false;

    if (!isOwnProfile) {
      const currentUser = await User.findById(currentUserId)
        .select("blockedUsers");

      isBlockedByMe = (currentUser?.blockedUsers || []).some(
        (id) => id.toString() === targetUserId
      );

      blockedMe = (user.blockedUsers || []).some(
        (id) => id.toString() === currentUserId
      );

      // If the other user blocked you, their profile remains unavailable.
      if (blockedMe) {
        return res.status(403).json({
          success: false,
          blocked: true,
          message: "This profile is unavailable.",
        });
      }
    }

    const isFollowing = (user.followers || []).some(
      (id) => id.toString() === currentUserId
    );

    const isRequested = (user.followRequests || []).some(
      (id) => id.toString() === currentUserId
    );

    let followStatus = "not_following";

    if (isOwnProfile) {
      followStatus = "own_profile";
    } else if (isBlockedByMe) {
      followStatus = "blocked";
    } else if (isFollowing) {
      followStatus = "following";
    } else if (isRequested) {
      followStatus = "requested";
    }

    return res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name || user.fullName || "",
        username: user.username,
        avatar: user.avatar || "",
        bio: user.bio || "",
        followersCount: user.followers.length,
        followingCount: user.following.length,
        isFollowing,
        isOwnProfile,
        isBlockedByMe,
        isPrivate: user.isPrivate || false,
        followStatus,
        isVerified: user.isVerified || false,
      },
    });
  } catch (error) {
    console.error("Public profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load profile.",
    });
  }
};

// FOLLOW USER / SEND FOLLOW REQUEST
exports.followUser = async (req, res) => {
  try {
    const targetUser = await User.findOne({
      username: req.params.username.toLowerCase(),
    }).select("_id followers followRequests blockedUsers isPrivate");

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const currentUserId = req.user.id;
    const targetUserId = targetUser._id.toString();

    if (targetUserId === currentUserId) {
      return res.status(400).json({
        success: false,
        message: "You cannot follow yourself.",
      });
    }

    const currentUser = await User.findById(currentUserId)
      .select("blockedUsers");

    const blockedByMe = (currentUser?.blockedUsers || []).some(
      id => id.toString() === targetUserId
    );

    const blockedMe = (targetUser.blockedUsers || []).some(
      id => id.toString() === currentUserId
    );

    if (blockedByMe || blockedMe) {
      return res.status(403).json({
        success: false,
        blocked: true,
        message: "You cannot follow this user.",
      });
    }

    const alreadyFollowing = targetUser.followers.some(
      id => id.toString() === currentUserId
    );

    if (alreadyFollowing) {
      return res.status(400).json({
        success: false,
        message: "You are already following this user.",
      });
    }

    const alreadyRequested = targetUser.followRequests.some(
      id => id.toString() === currentUserId
    );

    if (alreadyRequested) {
      return res.json({
        success: true,
        status: "requested",
        message: "Follow request already sent.",
      });
    }

    const io = req.app.get("io");

    // PUBLIC ACCOUNT: FOLLOW IMMEDIATELY + NOTIFY
    if (!targetUser.isPrivate) {
      await Promise.all([
        User.updateOne(
          { _id: targetUser._id },
          { $addToSet: { followers: currentUserId } }
        ),
        User.updateOne(
          { _id: currentUserId },
          { $addToSet: { following: targetUser._id } }
        ),
      ]);

      try {
        await createNotification({
          recipient: targetUser._id,
          sender: currentUserId,
          type: "new_follower",
          title: "New Follower",
          message: "started following you.",
          relatedId: currentUserId,
          navigation: {
            page: "pulse",
            tab: "activity",
          },
          io,
        });
      } catch (notificationError) {
        console.error(
          "New follower notification error:",
          notificationError
        );
      }

      return res.json({
        success: true,
        status: "following",
        message: "You are now following this user.",
      });
    }

    // PRIVATE ACCOUNT: SEND FOLLOW REQUEST + NOTIFY
    await User.updateOne(
      { _id: targetUser._id },
      { $addToSet: { followRequests: currentUserId } }
    );

    try {
      await createNotification({
        recipient: targetUser._id,
        sender: currentUserId,
        type: "follow_request",
        title: "New Follow Request",
        message: "sent you a follow request.",
        relatedId: currentUserId,
        navigation: {
          page: "pulse",
          username: req.params.username,
          tab: "requests",
        },
        io,
      });
    } catch (notificationError) {
      console.error(
        "Follow notification error:",
        notificationError
      );
    }

    return res.json({
      success: true,
      status: "requested",
      message: "Follow request sent successfully.",
    });

  } catch (error) {
    console.error("Follow error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update follow status.",
    });
  }
};
 


// UNFOLLOW USER
exports.unfollowUser = async (req, res) => {
  try {
    const targetUser = await User.findOne({
      username: req.params.username.toLowerCase(),
    }).select("_id");

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (targetUser._id.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "Invalid request.",
      });
    }

    const currentUserId = req.user.id;
    const targetUserId = targetUser._id.toString();

    const result = await Promise.all([
      User.updateOne(
        { _id: currentUserId },
        { $pull: { following: targetUser._id } }
      ),
      User.updateOne(
        { _id: targetUser._id },
        { $pull: { followers: currentUserId } }
      ),
    ]);

    const wasFollowing =
      result[0].modifiedCount > 0 || result[1].modifiedCount > 0;

   if (wasFollowing) {
  try {
    const io = req.app.get("io");

    await createNotification({
      recipient: targetUser._id,
      sender: currentUserId,
      type: "unfollow",
      title: "Unfollowed You",
      message: "unfollowed you.",
      relatedId: currentUserId,
      navigation: {
        page: "profile",
      },
      io,
    });
  } catch (notificationError) {
    console.error("Unfollow notification error:", notificationError);
  }
}

    return res.json({
      success: true,
      message: "Unfollowed successfully.",
    });
  } catch (error) {
    console.error("Unfollow error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to unfollow user.",
    });
  }
};

// SEARCH REAL USERS
exports.searchUsers = async (req, res) => {
  try {
    const query = (req.query.q || "").trim();

    if (query.length < 2) {
      return res.json({ success: true, users: [] });
    }

    const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(safeQuery, "i");

    const currentUser = await User.findById(req.user.id)
      .select("_id following blockedUsers")
      .lean();

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const users = await User.find({
      _id: { $ne: req.user.id },
      isActive: { $ne: false },
      $or: [
        { username: regex },
        { name: regex },
        { fullName: regex },
      ],
    })
      .select(
        "_id name fullName username avatar bio followers following followRequests isVerified isPrivate closeFriends blockedUsers email"
      )
      .limit(30)
      .lean();

    const followingIds = new Set(
      (currentUser.following || []).map(id => id.toString())
    );

    const viewerId = currentUser._id.toString();

    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

    const stories = await Story.find({
      owner: { $in: users.map(person => person._id) },
      expiresAt: { $gt: new Date() },
      isArchived: false,
    })
      .populate(
        "owner",
        "_id email isPrivate followers blockedUsers closeFriends"
      )
      .lean();

    const visibleStoryOwners = new Set();

    for (const story of stories) {
      const owner = story.owner;

      if (!owner) continue;

      const ownerId = owner._id.toString();

      const ownerBlockedViewer = (owner.blockedUsers || []).some(
        id => id.toString() === viewerId
      );

      const viewerBlockedOwner = (currentUser.blockedUsers || []).some(
        id => id.toString() === ownerId
      );

      if (ownerBlockedViewer || viewerBlockedOwner) continue;

      const isAdminStory = Boolean(
        adminEmail &&
        owner.email?.toLowerCase() === adminEmail
      );

      let canView = isAdminStory;

      const isFollower = (owner.followers || []).some(
        id => id.toString() === viewerId
      );

      if (!canView) {
        if (owner.isPrivate && !isFollower) continue;

        if (story.audience === "followers" && !isFollower) {
          continue;
        }

        if (story.audience === "close_friends") {
          const isCloseFriend = (owner.closeFriends || []).some(
            id => id.toString() === viewerId
          );

          if (!isCloseFriend) continue;
        }

        if (story.audience === "selected") {
          const isSelected = (story.allowedUsers || []).some(
            id => id.toString() === viewerId
          );

          if (!isSelected) continue;
        }

        canView = true;
      }

      if (canView) {
        visibleStoryOwners.add(ownerId);
      }
    }

    const results = users.map(person => {
      const id = person._id.toString();

      const isFollowing = followingIds.has(id);

      const isRequested = (person.followRequests || []).some(
        requestId => requestId.toString() === viewerId
      );

      let followStatus = "not_following";

      if (isFollowing) {
        followStatus = "following";
      } else if (isRequested) {
        followStatus = "requested";
      }

      return {
        _id: person._id,
        name: person.name || person.fullName || "",
        username: person.username,
        avatar: person.avatar || "",
        bio: person.bio || "",
        followersCount: person.followers?.length || 0,
        isVerified: person.isVerified || false,
        isPrivate: person.isPrivate || false,
        isFollowing,
        followStatus,
        hasActiveStory: visibleStoryOwners.has(id),
      };
    });

    return res.json({
      success: true,
      users: results,
    });

  } catch (error) {
    console.error("User search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search users.",
    });
  }
};

// GET RECEIVED FOLLOW REQUESTS + NEW PUBLIC FOLLOWERS
exports.getFollowRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findById(userId)
      .select("followRequests")
      .populate({
        path: "followRequests",
        select: "name fullName username avatar bio isVerified",
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Actual pending requests from private accounts
    const requests = (user.followRequests || [])
      .filter(Boolean)
      .map((request) => ({
        _id: request._id,
        name: request.name || request.fullName || "",
        username: request.username,
        avatar: request.avatar || "",
        bio: request.bio || "",
        isVerified: request.isVerified || false,
        type: "request",
      }));

    // New followers from public accounts
    const notifications = await Notification.find({
      recipient: userId,
      type: "new_follower",
    })
      .sort({ createdAt: -1 })
      .populate(
        "sender",
        "name fullName username avatar bio isVerified"
      )
      .lean();

    const newFollowers = notifications
      .filter((item) => item.sender)
      .map((item) => ({
        _id: item.sender._id,
        name: item.sender.name || item.sender.fullName || "",
        username: item.sender.username,
        avatar: item.sender.avatar || "",
        bio: item.sender.bio || "",
        isVerified: item.sender.isVerified || false,
        type: "new_follower",
        notificationId: item._id,
        createdAt: item.createdAt,
      }));

    return res.json({
      success: true,
      requests,
      newFollowers,
    });

  } catch (error) {
    console.error("Get follow requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load follow requests.",
    });
  }
};

// ACCEPT FOLLOW REQUEST
exports.acceptFollowRequest = async (req, res) => {
  try {
    const requesterId = req.params.userId;
    const receiverId = req.user.id;

    const receiver = await User.findOneAndUpdate(
      {
        _id: receiverId,
        followRequests: requesterId,
      },
      {
        $pull: { followRequests: requesterId },
        $addToSet: { followers: requesterId },
      },
      { new: true }
    );

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Follow request not found.",
      });
    }

    await User.updateOne(
      { _id: requesterId },
      { $addToSet: { following: receiverId } }
    );

   // Notify the person who sent the request
try {
  const io = req.app.get("io");

  await createNotification({
    recipient: requesterId,
    sender: receiverId,
    type: "follow_accepted",
    title: "Follow Request Accepted",
    message: "accepted your follow request. You are now connected!",
    relatedId: receiverId,
    navigation: {
      page: "profile",
    },
    io,
  });
} catch (notificationError) {
  console.error("Follow accepted notification error:", notificationError);
}

    return res.json({
      success: true,
      message: "Follow request accepted.",
    });
  } catch (error) {
    console.error("Accept follow request:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to accept follow request.",
    });
  }
};



// REJECT FOLLOW REQUEST
exports.rejectFollowRequest = async (req, res) => {
  try {
    const requesterId = req.params.userId;
    const receiverId = req.user.id;

    const result = await User.updateOne(
      {
        _id: receiverId,
        followRequests: requesterId,
      },
      {
        $pull: { followRequests: requesterId },
        $addToSet: { rejectedRequests: requesterId },
      }
    );

    if (!result.modifiedCount) {
      return res.status(404).json({
        success: false,
        message: "Follow request not found.",
      });
    }

    try {
  const io = req.app.get("io");

  await createNotification({
    recipient: requesterId,
    sender: receiverId,
    type: "follow_rejected",
    title: "Follow Request Declined",
    message: "declined your follow request.",
    relatedId: receiverId,
    navigation: {
      page: "profile",
    },
    io,
  });
} catch (notificationError) {
  console.error("Follow rejection notification error:", notificationError);
}

    return res.json({
      success: true,
      message: "Follow request rejected.",
    });
  } catch (error) {
    console.error("Reject follow request:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject follow request.",
    });
  }
};


// CANCEL SENT FOLLOW REQUEST
exports.cancelFollowRequest = async (req, res) => {
  try {
    const targetUser = await User.findOneAndUpdate(
      {
        _id: req.params.userId,
        followRequests: req.user.id,
      },
      {
        $pull: { followRequests: req.user.id },
      },
      { new: true }
    );

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Follow request not found.",
      });
    }

    return res.json({
      success: true,
      message: "Follow request cancelled.",
    });
  } catch (error) {
    console.error("Cancel follow request:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel follow request.",
    });
  }
};

// BLOCK USER
exports.blockUser = async (req, res) => {
  try {
    const targetUser = await User.findOne({
      username: req.params.username.toLowerCase(),
    }).select("_id");

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const currentUserId = req.user.id;
    const targetUserId = targetUser._id.toString();

    if (currentUserId === targetUserId) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself.",
      });
    }

    // Add user to blocked list and remove existing connections
    await User.findByIdAndUpdate(currentUserId, {
      $addToSet: { blockedUsers: targetUser._id },
      $pull: {
        following: targetUser._id,
        followers: targetUser._id,
        followRequests: targetUser._id,
      },
    });

    // Remove current user from target user's connections
    await User.updateOne(
      { _id: targetUser._id },
      {
        $pull: {
          following: currentUserId,
          followers: currentUserId,
          followRequests: currentUserId,
        },
      }
    );

    return res.json({
      success: true,
      message: "User blocked successfully.",
    });

  } catch (error) {
    console.error("Block user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to block user.",
    });
  }
};

// UNBLOCK USER
exports.unblockUser = async (req, res) => {
  try {
    const targetUser = await User.findOne({
      username: req.params.username.toLowerCase(),
    }).select("_id");

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const currentUserId = req.user.id;
    const targetUserId = targetUser._id.toString();

    if (currentUserId === targetUserId) {
      return res.status(400).json({
        success: false,
        message: "Invalid unblock request.",
      });
    }

    const result = await User.updateOne(
      {
        _id: currentUserId,
        blockedUsers: targetUser._id,
      },
      {
        $pull: {
          blockedUsers: targetUser._id,
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(400).json({
        success: false,
        message: "This user is not blocked.",
      });
    }

    return res.json({
      success: true,
      message: "User unblocked successfully.",
    });
  } catch (error) {
    console.error("Unblock user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to unblock user.",
    });
  }
};
const SUPPORTED_LANGUAGES = [
  "en", "hi", "te", "ur", "ar",
  "bn", "ta", "kn", "ml", "mr", "fr", "es",
];

const CHAT_FONT_STYLES = [
  "modern", "rounded", "elegant", "handwritten", "classic",
];

const CHAT_FONT_SIZES = [
  "small", "medium", "large", "extra-large",
];

const DISAPPEARING_MODES = [
  "off", "view_once", "24_hours", "after_seen",
];

// GET SETTINGS
exports.getSettings = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("settings isPrivate");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const s = user.settings || {};

    return res.json({
      success: true,
      settings: {
        language: s.language || "en",
        activityStatus: s.activityStatus ?? true,
        typingIndicator: s.typingIndicator ?? true,
        theme: s.theme || "light",
        sounds: s.sounds ?? true,

        soundPreferences: {
          incomingMessage: s.soundPreferences?.incomingMessage ?? true,
          messageSent: s.soundPreferences?.messageSent ?? true,
          notifications: s.soundPreferences?.notifications ?? true,
          calls: s.soundPreferences?.calls ?? true,
        },

        chatDefaults: {
          fontStyle: s.chatDefaults?.fontStyle || "modern",
          fontSize: s.chatDefaults?.fontSize || "medium",
          wallpaper: s.chatDefaults?.wallpaper || "default",
          disappearingMode: s.chatDefaults?.disappearingMode || "off",
        },

        notifications: {
  messages: s.notifications?.messages ?? true,

  friendRequests: s.notifications?.friendRequests ?? true,
  messageRequests: s.notifications?.messageRequests ?? true,

  voiceCalls: s.notifications?.voiceCalls ?? true,
  videoCalls: s.notifications?.videoCalls ?? true,

  likes: s.notifications?.likes ?? true,
  comments: s.notifications?.comments ?? true,
  mentions: s.notifications?.mentions ?? true,

  follows: s.notifications?.follows ?? true,
  stories: s.notifications?.stories ?? true,

  gameInvites: s.notifications?.gameInvites ?? true,
  streaks: s.notifications?.streaks ?? true,
},

        appLockEnabled: s.appLockEnabled ?? false,
        isPrivate: user.isPrivate ?? false,
      },
    });
  } catch (error) {
    console.error("Get settings error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load settings.",
    });
  }
};


// UPDATE SETTINGS
exports.updateSettings = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const body = req.body;

    if (body.language !== undefined) {
      if (!SUPPORTED_LANGUAGES.includes(body.language)) {
        return res.status(400).json({
          success: false,
          message: "Invalid language.",
        });
      }
      user.settings.language = body.language;
    }

    if (body.theme !== undefined) {
      if (!["light", "dark"].includes(body.theme)) {
        return res.status(400).json({
          success: false,
          message: "Invalid theme.",
        });
      }
      user.settings.theme = body.theme;
    }

    if (typeof body.activityStatus === "boolean") {
      user.settings.activityStatus = body.activityStatus;
    }

    if (typeof body.typingIndicator === "boolean") {
      user.settings.typingIndicator = body.typingIndicator;
    }

    if (typeof body.sounds === "boolean") {
      user.settings.sounds = body.sounds;
    }

    if (typeof body.isPrivate === "boolean") {
      user.isPrivate = body.isPrivate;
    }

    // Notification preferences
    if (body.notifications && typeof body.notifications === "object") {
      const allowed = [
  "messages",
  "friendRequests",
  "messageRequests",
  "voiceCalls",
  "videoCalls",
  "likes",
  "comments",
  "mentions",
  "follows",
  "stories",
  "gameInvites",
  "streaks",
];

      for (const key of allowed) {
        if (typeof body.notifications[key] === "boolean") {
          user.settings.notifications[key] = body.notifications[key];
        }
      }
    }

    // Individual sound preferences
    if (
      body.soundPreferences &&
      typeof body.soundPreferences === "object"
    ) {
      const allowed = [
        "incomingMessage",
        "messageSent",
        "notifications",
        "calls",
      ];

      for (const key of allowed) {
        if (typeof body.soundPreferences[key] === "boolean") {
          user.settings.soundPreferences[key] =
            body.soundPreferences[key];
        }
      }
    }

    // Chat defaults
    if (body.chatDefaults && typeof body.chatDefaults === "object") {
      const defaults = body.chatDefaults;

      if (defaults.fontStyle !== undefined) {
        if (!CHAT_FONT_STYLES.includes(defaults.fontStyle)) {
          return res.status(400).json({
            success: false,
            message: "Invalid chat font style.",
          });
        }
        user.settings.chatDefaults.fontStyle = defaults.fontStyle;
      }

      if (defaults.fontSize !== undefined) {
        if (!CHAT_FONT_SIZES.includes(defaults.fontSize)) {
          return res.status(400).json({
            success: false,
            message: "Invalid chat font size.",
          });
        }
        user.settings.chatDefaults.fontSize = defaults.fontSize;
      }

      if (defaults.disappearingMode !== undefined) {
        if (!DISAPPEARING_MODES.includes(defaults.disappearingMode)) {
          return res.status(400).json({
            success: false,
            message: "Invalid disappearing message duration.",
          });
        }
        user.settings.chatDefaults.disappearingMode =
          defaults.disappearingMode;
      }

      if (defaults.wallpaper !== undefined) {
        if (
          typeof defaults.wallpaper !== "string" ||
          defaults.wallpaper.length > 500
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid wallpaper.",
          });
        }
        user.settings.chatDefaults.wallpaper = defaults.wallpaper;
      }
    }

    await user.save();

    return res.json({
      success: true,
      message: "Settings updated successfully.",
    });
  } catch (error) {
    console.error("Update settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update settings.",
    });
  }
};


// SET APP LOCK PIN
exports.setAppLock = async (req, res) => {
  try {
    const { pin } = req.body;

    if (!/^\d{4,6}$/.test(String(pin || ""))) {
      return res.status(400).json({
        success: false,
        message: "PIN must contain 4 to 6 digits.",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.settings.appLockPinHash = await bcrypt.hash(pin, 12);
    user.settings.appLockEnabled = true;

    await user.save();

    res.json({
      success: true,
      message: "App lock enabled successfully.",
    });
  } catch (error) {
    console.error("Set app lock error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to enable app lock.",
    });
  }
};


// VERIFY APP LOCK PIN
exports.verifyAppLock = async (req, res) => {
  try {
    const { pin } = req.body;

    const user = await User.findById(req.user.id)
      .select("+settings.appLockPinHash");

    if (!user || !user.settings?.appLockEnabled) {
      return res.status(400).json({
        success: false,
        message: "App lock is not enabled.",
      });
    }

    const valid = await bcrypt.compare(
      String(pin || ""),
      user.settings.appLockPinHash
    );

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect PIN.",
      });
    }

    res.json({
      success: true,
      message: "App unlocked successfully.",
    });
  } catch (error) {
    console.error("Verify app lock error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to verify PIN.",
    });
  }
};


// DISABLE APP LOCK
exports.disableAppLock = async (req, res) => {
  try {
    const { pin } = req.body;

    const user = await User.findById(req.user.id)
      .select("+settings.appLockPinHash");

    if (!user || !user.settings?.appLockEnabled) {
      return res.status(400).json({
        success: false,
        message: "App lock is not enabled.",
      });
    }

    const valid = await bcrypt.compare(
      String(pin || ""),
      user.settings.appLockPinHash
    );

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect PIN.",
      });
    }

    user.settings.appLockEnabled = false;
    user.settings.appLockPinHash = "";

    await user.save();

    res.json({
      success: true,
      message: "App lock disabled successfully.",
    });
  } catch (error) {
    console.error("Disable app lock error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to disable app lock.",
    });
  }
};


// GET BLOCKED ACCOUNTS
exports.getBlockedAccounts = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .populate("blockedUsers", "name username avatar");

    res.json({
      success: true,
      blockedUsers: user?.blockedUsers || [],
    });
  } catch (error) {
    console.error("Get blocked accounts error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load blocked accounts.",
    });
  }
};
// SET OR UPDATE MY MOOD
exports.updateMood = async (req, res) => {
  try {
    const { emoji, label, note = "", duration = "24h" } = req.body;

    const allowedMoods = [
      "Happy",
      "Excited",
      "Calm",
      "Loved",
      "Grateful",
      "Tired",
      "Sad",
      "Anxious",
      "Angry",
      "Bored",
      "Motivated",
      "Confused",
    ];

    const allowedDurations = {
      "6h": 6,
      "12h": 12,
      "24h": 24,
    };

    if (
      !emoji ||
      typeof emoji !== "string" ||
      emoji.length > 16 ||
      !allowedMoods.includes(label)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid mood.",
      });
    }

    if (
      typeof note !== "string" ||
      note.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Mood note cannot exceed 100 characters.",
      });
    }

    if (!allowedDurations[duration]) {
      return res.status(400).json({
        success: false,
        message: "Invalid mood duration.",
      });
    }

    const now = new Date();

    const expiresAt = new Date(
      now.getTime() + allowedDurations[duration] * 60 * 60 * 1000
    );

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          mood: {
            emoji,
            label,
            note: note.trim(),
            updatedAt: now,
            expiresAt,
          },
        },
      },
      { new: true, runValidators: true }
    ).select("mood");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.json({
      success: true,
      message: "Your mood has been updated!",
      mood: user.mood,
    });
  } catch (error) {
    console.error("Update mood error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update mood.",
    });
  }
};


// GET MY MOOD AND FRIENDS' MOODS
exports.getMoods = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.id)
      .select("mood following blockedUsers");

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const now = new Date();

    const ownMood =
      currentUser.mood?.expiresAt &&
      currentUser.mood.expiresAt > now
        ? currentUser.mood
        : null;

    const followingIds = currentUser.following || [];

    const blockedIds = (currentUser.blockedUsers || []).map(
      (id) => id.toString()
    );

    const friends = await User.find({
      _id: { $in: followingIds },
      isActive: { $ne: false },
      blockedUsers: { $ne: currentUser._id },
      "mood.expiresAt": { $gt: now },
      "mood.label": { $ne: "" },
    }).select(
      "name fullName username avatar isVerified mood blockedUsers"
    ).lean();

    const friendsMoods = friends
      .filter(
        (friend) =>
          !blockedIds.includes(friend._id.toString())
      )
      .map((friend) => ({
        _id: friend._id,
        name: friend.name || friend.fullName || "",
        username: friend.username,
        avatar: friend.avatar || "",
        isVerified: friend.isVerified || false,
        mood: friend.mood,
      }))
      .sort(
        (a, b) =>
          new Date(b.mood.updatedAt) -
          new Date(a.mood.updatedAt)
      );

    return res.json({
      success: true,
      ownMood,
      friendsMoods,
    });
  } catch (error) {
    console.error("Get moods error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load moods.",
    });
  }
};


// DELETE MY MOOD
exports.deleteMood = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          mood: {
            emoji: "",
            label: "",
            note: "",
            updatedAt: null,
            expiresAt: null,
          },
        },
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.json({
      success: true,
      message: "Mood removed successfully.",
    });
  } catch (error) {
    console.error("Delete mood error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove mood.",
    });
  }
};
// DELETE ONE RECEIVED FOLLOW REQUEST
exports.deleteReceivedFollowRequest = async (req, res) => {
  try {
    const result = await User.updateOne(
      {
        _id: req.user.id,
        followRequests: req.params.userId,
      },
      {
        $pull: { followRequests: req.params.userId },
      }
    );

    if (!result.modifiedCount) {
      return res.status(404).json({
        success: false,
        message: "Follow request not found.",
      });
    }

    res.json({ success: true, message: "Request removed." });
  } catch (error) {
    console.error("Delete received request:", error);
    res.status(500).json({ success: false, message: "Unable to remove request." });
  }
};

// CLEAR ALL RECEIVED FOLLOW REQUESTS
exports.clearReceivedFollowRequests = async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user.id },
      { $set: { followRequests: [] } }
    );

    res.json({ success: true, message: "Follow requests cleared." });
  } catch (error) {
    console.error("Clear received requests:", error);
    res.status(500).json({ success: false, message: "Unable to clear requests." });
  }
};
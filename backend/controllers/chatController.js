const mongoose = require("mongoose");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const cloudinary = require("../config/cloudinary");
const {
  createNotification,
} = require("../services/notificationService");
const bcrypt = require("bcryptjs");
const SecretChatLock = require("../models/SecretChatLock");

const getParticipantKey = (id1, id2) =>
  [id1.toString(), id2.toString()].sort().join("_");
// CHECK WHETHER A USER CAN RECEIVE DIRECT MESSAGES
const recipientFollowsSender = async (receiverId, senderId) => {
  const receiver = await User.findById(receiverId)
    .select("followers blockedUsers")
    .lean();

  const sender = await User.findById(senderId)
    .select("blockedUsers")
    .lean();

  if (!receiver || !sender) return false;

  const receiverBlockedSender = (receiver.blockedUsers || []).some(
    (id) => id.toString() === senderId.toString()
  );

  const senderBlockedReceiver = (sender.blockedUsers || []).some(
    (id) => id.toString() === receiverId.toString()
  );

  if (receiverBlockedSender || senderBlockedReceiver) {
    return false;
  }

  return (receiver.followers || []).some(
    (id) => id.toString() === senderId.toString()
  );
};


// CHECK MESSAGE REQUEST PERMISSION
const checkMessageRequestPermission = async (
  conversation,
  senderId,
  receiverId
) => {
  if (conversation.messageRequestStatus === "rejected") {
    return {
      allowed: false,
      message: "This message request was rejected.",
    };
  }

  if (conversation.messageRequestStatus === "pending") {
    return {
      allowed: false,
      message: "Your message request is waiting for approval.",
    };
  }

  if (conversation.messageRequestStatus === "accepted") {
    return { allowed: true, isRequest: false };
  }

  // Preserve existing conversations that already contain messages.
  const existingMessage = await Message.exists({
    conversation: conversation._id,
  });

  if (existingMessage) {
    conversation.messageRequestStatus = "accepted";
    await conversation.save();

    return { allowed: true, isRequest: false };
  }

  const canMessageDirectly = await recipientFollowsSender(
    receiverId,
    senderId
  );

  if (canMessageDirectly) {
    conversation.messageRequestStatus = "accepted";
    await conversation.save();

    return { allowed: true, isRequest: false };
  }

  // First message from a user who is not followed by the receiver.
  conversation.messageRequestStatus = "pending";
  conversation.messageRequestSender = senderId;
  conversation.messageRequestReceiver = receiverId;

  await conversation.save();

  return { allowed: true, isRequest: true };
};

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Validate one complete Unicode emoji (including ZWJ and skin-tone emojis)
const isValidReactionEmoji = (value) => {
  if (typeof value !== "string") return false;

  const emoji = value.trim();

  if (!emoji || Array.from(emoji).length > 32) return false;

  // Must contain an actual emoji character or emoji sequence marker.
  const containsEmoji =
    /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\u20E3]/u.test(
      emoji
    );

  if (!containsEmoji) return false;

  // A reaction must be exactly one complete grapheme.
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });

    const segments = [...segmenter.segment(emoji)];

    return segments.length === 1 && segments[0].segment === emoji;
  }

  return false;
};
// SEARCH USERS
exports.searchUsers = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();

    if (search.length < 2) {
      return res.json({ success: true, users: [] });
    }

    const regex = new RegExp(escapeRegex(search), "i");

    const users = await User.find({
      _id: { $ne: req.user.id },
      isActive: true,
      $or: [
        { username: regex },
        { name: regex },
        { fullName: regex },
      ],
    })
      .select("_id name fullName username avatar lastSeen")
      .limit(20)
      .lean();

    


    const io = req.app.get("io");

    res.json({
      success: true,
      users: users.map((person) => ({
        ...person,
        name: person.name || person.fullName || person.username,
        isOnline: io?.onlineUsers?.has(person._id.toString()) || false,
      })),
    });
  } catch (error) {
    console.error("Search users:", error);
    res.status(500).json({
      success: false,
      message: "Unable to search users.",
    });
  }
};

// CREATE OR OPEN CONVERSATION
exports.getOrCreateConversation = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const otherUserId = req.params.userId;

    if (
      !mongoose.Types.ObjectId.isValid(otherUserId) ||
      otherUserId === currentUserId
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid user.",
      });
    }

    const otherUser = await User.findOne({
      _id: otherUserId,
      isActive: true,
    }).select("_id");

    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const participantKey = getParticipantKey(
      currentUserId,
      otherUserId
    );

    let conversation = await Conversation.findOne({
      participantKey,
    });

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          participants: [currentUserId, otherUserId],
          participantKey,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;

        conversation = await Conversation.findOne({
          participantKey,
        });
      }
    }

    const populated = await Conversation.findById(conversation._id)
      .populate(
        "participants",
        "name fullName username avatar lastSeen"
      )
      .lean();

    const otherParticipant = populated.participants.find(
      (person) => person._id.toString() !== currentUserId
    );

    const io = req.app.get("io");

    res.json({
      success: true,
      conversation: {
        ...populated,
        otherUser: otherParticipant
          ? {
              ...otherParticipant,
              isOnline:
                io?.onlineUsers?.has(otherParticipant._id.toString()) ||
                false,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Create conversation:", error);

    res.status(500).json({
      success: false,
      message: "Unable to open conversation.",
    });
  }
};

// ==========================================
// HEYCHAM GROUP CHAT MANAGEMENT
// ==========================================

// CREATE GROUP
exports.createGroup = async (req, res) => {
  try {
    const currentUserId = req.user.id;

    let { groupName, groupDescription = "", members = [], groupAvatar = "" } =
      req.body;

    groupName = typeof groupName === "string" ? groupName.trim() : "";
    groupDescription =
      typeof groupDescription === "string"
        ? groupDescription.trim()
        : "";

    if (!groupName || groupName.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Group name must contain 1–60 characters.",
      });
    }

    if (!Array.isArray(members)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group members.",
      });
    }

    const memberIds = [
      ...new Set(
        members.map((id) => String(id).trim())
      ),
    ].filter((id) => id !== currentUserId.toString());

    if (memberIds.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Select at least 2 members to create a group.",
      });
    }

    if (memberIds.length > 99) {
      return res.status(400).json({
        success: false,
        message: "A group can have a maximum of 100 members.",
      });
    }

    if (memberIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        success: false,
        message: "One or more selected users are invalid.",
      });
    }

    const users = await User.find({
      _id: { $in: memberIds },
      isActive: true,
    }).select("_id");

    if (users.length !== memberIds.length) {
      return res.status(400).json({
        success: false,
        message: "Some selected users are unavailable.",
      });
    }

    const groupId = new mongoose.Types.ObjectId();

    const allParticipants = [
      currentUserId,
      ...memberIds,
    ];

    const groupMembers = allParticipants.map((userId) => ({
      user: userId,
      role:
        userId.toString() === currentUserId.toString()
          ? "admin"
          : "member",
      joinedAt: new Date(),
      addedBy: currentUserId,
    }));

    const conversation = await Conversation.create({
      _id: groupId,
      participants: allParticipants,
      participantKey: `group_${groupId.toString()}`,

      isGroup: true,
      groupName,
      groupDescription,
      groupAvatar:
        typeof groupAvatar === "string" ? groupAvatar.trim() : "",

      groupCreatedBy: currentUserId,
      groupAdmins: [currentUserId],
      groupMembers,

      groupSettings: {
        onlyAdminsCanSend: false,
        onlyAdminsCanEditInfo: false,
      },
    });

    const populated = await Conversation.findById(conversation._id)
      .populate("participants", "name fullName username avatar")
      .populate("groupAdmins", "name fullName username avatar")
      .lean();

    const io = req.app.get("io");

    allParticipants.forEach((userId) => {
      io?.to(`user:${userId}`).emit("group_created", {
        conversation: populated,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Group created successfully.",
      conversation: populated,
    });
  } catch (error) {
    console.error("Create group:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create group.",
    });
  }
};


// ADD GROUP MEMBERS
exports.addGroupMembers = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { members = [] } = req.body;
    const currentUserId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group.",
      });
    }

    if (!Array.isArray(members) || !members.length) {
      return res.status(400).json({
        success: false,
        message: "Select members to add.",
      });
    }

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: currentUserId,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    const isAdmin = group.groupAdmins.some(
      (id) => id.toString() === currentUserId.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only group admins can add members.",
      });
    }

    const newIds = [
      ...new Set(members.map((id) => String(id))),
    ].filter(
      (id) =>
        mongoose.Types.ObjectId.isValid(id) &&
        !group.participants.some(
          (existing) => existing.toString() === id
        )
    );

    if (!newIds.length) {
      return res.status(400).json({
        success: false,
        message: "No new members selected.",
      });
    }

    if (group.participants.length + newIds.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Group member limit is 100.",
      });
    }

    const users = await User.find({
      _id: { $in: newIds },
      isActive: true,
    }).select("_id");

    if (users.length !== newIds.length) {
      return res.status(400).json({
        success: false,
        message: "Some users are unavailable.",
      });
    }

    newIds.forEach((userId) => {
      group.participants.push(userId);

      group.groupMembers.push({
        user: userId,
        role: "member",
        joinedAt: new Date(),
        addedBy: currentUserId,
      });
    });

    await group.save();

    const populated = await Conversation.findById(group._id)
      .populate("participants", "name fullName username avatar")
      .populate("groupAdmins", "name fullName username avatar")
      .lean();

    const io = req.app.get("io");

    group.participants.forEach((userId) => {
      io?.to(`user:${userId}`).emit("group_members_updated", {
        conversationId: group._id,
        conversation: populated,
      });
    });

    return res.json({
      success: true,
      message: "Members added successfully.",
      conversation: populated,
    });
  } catch (error) {
    console.error("Add group members:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add group members.",
    });
  }
};


// REMOVE GROUP MEMBER
exports.removeGroupMember = async (req, res) => {
  try {
    const { conversationId, userId } = req.params;
    const currentUserId = req.user.id;

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid group or user.",
      });
    }

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: currentUserId,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    const isAdmin = group.groupAdmins.some(
      (id) => id.toString() === currentUserId.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only admins can remove members.",
      });
    }

    if (userId === currentUserId.toString()) {
      return res.status(400).json({
        success: false,
        message: "Use Leave Group to leave the group.",
      });
    }

    const isMember = group.participants.some(
      (id) => id.toString() === userId
    );

    if (!isMember) {
      return res.status(404).json({
        success: false,
        message: "User is not a group member.",
      });
    }

    group.participants.pull(userId);
    group.groupAdmins.pull(userId);

    group.groupMembers = group.groupMembers.filter(
      (item) => item.user.toString() !== userId
    );

    await group.save();

    const io = req.app.get("io");

    io?.to(`user:${userId}`).emit("group_member_removed", {
      conversationId,
    });

    group.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit("group_members_updated", {
        conversationId,
        participants: group.participants,
      });
    });

    return res.json({
      success: true,
      message: "Member removed successfully.",
    });
  } catch (error) {
    console.error("Remove group member:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove group member.",
    });
  }
};


// UPDATE GROUP INFORMATION
exports.updateGroupInfo = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { groupName, groupDescription, groupAvatar } = req.body;

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: req.user.id,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    const isAdmin = group.groupAdmins.some(
      (id) => id.toString() === req.user.id.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only admins can update group information.",
      });
    }

    if (groupName !== undefined) {
      if (
        typeof groupName !== "string" ||
        !groupName.trim() ||
        groupName.trim().length > 60
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid group name.",
        });
      }

      group.groupName = groupName.trim();
    }

    if (groupDescription !== undefined) {
      if (
        typeof groupDescription !== "string" ||
        groupDescription.length > 500
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid group description.",
        });
      }

      group.groupDescription = groupDescription.trim();
    }

    if (groupAvatar !== undefined) {
      if (typeof groupAvatar !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid group avatar.",
        });
      }

      group.groupAvatar = groupAvatar.trim();
    }

    await group.save();

    const populated = await Conversation.findById(group._id)
      .populate("participants", "name fullName username avatar")
      .populate("groupAdmins", "name fullName username avatar")
      .lean();

    const io = req.app.get("io");

    group.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit("group_info_updated", {
        conversation: populated,
      });
    });

    return res.json({
      success: true,
      message: "Group information updated.",
      conversation: populated,
    });
  } catch (error) {
    console.error("Update group info:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update group information.",
    });
  }
};


// LEAVE GROUP
exports.leaveGroup = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user.id;

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: currentUserId,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    group.participants.pull(currentUserId);
    group.groupAdmins.pull(currentUserId);

    group.groupMembers = group.groupMembers.filter(
      (item) => item.user.toString() !== currentUserId.toString()
    );

    if (group.participants.length === 0) {
      await Message.deleteMany({ conversation: group._id });
      await group.deleteOne();

      return res.json({
        success: true,
        message: "Group deleted because no members remain.",
      });
    }

    // If no admins remain, promote the first remaining member.
    if (!group.groupAdmins.length) {
      const nextAdmin = group.participants[0];

      group.groupAdmins.push(nextAdmin);

      const member = group.groupMembers.find(
        (item) => item.user.toString() === nextAdmin.toString()
      );

      if (member) member.role = "admin";
    }

    await group.save();

    const io = req.app.get("io");

    io?.to(`user:${currentUserId}`).emit("group_member_removed", {
      conversationId,
    });

    group.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit("group_members_updated", {
        conversationId,
        participants: group.participants,
      });
    });

    return res.json({
      success: true,
      message: "You left the group.",
    });
  } catch (error) {
    console.error("Leave group:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to leave group.",
    });
  }
};


// MAKE GROUP ADMIN
exports.makeGroupAdmin = async (req, res) => {
  try {
    const { conversationId, userId } = req.params;

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: req.user.id,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    const isAdmin = group.groupAdmins.some(
      (id) => id.toString() === req.user.id.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only admins can manage group admins.",
      });
    }

    const member = group.groupMembers.find(
      (item) => item.user.toString() === userId
    );

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Group member not found.",
      });
    }

    group.groupAdmins.addToSet(userId);
    member.role = "admin";

    await group.save();

    const io = req.app.get("io");

    group.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit("group_admins_updated", {
        conversationId,
        groupAdmins: group.groupAdmins,
      });
    });

    return res.json({
      success: true,
      message: "Group admin promoted.",
    });
  } catch (error) {
    console.error("Make group admin:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to promote group admin.",
    });
  }
};


// REMOVE GROUP ADMIN
exports.removeGroupAdmin = async (req, res) => {
  try {
    const { conversationId, userId } = req.params;

    const group = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: req.user.id,
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found.",
      });
    }

    const isAdmin = group.groupAdmins.some(
      (id) => id.toString() === req.user.id.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Only admins can manage group admins.",
      });
    }

    if (userId === group.groupCreatedBy?.toString()) {
      return res.status(400).json({
        success: false,
        message: "The group creator cannot be demoted.",
      });
    }

    const member = group.groupMembers.find(
      (item) => item.user.toString() === userId
    );

    if (!member || !group.groupAdmins.some(
      (id) => id.toString() === userId
    )) {
      return res.status(404).json({
        success: false,
        message: "Group admin not found.",
      });
    }

    if (group.groupAdmins.length <= 1) {
      return res.status(400).json({
        success: false,
        message: "A group must have at least one admin.",
      });
    }

    group.groupAdmins.pull(userId);
    member.role = "member";

    await group.save();

    const io = req.app.get("io");

    group.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit("group_admins_updated", {
        conversationId,
        groupAdmins: group.groupAdmins,
      });
    });

    return res.json({
      success: true,
      message: "Group admin removed.",
    });
  } catch (error) {
    console.error("Remove group admin:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove group admin.",
    });
  }
};

// ==========================================
// MESSAGE REQUESTS
// ==========================================

// GET INCOMING MESSAGE REQUESTS
exports.getMessageRequests = async (req, res) => {
  
  try {
    const requests = await Conversation.find({
      participants: req.user.id,
      messageRequestStatus: "pending",
      messageRequestReceiver: req.user.id,
      messageRequestHiddenFor: { $ne: req.user.id },
    })
      .populate(
        "participants",
        "name fullName username avatar lastSeen"
      )
      .populate({
        path: "lastMessage",


        select: "text messageType sender createdAt",
      })
      .sort({ updatedAt: -1 })
      .lean();

    const formattedRequests = requests.map((conversation) => {
      const sender = conversation.participants.find(
        (person) =>
          person._id.toString() !== req.user.id.toString()
      );

      return {
        ...conversation,
        sender,
      };
    });

    return res.json({
      success: true,
      requests: formattedRequests,
    });
  } catch (error) {
    console.error("Get message requests:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch message requests.",
    });
  }
};


// ACCEPT MESSAGE REQUEST
exports.acceptMessageRequest = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
      messageRequestStatus: "pending",
      messageRequestReceiver: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Message request not found.",
      });
    }

    conversation.messageRequestStatus = "accepted";
    await conversation.save();

    const senderId = conversation.messageRequestSender;
    const io = req.app.get("io");

    io?.to(`user:${senderId}`).emit("message_request_accepted", {
      conversationId: conversation._id,
    });

    io?.to(`user:${req.user.id}`).emit("message_request_updated", {
      conversationId: conversation._id,
      status: "accepted",
    });

    return res.json({
      success: true,
      message: "Message request accepted.",
      conversation,
    });
  } catch (error) {
    console.error("Accept message request:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to accept message request.",
    });
  }
};


// REJECT MESSAGE REQUEST
exports.rejectMessageRequest = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
      messageRequestStatus: "pending",
      messageRequestReceiver: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Message request not found.",
      });
    }

    conversation.messageRequestStatus = "rejected";
    await conversation.save();

    const io = req.app.get("io");

    io?.to(`user:${req.user.id}`).emit("message_request_updated", {
      conversationId: conversation._id,
      status: "rejected",
    });

    return res.json({
      success: true,
      message: "Message request rejected.",
    });
  } catch (error) {
    console.error("Reject message request:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject message request.",
    });
  }
};

// GET CONVERSATIONS
exports.getConversations = async (req, res) => {
  try {
    const currentUserId = req.user.id;

    const conversations = await Conversation.find({
      participants: currentUserId,

      // Incoming pending requests should appear only in Pulse.
      // Sender can still see their own sent request.
      $or: [
        { messageRequestStatus: { $ne: "pending" } },
        { messageRequestSender: currentUserId },
      ],

      // Exclude chats hidden by the current user.
      participantSettings: {
        $not: {
          $elemMatch: {
            user: currentUserId,
            isHidden: true,
          },
        },
      },
    })
      .populate({
        path: "participants",
        select: "name fullName username avatar lastSeen isActive",
      })
      .populate({
        path: "lastMessage",
        select:
          "text messageType sender receiver createdAt isRead deliveredAt isDeleted callActivity",
      })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();

    const io = req.app.get("io");

    const formatted = await Promise.all(
      conversations.map(async (conversation) => {
        const otherUser = conversation.participants.find(
          (person) => person._id.toString() !== currentUserId.toString()
        );

        const mySettings = conversation.participantSettings?.find(
          (setting) =>
            setting.user?.toString() === currentUserId.toString()
        );

        const unreadCount = await Message.countDocuments({
  conversation: conversation._id,
  sender: { $ne: currentUserId },
  ...(conversation.isGroup
    ? { readBy: { $ne: currentUserId } }
    : { receiver: currentUserId, isRead: false }),
  isDeleted: false,
  deletedForEveryone: false,
  deletedFor: { $ne: currentUserId },
  ...(mySettings?.clearedAt
    ? { createdAt: { $gt: mySettings.clearedAt } }
    : {}),
});

console.log("UNREAD DEBUG:", {
  currentUserId: currentUserId.toString(),
  conversationId: conversation._id.toString(),
  unreadCount,
});

        const missedCallCount = await Message.countDocuments({
          conversation: conversation._id,
          messageType: "missed_call",
          "callActivity.status": "missed",
          receiver: currentUserId,
          missedCallSeenBy: { $ne: currentUserId },
          ...(mySettings?.clearedAt
            ? { createdAt: { $gt: mySettings.clearedAt } }
            : {}),
        });

        return {
          ...conversation,
                    displayName: conversation.isGroup
            ? conversation.groupName
            : otherUser?.name ||
              otherUser?.fullName ||
              otherUser?.username ||
              "Unknown User",

          isGroup: conversation.isGroup || false,
          unreadCount,
          missedCallCount,
          otherUser: otherUser
            ? {
                ...otherUser,
                name:
                  otherUser.name ||
                  otherUser.fullName ||
                  otherUser.username,
                isOnline:
                  io?.onlineUsers?.has(otherUser._id.toString()) || false,
              }
            : null,
        };
      })
    );

    const totalUnreadCount = formatted.reduce(
      (total, conversation) => total + conversation.unreadCount,
      0
    );

    return res.json({
      success: true,
      conversations: formatted,
      totalUnreadCount,
    });
  } catch (error) {
    console.error("Get conversations:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversations.",
    });
  }
};

// GET HIDDEN CHATS
exports.getHiddenChats = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user.id,
      participantSettings: {
        $elemMatch: {
          user: req.user.id,
          isHidden: true,
        },
      },
    })
      .populate({
        path: "participants",
        select: "name fullName username avatar lastSeen isActive",
      })
      .populate({
        path: "lastMessage",
        select: "text messageType sender createdAt isRead deliveredAt isDeleted callActivity",
      })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();

    const io = req.app.get("io");

    const formatted = conversations.map((conversation) => {
      const otherUser = conversation.participants.find(
        (person) => person._id.toString() !== req.user.id
      );

      return {
        ...conversation,
        otherUser: otherUser
          ? {
              ...otherUser,
              name:
                otherUser.name ||
                otherUser.fullName ||
                otherUser.username,
              isOnline:
                io?.onlineUsers?.has(otherUser._id.toString()) || false,
            }
          : null,
      };
    });

    return res.json({
      success: true,
      conversations: formatted,
    });
  } catch (error) {
    console.error("Get hidden chats:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch hidden chats.",
    });
  }
};

// GET MESSAGES
exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    // Get current user's individual chat settings.
    const mySettings = conversation.participantSettings?.find(
      (item) => item.user?.toString() === req.user.id.toString()
    );

    // Hide messages created before or at the time chat was cleared.
    const messageFilter = {
      conversation: conversationId,
      isDeleted: false,
      deletedFor: { $ne: req.user.id },
      ...(mySettings?.clearedAt
        ? { createdAt: { $gt: mySettings.clearedAt } }
        : {}),
    };

    // Return latest 200 messages in chronological order.
    const messages = await Message.find(messageFilter)
  .populate("sender", "name fullName username avatar")
  .populate({
    path: "replyTo",
    select: "text messageType sender isDeleted mediaName",
    populate: {
      path: "sender",
      select: "name fullName username avatar",
    },
  })
  .sort({ createdAt: -1 })
  .limit(200)
  .lean();
    messages.reverse();

    return res.json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get messages:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch messages.",
    });
  }
};
// SEND MESSAGE
exports.sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text, replyTo } = req.body;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.trim().length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1–5000 characters.",
      });
    }
let replyMessage = null;

if (replyTo) {
  if (!mongoose.Types.ObjectId.isValid(replyTo)) {
    return res.status(400).json({
      success: false,
      message: "Invalid reply message.",
    });
  }

  replyMessage = await Message.findOne({
    _id: replyTo,
    conversation: conversationId,
    isDeleted: false,
    deletedForEveryone: false,
    deletedFor: { $ne: req.user.id },
  });

  if (!replyMessage) {
    return res.status(404).json({
      success: false,
      message: "Original message not found.",
    });
  }
}

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

        // =====================================
    // GROUP MESSAGE HANDLING
    // =====================================
    if (conversation.isGroup) {
      const currentUserId = req.user.id;

      // Check admin-only messaging permission
      const isAdmin = conversation.groupAdmins.some(
        (id) => id.toString() === currentUserId.toString()
      );

      if (
        conversation.groupSettings?.onlyAdminsCanSend &&
        !isAdmin
      ) {
        return res.status(403).json({
          success: false,
          message: "Only group admins can send messages.",
        });
      }

      const io = req.app.get("io");

      const otherMembers = conversation.participants.filter(
        (id) => id.toString() !== currentUserId.toString()
      );

      const onlineMembers = otherMembers.filter(
        (id) => io?.onlineUsers?.has(id.toString())
      );

      const sender = await User.findById(currentUserId)
        .select("name fullName username")
        .lean();

      const senderName =
        sender?.name ||
        sender?.fullName ||
        sender?.username ||
        "Someone";

      const message = await Message.create({
        conversation: conversation._id,
        sender: currentUserId,
        receiver: null,
        text: text.trim(),
        messageType: "text",
        replyTo: replyMessage?._id || null,

        deliveredTo: onlineMembers,
        readBy: [currentUserId],

        deliveredAt:
          onlineMembers.length === otherMembers.length
            ? new Date()
            : null,
      });

      conversation.lastMessage = message._id;
      conversation.lastMessageAt = message.createdAt;

      await conversation.save();

      const populatedMessage = await Message.findById(message._id)
        .populate("sender", "name fullName username avatar")
        .lean();

      // Send message to every other group member
      for (const memberId of otherMembers) {
        io?.to(`user:${memberId}`).emit(
          "new_message",
          populatedMessage
        );

        try {
          await createNotification({
            recipient: memberId,
            sender: currentUserId,
            type: "message",
            title: conversation.groupName || "Group Message",
            message: `${senderName}: ${text.trim()}`,
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });
        } catch (notificationError) {
          console.error(
            "Group notification error:",
            notificationError
          );
        }
      }

      // Update sender's chat
      io?.to(`user:${currentUserId}`).emit(
        "new_message",
        populatedMessage
      );

      return res.status(201).json({
        success: true,
        message: populatedMessage,
      });
    }

    // Existing one-to-one messaging continues below

    const receiverId = conversation.participants.find(
      (id) => id.toString() !== req.user.id
    );

    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation participants.",
      });
    }

// Check whether the receiver has hidden this conversation
const receiverHasHiddenChat = conversation.participantSettings?.some(
  (setting) =>
    setting.user?.toString() === receiverId.toString() &&
    setting.isHidden === true
);

const requestPermission = await checkMessageRequestPermission(
  conversation,
  req.user.id,
  receiverId
);

if (!requestPermission.allowed) {
  return res.status(403).json({
    success: false,
    message: requestPermission.message,
    requestStatus: conversation.messageRequestStatus,
  });
}

    const io = req.app.get("io");

    const receiverOnline =
      io?.onlineUsers?.has(receiverId.toString()) || false;

    const message = await Message.create({
  conversation: conversation._id,
  sender: req.user.id,
  receiver: receiverId,
  text: text.trim(),
  messageType: "text",
  replyTo: replyMessage?._id || null,
  deliveredAt: receiverOnline ? new Date() : null,
});

console.log("SAVED MESSAGE STATUS:", {
  sender: message.sender?.toString(),
  receiver: message.receiver?.toString(),
  isRead: message.isRead,
  conversation: message.conversation?.toString(),
});

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;

    await conversation.save();
const sender = await User.findById(req.user.id)
  .select("name fullName username")
  .lean();

const senderName =
  sender?.name ||
  sender?.fullName ||
  sender?.username ||
  "Someone";

if (!receiverHasHiddenChat) {
  if (requestPermission.isRequest) {
    try {
      await createNotification({
        recipient: receiverId,
        sender: req.user.id,
        type: "message_request",
        title: "New Message Request",
        message: `${senderName} sent you a message request.`,
        relatedId: conversation._id,
        navigation: {
          page: "chats",
          conversationId: conversation._id,
        },
        io,
      });

      io?.to(`user:${receiverId}`).emit(
        "message_request_received",
        { conversationId: conversation._id }
      );
    } catch (notificationError) {
      console.error("Message request notification:", notificationError);
    }
  } else {
    try {
      await createNotification({
        recipient: receiverId,
        sender: req.user.id,
        type: "message",
        title: "New Message",
        message: text.trim(),
        relatedId: conversation._id,
        navigation: {
          page: "chats",
          conversationId: conversation._id,
        },
        io,
      });
    } catch (notificationError) {
      console.error("Message push notification:", notificationError);
    }
  }
}



    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name fullName username avatar")
      .lean();

    if (io) {
  if (!requestPermission.isRequest) {
    io.to(`user:${receiverId}`).emit("new_message", populatedMessage);
  }

  io.to(`user:${req.user.id}`).emit("new_message", populatedMessage);

  if (receiverOnline && !requestPermission.isRequest) {
    io.to(`user:${req.user.id}`).emit("message_delivered", {
      conversationId,
      messageId: message._id.toString(),
      deliveredAt: message.deliveredAt,
    });
  }
}

    res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Send message:", error);

    res.status(500).json({
      success: false,
      message: "Unable to send message.",
    });
  }
};

// ADD BACK FROM STORY MENTION
exports.addBackStoryMention = async (req, res) => {
  try {
    const { messageId } = req.params;
    const currentUserId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid story mention.",
      });
    }

    const mentionMessage = await Message.findOne({
      _id: messageId,
      messageType: "story_mention",
      receiver: currentUserId,
      isDeleted: false,
      deletedForEveryone: false,
    });

    if (!mentionMessage || !mentionMessage.storyMention?.storyOwnerId) {
      return res.status(404).json({
        success: false,
        message: "Story mention not found.",
      });
    }

    if (mentionMessage.storyMention.addBackStatus === "completed") {
      return res.json({
        success: true,
        status: "following",
        message: "Already added back.",
      });
    }

    const ownerId = mentionMessage.storyMention.storyOwnerId;

    const owner = await User.findById(ownerId)
      .select("_id username isPrivate followers followRequests blockedUsers");

    const currentUser = await User.findById(currentUserId)
      .select("_id username blockedUsers");

    if (!owner || !currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const blocked =
      owner.blockedUsers?.some(
        (id) => id.toString() === currentUserId
      ) ||
      currentUser.blockedUsers?.some(
        (id) => id.toString() === ownerId.toString()
      );

    if (blocked) {
      return res.status(403).json({
        success: false,
        message: "You cannot follow this user.",
      });
    }

    const alreadyFollowing = owner.followers?.some(
      (id) => id.toString() === currentUserId
    );

    if (alreadyFollowing) {
      mentionMessage.storyMention.addBackStatus = "completed";
      await mentionMessage.save();

      return res.json({
        success: true,
        status: "following",
        message: "Already following.",
      });
    }

    const alreadyRequested = owner.followRequests?.some(
      (id) => id.toString() === currentUserId
    );

    let status;

    if (alreadyRequested) {
      status = "requested";
    } else if (owner.isPrivate) {
      await User.updateOne(
        { _id: owner._id },
        { $addToSet: { followRequests: currentUserId } }
      );

      status = "requested";
    } else {
      await User.updateOne(
        { _id: owner._id },
        { $addToSet: { followers: currentUserId } }
      );

      await User.updateOne(
        { _id: currentUserId },
        { $addToSet: { following: owner._id } }
      );

      status = "following";
    }

    const conversation = await Conversation.findOne({
      _id: mentionMessage.conversation,
      participants: { $all: [currentUserId, owner._id] },
    });

    if (status === "following") {
      mentionMessage.storyMention.addBackStatus = "completed";
      await mentionMessage.save();

      if (conversation) {
        const confirmation = await Message.create({
          conversation: conversation._id,
          sender: currentUserId,
          receiver: owner._id,
          messageType: "text",
          text: `You added @${owner.username} back.`,
        });

        conversation.lastMessage = confirmation._id;
        conversation.lastMessageAt = confirmation.createdAt;

        await conversation.save();

        const populated = await Message.findById(confirmation._id)
          .populate("sender", "name fullName username avatar")
          .lean();

        const io = req.app.get("io");

        io?.to(`user:${owner._id}`).emit("new_message", populated);
        io?.to(`user:${currentUserId}`).emit("new_message", populated);
      }
    }

    return res.json({
      success: true,
      status,
      message:
        status === "following"
          ? "You are now following this user."
          : "Follow request sent.",
    });

  } catch (error) {
    console.error("Add back story mention:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add user back.",
    });
  }
};


// MARK MESSAGES AS READ
exports.markAsRead = async (req, res) => {
  console.log("MARK AS READ CALLED:", {
    userId: req.user.id,
    conversationId: req.params.conversationId,
  });

  try {
    const { conversationId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    // Do not mark request messages as read before acceptance.
    if (
      conversation.messageRequestStatus === "pending" &&
      conversation.messageRequestReceiver?.toString() ===
        req.user.id.toString()
    ) {
      return res.json({
        success: true,
        modifiedCount: 0,
        message: "Accept the message request to enable read receipts.",
      });
    }

    const readAt = new Date();

    await Message.updateMany(
      {
        conversation: conversationId,
        messageType: "missed_call",
        "callActivity.status": "missed",
        $or: [
          { sender: req.user.id },
          { receiver: req.user.id },
        ],
        missedCallSeenBy: { $ne: req.user.id },
      },
      {
        $addToSet: {
          missedCallSeenBy: req.user.id,
        },
      }
    );

        let result;

    // GROUP CHAT READ RECEIPTS
    if (conversation.isGroup) {
      result = await Message.updateMany(
        {
          conversation: conversationId,
          sender: { $ne: req.user.id },
          isDeleted: false,
          deletedForEveryone: false,
          readBy: { $ne: req.user.id },
        },
        {
          $addToSet: {
            readBy: req.user.id,
            deliveredTo: req.user.id,
          },
          $set: {
            isRead: false,
          },
        }
      );
    } else {
      // EXISTING PERSONAL CHAT READ RECEIPTS
      result = await Message.updateMany(
        {
          conversation: conversationId,
          receiver: req.user.id,
          isRead: false,
        },
        {
          $set: {
            isRead: true,
            readAt,
            deliveredAt: readAt,
          },
        }
      );
    }

        const io = req.app.get("io");

    if (io && result.modifiedCount > 0) {
      if (conversation.isGroup) {
        conversation.participants.forEach((memberId) => {
          if (memberId.toString() !== req.user.id.toString()) {
            io.to(`user:${memberId}`).emit("group_messages_read", {
              conversationId,
              readerId: req.user.id,
              readAt,
            });
          }
        });
      } else {
        const otherUserId = conversation.participants.find(
          (id) => id.toString() !== req.user.id.toString()
        );

        if (otherUserId) {
          io.to(`user:${otherUserId}`).emit("messages_read", {
            conversationId,
            readerId: req.user.id,
            readAt,
          });
        }
      }
    }

    return res.json({
      success: true,
      modifiedCount: result.modifiedCount,
      readAt,
    });
  } catch (error) {
    console.error("Mark read:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update read status.",
    });
  }
};

// DELIVER PENDING MESSAGES WHEN RECIPIENT CONNECTS
exports.deliverPendingMessages = async (userId, io) => {
  try {
    // Personal chat pending messages
    const personalMessages = await Message.find({
      receiver: userId,
      deliveredAt: null,
      isDeleted: false,
    })
      .select("_id conversation sender")
      .lean();

    // Group messages not yet delivered to this member
    const groupConversations = await Conversation.find({
      isGroup: true,
      participants: userId,
    }).select("_id");

    const groupConversationIds = groupConversations.map(
      (conversation) => conversation._id
    );

    const groupMessages = groupConversationIds.length
      ? await Message.find({
          conversation: { $in: groupConversationIds },
          sender: { $ne: userId },
          deliveredTo: { $ne: userId },
          isDeleted: false,
          deletedForEveryone: false,
        })
          .select("_id conversation sender")
          .lean()
      : [];

    const deliveredAt = new Date();

    // Update personal delivery
    if (personalMessages.length) {
      await Message.updateMany(
        { _id: { $in: personalMessages.map((m) => m._id) } },
        { $set: { deliveredAt } }
      );
    }

    // Update group delivery
    if (groupMessages.length) {
      await Message.updateMany(
        { _id: { $in: groupMessages.map((m) => m._id) } },
        { $addToSet: { deliveredTo: userId } }
      );
    }

    const allMessages = [...personalMessages, ...groupMessages];

    const senderIds = [
      ...new Set(allMessages.map((m) => m.sender.toString())),
    ];

    senderIds.forEach((senderId) => {
      const senderMessages = allMessages
        .filter((m) => m.sender.toString() === senderId)
        .map((m) => ({
          messageId: m._id.toString(),
          conversationId: m.conversation.toString(),
        }));

      io?.to(`user:${senderId}`).emit("messages_delivered", {
        messageIds: senderMessages,
        deliveredAt,
        deliveredTo: userId,
      });
    });

    // Notify the connecting user about received group messages
    groupMessages.forEach((message) => {
      io?.to(`user:${userId}`).emit("group_message_delivered", {
        messageId: message._id.toString(),
        conversationId: message.conversation.toString(),
        deliveredAt,
      });
    });
  } catch (error) {
    console.error("Deliver pending messages:", error);
  }
};

// UPLOAD CHAT MEDIA
exports.uploadMedia = async (req, res) => {
  let uploadedPublicId = null;

  try {
    const { conversationId } = req.params;
    const file = req.file;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation.",
      });
    }

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "Please select a file.",
      });
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: "This file type is not supported.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user.id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const receiverId = conversation.participants.find(
      (id) => id.toString() !== req.user.id.toString()
    );

    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation participants.",
      });
    }

    // Check whether receiver has hidden this conversation
    const receiverHasHiddenChat =
      conversation.participantSettings?.some(
        (setting) =>
          setting.user?.toString() === receiverId.toString() &&
          setting.isHidden === true
      );

    // Apply the same message request permission as text messages
    const requestPermission = await checkMessageRequestPermission(
      conversation,
      req.user.id,
      receiverId
    );

    if (!requestPermission.allowed) {
      return res.status(403).json({
        success: false,
        message: requestPermission.message,
        requestStatus: conversation.messageRequestStatus,
      });
    }

    let messageType = "file";

    if (file.mimetype.startsWith("image/")) {
      messageType = "image";
    } else if (file.mimetype.startsWith("video/")) {
      messageType = "video";
    }

    const io = req.app.get("io");

    const receiverOnline =
      io?.onlineUsers?.has(receiverId.toString()) || false;

    // Upload only after permission validation
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "heycham/chat-media",
          resource_type: "auto",
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      stream.end(file.buffer);
    });

    uploadedPublicId = uploadResult.public_id;

        // =====================================
    // GROUP MEDIA MESSAGE
    // =====================================
    if (conversation.isGroup) {
      const currentUserId = req.user.id;

      const isAdmin = conversation.groupAdmins.some(
        (id) => id.toString() === currentUserId.toString()
      );

      if (
        conversation.groupSettings?.onlyAdminsCanSend &&
        !isAdmin
      ) {
        await cloudinary.uploader.destroy(uploadResult.public_id, {
          resource_type: "auto",
        });

        return res.status(403).json({
          success: false,
          message: "Only group admins can send messages.",
        });
      }

      const io = req.app.get("io");

      const otherMembers = conversation.participants.filter(
        (id) => id.toString() !== currentUserId.toString()
      );

      const onlineMembers = otherMembers.filter(
        (id) => io?.onlineUsers?.has(id.toString())
      );

      const message = await Message.create({
        conversation: conversation._id,
        sender: currentUserId,
        receiver: null,

        messageType,
        text: "",

        mediaUrl: uploadResult.secure_url,
        mediaPublicId: uploadResult.public_id,
        mediaName: file.originalname,
        mediaSize: file.size,
        mediaMimeType: file.mimetype,

        deliveredTo: onlineMembers,
        readBy: [currentUserId],

        deliveredAt:
          onlineMembers.length === otherMembers.length
            ? new Date()
            : null,
      });

      conversation.lastMessage = message._id;
      conversation.lastMessageAt = message.createdAt;

      await conversation.save();

      const populatedMessage = await Message.findById(message._id)
        .populate("sender", "name fullName username avatar")
        .lean();

      const sender = await User.findById(currentUserId)
        .select("name fullName username")
        .lean();

      const senderName =
        sender?.name ||
        sender?.fullName ||
        sender?.username ||
        "Someone";

      for (const memberId of otherMembers) {
        io?.to(`user:${memberId}`).emit(
          "new_message",
          populatedMessage
        );

        try {
          await createNotification({
            recipient: memberId,
            sender: currentUserId,
            type: "message",
            title: conversation.groupName || "Group Message",
            message: `${senderName} shared a ${messageType}.`,
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });
        } catch (notificationError) {
          console.error("Group media notification:", notificationError);
        }
      }

      io?.to(`user:${currentUserId}`).emit(
        "new_message",
        populatedMessage
      );

      return res.status(201).json({
        success: true,
        message: populatedMessage,
      });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user.id,
      receiver: receiverId,

      messageType,
      text: "",

      mediaUrl: uploadResult.secure_url,
      mediaPublicId: uploadResult.public_id,
      mediaName: file.originalname,
      mediaSize: file.size,
      mediaMimeType: file.mimetype,

      deliveredAt:
        receiverOnline && !requestPermission.isRequest
          ? new Date()
          : null,
    });

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;

    await conversation.save();

    const sender = await User.findById(req.user.id)
      .select("name fullName username")
      .lean();

    const senderName =
      sender?.name ||
      sender?.fullName ||
      sender?.username ||
      "Someone";

    if (!receiverHasHiddenChat) {
      try {
        if (requestPermission.isRequest) {
          await createNotification({
            recipient: receiverId,
            sender: req.user.id,
            type: "message_request",
            title: "New Message Request",
            message: `${senderName} sent you a message request.`,
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });

          io?.to(`user:${receiverId}`).emit(
            "message_request_received",
            {
              conversationId: conversation._id,
            }
          );
        } else {
          await createNotification({
            recipient: receiverId,
            sender: req.user.id,
            type: "message",
            title: "New Message",
            message: "You received a media message.",
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });
        }
      } catch (notificationError) {
        console.error(
          "Media message notification:",
          notificationError
        );
      }
    }

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name fullName username avatar")
      .populate({
        path: "replyTo",
        select: "text messageType sender isDeleted mediaName",
        populate: {
          path: "sender",
          select: "name fullName username avatar",
        },
      })
      .lean();

    if (io) {
      // Pending request media must not enter receiver's normal inbox
      if (!requestPermission.isRequest) {
        io.to(`user:${receiverId}`).emit(
          "new_message",
          populatedMessage
        );
      }

      // Sender can see their own sent message
      io.to(`user:${req.user.id}`).emit(
        "new_message",
        populatedMessage
      );

      if (receiverOnline && !requestPermission.isRequest) {
        io.to(`user:${req.user.id}`).emit("message_delivered", {
          conversationId,
          messageId: message._id.toString(),
          deliveredAt: message.deliveredAt,
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Upload chat media:", error);

    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId, {
          resource_type: "auto",
        });
      } catch (cleanupError) {
        console.error("Cloudinary cleanup:", cleanupError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Unable to upload media.",
    });
  }
};
// ==========================================
// HEYCHAM - CHAT SETTINGS
// ==========================================

const getMyConversation = async (conversationId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    return null;
  }

  return Conversation.findOne({
    _id: conversationId,
    participants: userId,
  });
};

const getMySettings = (conversation, userId) => {
  let settings = conversation.participantSettings.find(
    (item) => item.user.toString() === userId.toString()
  );

  if (!settings) {
    conversation.participantSettings.push({
      user: userId,
    });

    settings = conversation.participantSettings[
      conversation.participantSettings.length - 1
    ];
  }

  return settings;
};

// UPDATE CHAT SETTINGS
exports.updateChatSettings = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { action, value } = req.body;

    const conversation = await getMyConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const settings = getMySettings(conversation, req.user.id);

    switch (action) {
      case "pin":
        settings.isPinned = Boolean(value);
        break;

      case "mute":
        settings.isMuted = Boolean(value);
        break;

      case "nickname":
        if (typeof value !== "string" || value.length > 40) {
          return res.status(400).json({
            success: false,
            message: "Nickname must be under 40 characters.",
          });
        }

        settings.nickname = value.trim();
        break;
        case "wallpaper": {
  const allowedWallpapers = [
  "default",

  // Existing wallpapers
  "cute-hearts",
  "cute-clouds",
  "cute-bunnies",
  "aesthetic-beige",
  "aesthetic-flowers",
  "aesthetic-sunset",
  "aesthetic-minimal",
  "nature-garden",
  "nature-sky",
  "dark-mocha",
  "soft-pastel",

  // New HEYCHAM wallpapers
  "cherry-bows",
  "cute-couple",
  "midnight-flowers",
  "pink-hearts",

  // Colour wallpapers
  "champagne",
  "mocha",
];

  if (!allowedWallpapers.includes(value)) {
    return res.status(400).json({
      success: false,
      message: "Invalid wallpaper selection.",
    });
  }

  conversation.chatAppearance.wallpaper = value;
  break;
}

case "fontStyle": {
  const allowedStyles = [
    "modern",
    "rounded",
    "elegant",
    "handwritten",
    "classic",
  ];

  if (!allowedStyles.includes(value)) {
    return res.status(400).json({
      success: false,
      message: "Invalid font style.",
    });
  }

  conversation.chatAppearance.fontStyle = value;
  break;
}

case "fontSize": {
  const allowedSizes = [
    "small",
    "medium",
    "large",
    "extra-large",
  ];

  if (!allowedSizes.includes(value)) {
    return res.status(400).json({
      success: false,
      message: "Invalid font size.",
    });
  }

  conversation.chatAppearance.fontSize = value;
  break;
}

     

      case "disappearing":
        if (!["off", "view_once", "24_hours", "after_seen"].includes(value)) {
          return res.status(400).json({
            success: false,
            message: "Invalid disappearing message setting.",
          });
        }

        settings.disappearingMode = value;
        break;

      default:
        return res.status(400).json({
          success: false,
          message: "Unknown settings action.",
        });
    }

    await conversation.save();

const io = req.app.get("io");

const sharedAppearance = {
  wallpaper: conversation.chatAppearance?.wallpaper || "default",
  fontStyle: conversation.chatAppearance?.fontStyle || "modern",
  fontSize: conversation.chatAppearance?.fontSize || "medium",
};

const personalSettings = {
  isPinned: Boolean(settings.isPinned),
  isMuted: Boolean(settings.isMuted),
  nickname: settings.nickname || "",
  disappearingMode: settings.disappearingMode || "off",
};

if (["wallpaper", "fontStyle", "fontSize"].includes(action)) {
  conversation.participants.forEach((participant) => {
    io?.to(`user:${participant.toString()}`).emit(
      "chat_settings_updated",
      {
        conversationId,
        chatAppearance: sharedAppearance,
      }
    );
  });
} else {
  io?.to(`user:${req.user.id}`).emit("chat_settings_updated", {
    conversationId,
    settings: personalSettings,
  });
}

return res.json({
  success: true,
  message: "Chat settings updated.",
  settings: personalSettings,
  chatAppearance: sharedAppearance,
});
  } catch (error) {
    console.error("Update chat settings:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update chat settings.",
    });
  }
};


// DELETE / HIDE CHAT FOR CURRENT USER
exports.deleteChat = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await getMyConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const settings = getMySettings(conversation, req.user.id);

    settings.isHidden = true;

    await conversation.save();

    return res.json({
      success: true,
      message: "Chat removed from your chat list.",
    });
  } catch (error) {
    console.error("Delete chat:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete chat.",
    });
  }
};


// CLEAR CHAT FOR CURRENT USER
exports.clearChat = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await getMyConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const settings = getMySettings(conversation, req.user.id);

    settings.clearedAt = new Date();

    await conversation.save();

    return res.json({
      success: true,
      message: "Chat history cleared for you.",
      clearedAt: settings.clearedAt,
    });
  } catch (error) {
    console.error("Clear chat:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to clear chat.",
    });
  }
};


// RESTORE HIDDEN CHAT
exports.restoreChat = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await getMyConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const settings = getMySettings(conversation, req.user.id);

    settings.isHidden = false;

    await conversation.save();

    return res.json({
      success: true,
      message: "Chat restored.",
    });
  } catch (error) {
    console.error("Restore chat:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to restore chat.",
    });
  }
};
// ==========================================
// MESSAGE ACTIONS
// ==========================================

// REACT TO MESSAGE — supports any valid Unicode emoji
exports.reactToMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const emoji = req.body.emoji?.trim();
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message.",
      });
    }

    if (!isValidReactionEmoji(emoji)) {
      return res.status(400).json({
        success: false,
        message: "Please select one valid emoji.",
      });
    }

    const message = await Message.findById(messageId);

    if (!message || message.isDeleted || message.deletedForEveryone) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "Not authorized.",
      });
    }

    const existingIndex = message.reactions.findIndex(
      (item) => item.user.toString() === userId.toString()
    );

    let action;

    if (existingIndex >= 0) {
      if (message.reactions[existingIndex].emoji === emoji) {
        message.reactions.splice(existingIndex, 1);
        action = "removed";
      } else {
        message.reactions[existingIndex].emoji = emoji;
        action = "updated";
      }
    } else {
      message.reactions.push({
        user: userId,
        emoji,
      });

      action = "added";
    }

    await message.save();

    const reactions = message.reactions.map((reaction) => ({
      user: reaction.user.toString(),
      emoji: reaction.emoji,
    }));

    const io = req.app.get("io");

    conversation.participants.forEach((participant) => {
      io?.to(`user:${participant.toString()}`).emit(
        "message_reaction_updated",
        {
          messageId: message._id.toString(),
          conversationId: conversation._id.toString(),
          reactions,
        }
      );
    });

    return res.json({
      success: true,
      action,
      reactions,
    });
  } catch (error) {
    console.error("Reaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update reaction.",
    });
  }
};


// Save / Unsave message
exports.toggleSaveMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;

    const message = await Message.findById(messageId);

    if (!message || message.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "Not authorized.",
      });
    }

    const alreadySaved = message.savedBy.some(
      (id) => String(id) === String(userId)
    );

    if (alreadySaved) {
      message.savedBy.pull(userId);
    } else {
      message.savedBy.addToSet(userId);
    }

    await message.save();

    return res.json({
      success: true,
      isSaved: !alreadySaved,
    });

  } catch (error) {
    console.error("Save message error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not save message.",
    });
  }
};

// Add / Update private note on saved message
exports.updateSavedMessageNote = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;
    const { note } = req.body;

    if (typeof note !== "string" || note.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Note must be under 1000 characters.",
      });
    }

    const message = await Message.findById(messageId);

    if (!message || message.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "Not authorized.",
      });
    }

    const isSaved = message.savedBy.some(
      (id) => String(id) === String(userId)
    );

    if (!isSaved) {
      return res.status(400).json({
        success: false,
        message: "Save this message before adding a note.",
      });
    }

    message.savedNotes = message.savedNotes.filter(
      (item) => String(item.user) !== String(userId)
    );

    if (note.trim()) {
      message.savedNotes.push({
        user: userId,
        text: note.trim(),
      });
    }

    await message.save();

    return res.json({
      success: true,
      note: note.trim(),
    });

  } catch (error) {
    console.error("Update saved message note error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update note.",
    });
  }
};

// GET all saved messages for current user
exports.getSavedMessages = async (req, res) => {
  try {
    const userId = req.user.id;

    // Only include conversations where the user is a participant.
    const conversations = await Conversation.find({
      participants: userId,
    }).select("_id");

    const conversationIds = conversations.map(
      (conversation) => conversation._id
    );

    const messages = await Message.find({
      savedBy: userId,
      conversation: { $in: conversationIds },
      isDeleted: false,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name fullName username avatar")
      .populate("conversation")
      .sort({ createdAt: -1 })
      .lean();

      const safeMessages = messages.map((message) => {
  const myNote = (message.savedNotes || []).find(
    (item) => String(item.user) === String(userId)
  );

  return {
    ...message,
    savedNote: myNote?.text || "",
    savedNotes: undefined,
  };
});

    return res.json({
      success: true,
      messages: safeMessages,
    });
  } catch (error) {
    console.error("Get saved messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch saved messages.",
    });
  }
};

// Edit own message
exports.editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
   const { text, replyTo } = req.body;

    if (typeof text !== "string" || !text.trim() || text.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1–5000 characters.",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: req.user.id,
      messageType: "text",
      isDeleted: false,
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message cannot be edited.",
      });
    }

    message.text = text.trim();
    message.isEdited = true;
    message.editedAt = new Date();

    await message.save();

    return res.json({
      success: true,
      message,
    });

  } catch (error) {
    console.error("Edit message error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not edit message.",
    });
  }
};


// Delete message for current user
exports.deleteMessageForMe = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "Not authorized.",
      });
    }

    message.deletedFor.addToSet(userId);

    await message.save();

    return res.json({
      success: true,
      message: "Message removed for you.",
    });

  } catch (error) {
    console.error("Delete message error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not delete message.",
    });
  }
};


// Delete message for everyone (sender only)
exports.deleteMessageForEveryone = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findOne({
      _id: messageId,
      sender: req.user.id,
      isDeleted: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found or not yours.",
      });
    }

    message.deletedForEveryone = true;
    message.isDeleted = true;
    message.text = "";
    message.mediaUrl = "";
    message.mediaPublicId = "";

    await message.save();

    const conversation = await Conversation.findById(
      message.conversation
    );

    if (conversation && String(conversation.lastMessage) === String(message._id)) {
  const latestMessage = await Message.findOne({
    conversation: conversation._id,
    isDeleted: false,
    deletedForEveryone: false,
  }).sort({ createdAt: -1 });

  conversation.lastMessage = latestMessage?._id || null;
  conversation.lastMessageAt = latestMessage?.createdAt || null;

  await conversation.save();
}

    const io = req.app.get("io");

    conversation?.participants.forEach((participant) => {
      io?.to(`user:${participant}`).emit(
        "message_deleted",
        { messageId }
      );
    });

    return res.json({
      success: true,
      message: "Message deleted for everyone.",
    });

  } catch (error) {
    console.error("Delete for everyone error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not delete message.",
    });
  }
};
// FORWARD MESSAGE TO ANOTHER CONVERSATION
exports.forwardMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { conversationId } = req.body;
    const userId = req.user.id;

    if (
      !mongoose.Types.ObjectId.isValid(messageId) ||
      !mongoose.Types.ObjectId.isValid(conversationId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid message or conversation.",
      });
    }

    const originalMessage = await Message.findOne({
      _id: messageId,
      isDeleted: false,
      deletedForEveryone: false,
      deletedFor: { $ne: userId },
    });

    if (!originalMessage) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "You are not a participant in this conversation.",
      });
    }

    const receiverId = conversation.participants.find(
      (id) => id.toString() !== userId.toString()
    );

    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation participants.",
      });
    }

    // Check receiver's hidden chat setting
    const receiverHasHiddenChat =
      conversation.participantSettings?.some(
        (setting) =>
          setting.user?.toString() === receiverId.toString() &&
          setting.isHidden === true
      );

    // Apply message request permission
    const requestPermission = await checkMessageRequestPermission(
      conversation,
      userId,
      receiverId
    );

    if (!requestPermission.allowed) {
      return res.status(403).json({
        success: false,
        message: requestPermission.message,
        requestStatus: conversation.messageRequestStatus,
      });
    }

    const io = req.app.get("io");

    const receiverOnline =
      io?.onlineUsers?.has(receiverId.toString()) || false;

    const forwardedMessage = await Message.create({
      conversation: conversation._id,
      sender: userId,
      receiver: receiverId,

      messageType: originalMessage.messageType,
      text: originalMessage.text,

      mediaUrl: originalMessage.mediaUrl,
      mediaPublicId: originalMessage.mediaPublicId,
      mediaName: originalMessage.mediaName,
      mediaSize: originalMessage.mediaSize,
      mediaMimeType: originalMessage.mediaMimeType,

      forwardedFrom: originalMessage._id,

      deliveredAt:
        receiverOnline && !requestPermission.isRequest
          ? new Date()
          : null,
    });

    conversation.lastMessage = forwardedMessage._id;
    conversation.lastMessageAt = forwardedMessage.createdAt;

    await conversation.save();

    const sender = await User.findById(userId)
      .select("name fullName username")
      .lean();

    const senderName =
      sender?.name ||
      sender?.fullName ||
      sender?.username ||
      "Someone";

    if (!receiverHasHiddenChat) {
      try {
        if (requestPermission.isRequest) {
          await createNotification({
            recipient: receiverId,
            sender: userId,
            type: "message_request",
            title: "New Message Request",
            message: `${senderName} sent you a message request.`,
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });

          io?.to(`user:${receiverId}`).emit(
            "message_request_received",
            {
              conversationId: conversation._id,
            }
          );
        } else {
          await createNotification({
            recipient: receiverId,
            sender: userId,
            type: "message",
            title: "New Message",
            message: "You received a forwarded message.",
            relatedId: conversation._id,
            navigation: {
              page: "chats",
              conversationId: conversation._id,
            },
            io,
          });
        }
      } catch (notificationError) {
        console.error(
          "Forward message notification:",
          notificationError
        );
      }
    }

    const populatedMessage = await Message.findById(
      forwardedMessage._id
    )
      .populate("sender", "name fullName username avatar")
      .lean();

    if (io) {
      if (!requestPermission.isRequest) {
        io.to(`user:${receiverId}`).emit(
          "new_message",
          populatedMessage
        );
      }

      io.to(`user:${userId}`).emit(
        "new_message",
        populatedMessage
      );

      if (receiverOnline && !requestPermission.isRequest) {
        io.to(`user:${userId}`).emit("message_delivered", {
          conversationId,
          messageId: forwardedMessage._id.toString(),
          deliveredAt: forwardedMessage.deliveredAt,
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Forward message error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not forward message.",
    });
  }
};
// CREATE SECRET PIN — FIRST TIME ONLY
exports.setSecretChatPin = async (req, res) => {
  try {
    const { pin } = req.body;

    if (typeof pin !== "string" || pin.trim().length < 4 || pin.trim().length > 30) {
      return res.status(400).json({
        success: false,
        message: "PIN must contain 4–30 characters.",
      });
    }

    const existing = await SecretChatLock.findOne({ user: req.user.id });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Secret PIN already exists. Use Change PIN.",
      });
    }

    await SecretChatLock.create({
      user: req.user.id,
      pinHash: await bcrypt.hash(pin.trim(), 12),
    });

    return res.status(201).json({
      success: true,
      message: "Secret PIN created successfully.",
    });
  } catch (error) {
    console.error("Create secret PIN:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create secret PIN.",
    });
  }
};


// CHANGE SECRET PIN
exports.changeSecretChatPin = async (req, res) => {
  try {
    const { currentPin, newPin } = req.body;

    if (
      typeof currentPin !== "string" ||
      typeof newPin !== "string" ||
      newPin.trim().length < 4 ||
      newPin.trim().length > 30
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid current and new PIN.",
      });
    }

    const lock = await SecretChatLock.findOne({ user: req.user.id });

    if (!lock) {
      return res.status(404).json({
        success: false,
        message: "No secret PIN exists.",
      });
    }

    const valid = await bcrypt.compare(currentPin.trim(), lock.pinHash);

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Current PIN is incorrect.",
      });
    }

    lock.pinHash = await bcrypt.hash(newPin.trim(), 12);
    await lock.save();

    return res.json({
      success: true,
      message: "Secret PIN changed successfully.",
    });
  } catch (error) {
    console.error("Change secret PIN:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to change PIN.",
    });
  }
};


// REMOVE SECRET PIN — HIDDEN CHATS ARE NOT TOUCHED
exports.removeSecretChatPin = async (req, res) => {
  try {
    const { currentPin } = req.body;

    if (typeof currentPin !== "string" || !currentPin.trim()) {
      return res.status(400).json({
        success: false,
        message: "Enter your current PIN.",
      });
    }

    const lock = await SecretChatLock.findOne({ user: req.user.id });

    if (!lock) {
      return res.status(404).json({
        success: false,
        message: "No secret PIN exists.",
      });
    }

    const valid = await bcrypt.compare(currentPin.trim(), lock.pinHash);

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Current PIN is incorrect.",
      });
    }

    await SecretChatLock.deleteOne({ _id: lock._id });

    // IMPORTANT:
    // Do not update Conversation.isHidden.
    // Hidden chats and messages must remain untouched.

    return res.json({
      success: true,
      message: "PIN removed. Hidden chats are still محفوظ.",
    });
  } catch (error) {
    console.error("Remove secret PIN:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to remove PIN.",
    });
  }
};


// CHECK WHETHER PIN EXISTS
exports.getSecretChatPinStatus = async (req, res) => {
  try {
    const lock = await SecretChatLock.findOne({
      user: req.user.id,
    }).select("_id");

    return res.json({
      success: true,
      pinExists: Boolean(lock),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to check PIN status.",
    });
  }
};

// UNLOCK HIDDEN CHATS
exports.unlockSecretChats = async (req, res) => {
  try {
    const { pin } = req.body;
    const currentUserId = req.user.id;

    if (typeof pin !== "string" || !pin.trim()) {
      return res.status(400).json({
        success: false,
        message: "Enter your secret PIN.",
      });
    }

    const lock = await SecretChatLock.findOne({
      user: currentUserId,
    });

    if (!lock) {
      return res.status(404).json({
        success: false,
        message: "Secret PIN has not been created yet.",
      });
    }

    const valid = await bcrypt.compare(pin.trim(), lock.pinHash);

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect secret PIN.",
      });
    }

    const conversations = await Conversation.find({
      participants: currentUserId,
      participantSettings: {
        $elemMatch: {
          user: currentUserId,
          isHidden: true,
        },
      },
    })
      .populate(
        "participants",
        "name fullName username avatar lastSeen isActive"
      )
      .populate({
        path: "lastMessage",
        select:
          "text messageType sender createdAt isRead deliveredAt isDeleted callActivity",
      })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();

    const io = req.app.get("io");

    const formatted = conversations.map((conversation) => {
      const otherUser = conversation.isGroup
        ? null
        : conversation.participants.find(
            (person) =>
              person._id.toString() !== currentUserId.toString()
          );

      return {
        ...conversation,
        otherUser: otherUser
          ? {
              ...otherUser,
              name:
                otherUser.name ||
                otherUser.fullName ||
                otherUser.username,
              isOnline:
                io?.onlineUsers?.has(otherUser._id.toString()) || false,
            }
          : null,
      };
    });

    return res.json({
      success: true,
      conversations: formatted,
    });
  } catch (error) {
    console.error("Unlock secret chats:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to unlock hidden chats.",
    });
  }
};

// DELETE ONE MESSAGE REQUEST FOR CURRENT USER
exports.deleteMessageRequest = async (req, res) => {
  try {
    const result = await Conversation.updateOne(
      {
        _id: req.params.conversationId,
        participants: req.user.id,
        messageRequestStatus: "pending",
        messageRequestReceiver: req.user.id,
      },
      {
        $addToSet: { messageRequestHiddenFor: req.user.id },
      }
    );

    if (!result.modifiedCount) {
      return res.status(404).json({
        success: false,
        message: "Message request not found.",
      });
    }

    res.json({ success: true, message: "Request removed." });
  } catch (error) {
    console.error("Delete message request:", error);
    res.status(500).json({ success: false, message: "Unable to remove request." });
  }
};

// CLEAR ALL MESSAGE REQUESTS FOR CURRENT USER
exports.clearMessageRequests = async (req, res) => {
  try {
    await Conversation.updateMany(
      {
        participants: req.user.id,
        messageRequestStatus: "pending",
        messageRequestReceiver: req.user.id,
      },
      {
        $addToSet: { messageRequestHiddenFor: req.user.id },
      }
    );

    res.json({
      success: true,
      message: "Message requests cleared.",
    });
  } catch (error) {
    console.error("Clear message requests:", error);

    res.status(500).json({
      success: false,
      message: "Unable to clear requests.",
    });
  }
};
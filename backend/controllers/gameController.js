const mongoose = require("mongoose");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const GameSession = require("../models/GameSession");
const {
  createInitialGameState,
} = require("./gameMultiplayerController");
const getParticipantKey = (id1, id2) =>
  [id1.toString(), id2.toString()].sort().join("_");

// GET FRIENDS AND SEARCH ALL USERS
exports.getGameFriends = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();
    const currentUserId = req.user.id;

    const user = await User.findById(currentUserId)
      .select("following followers blockedUsers")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const followingIds = (user.following || []).map(String);
    const followerIds = new Set(
      (user.followers || []).map(String)
    );

    const friendIds = followingIds.filter((id) =>
      followerIds.has(id)
    );

    const blockedIds = (user.blockedUsers || []).map(String);

    const baseFilter = {
  _id: {
    $nin: [currentUserId, ...blockedIds],
  },
  blockedUsers: { $ne: currentUserId },
  isActive: { $ne: false },
};

    const friends = await User.find({
      ...baseFilter,
      _id: {
        $in: friendIds.filter((id) => !blockedIds.includes(id)),
      },
    })
      .select("_id name fullName username avatar")
      .sort({ username: 1 })
      .lean();

    let searchResults = [];

    if (search.length >= 2) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(escapedSearch, "i");

      searchResults = await User.find({
        ...baseFilter,
        $or: [
          { name: regex },
          { fullName: regex },
          { username: regex },
        ],
      })
        .select("_id name fullName username avatar")
        .sort({ username: 1 })
        .limit(30)
        .lean();
    }

    res.json({
      success: true,
      friends: friends.map((person) => ({
        ...person,
        name: person.name || person.fullName || person.username,
      })),
      searchResults: searchResults.map((person) => ({
        ...person,
        name: person.name || person.fullName || person.username,
      })),
    });
  } catch (error) {
    console.error("Game friends and user search:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load users.",
    });
  }
};

// SEND GAME INVITATION
exports.inviteFriend = async (req, res) => {
  try {
    const { friendId, gameId } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(friendId) ||
      friendId === req.user.id
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend.",
      });
    }

    const allowedGames = [
  "tictactoe",
  "rps",
  "2048",
  "memory",
  "snake",
  "hangman",
  "wouldyourather",
  "emoji",
];

if (!allowedGames.includes(gameId)) {
  return res.status(400).json({
    success: false,
    message: "Invalid game selected.",
  });
}

    const [sender, receiver] = await Promise.all([
  User.findById(req.user.id).select("blockedUsers following"),
  User.findById(friendId).select(
    "_id name fullName username blockedUsers followers isActive"
  ),
]);

    if (!receiver || !receiver.isActive) {
      return res.status(404).json({
        success: false,
        message: "Friend not found.",
      });
    }

    const blocked =
      (sender.blockedUsers || []).some(
        (id) => id.toString() === friendId
      ) ||
      (receiver.blockedUsers || []).some(
        (id) => id.toString() === req.user.id
      );

    if (blocked) {
      return res.status(403).json({
        success: false,
        message: "You cannot invite this user.",
      });
    }
    const isMutualFriend =
  (sender.following || []).some(
    (id) => id.toString() === friendId
  ) &&
  (receiver.followers || []).some(
    (id) => id.toString() === req.user.id
  );

if (!isMutualFriend) {
  return res.status(403).json({
    success: false,
    message: "You can only invite your friends.",
  });
}

    const participantKey = getParticipantKey(
      req.user.id,
      friendId
    );

    let conversation = await Conversation.findOne({
      participantKey,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user.id, friendId],
        participantKey,
      });
    }



    // Existing message-request restrictions must be respected.
    if (
      ["pending", "rejected"].includes(
        conversation.messageRequestStatus
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "This conversation cannot receive game invitations yet.",
      });
    }

    const session = await GameSession.create({
      gameId,
      players: [req.user.id, friendId],
      createdBy: req.user.id,
      status: "pending",
    });
    const gameNames = {
  tictactoe: "Tic Tac Toe",
  rps: "Rock Paper Scissors",
  "2048": "2048",
  memory: "Memory Match",
  snake: "Snake",
  hangman: "Hangman",
  wouldyourather: "Would You Rather",
  emoji: "Emoji Guess",
};

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user.id,
      receiver: friendId,
      messageType: "game_invite",
      text: `Let's play ${gameNames[gameId]}!`,
      gameInvite: {
  sessionId: session._id,
  gameId,
  gameName: gameNames[gameId],
  status: "pending",
},
    });

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name fullName username avatar")
      .lean();

    const io = req.app.get("io");

    io?.to(`user:${friendId}`).emit(
      "new_message",
      populatedMessage
    );

    io?.to(`user:${req.user.id}`).emit(
      "new_message",
      populatedMessage
    );

    res.status(201).json({
      success: true,
      session,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Game invitation:", error);
    res.status(500).json({
      success: false,
      message: "Unable to send game invitation.",
    });
  }
};

// ACCEPT INVITATION
exports.acceptGameInvite = async (req, res) => {
  try {
    const session = await GameSession.findOne({
      _id: req.params.sessionId,
      players: req.user.id,
      status: "pending",
      createdBy: { $ne: req.user.id },
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Invitation not found or already handled.",
      });
    }

   session.status = "active";
session.currentTurn = session.createdBy;

if (session.gameId !== "tictactoe") {
  session.gameState = createInitialGameState(
    session.gameId,
    session.players
  );
}

session.lastPlayedAt = new Date();

await session.save();

    await Message.updateMany(
      {
        "gameInvite.sessionId": session._id,
      },
      {
        $set: {
          "gameInvite.status": "accepted",
        },
      }
    );

    const io = req.app.get("io");

    session.players.forEach((playerId) => {
      io?.to(`user:${playerId}`).emit(
        "game_session_updated",
        session
      );
    });

    res.json({
      success: true,
      session,
    });
  } catch (error) {
    console.error("Accept game:", error);
    res.status(500).json({
      success: false,
      message: "Unable to join game.",
    });
  }
};

// GET SESSION / RESUME
exports.getGameSession = async (req, res) => {
  try {
    const session = await GameSession.findOne({
      _id: req.params.sessionId,
      players: req.user.id,
    }).populate("players", "name fullName username avatar");

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Game session not found.",
      });
    }

    res.json({
      success: true,
      session,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to load game session.",
    });
  }
};

// MAKE A MOVE
exports.makeGameMove = async (req, res) => {
  try {
    const { position } = req.body;

    if (
      !Number.isInteger(position) ||
      position < 0 ||
      position > 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid move.",
      });
    }

    const session = await GameSession.findOne({
      _id: req.params.sessionId,
      players: req.user.id,
      status: "active",
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Active game not found.",
      });
    }

    if (session.currentTurn.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Wait for your turn.",
      });
    }

    if (session.board[position] !== "") {
      return res.status(400).json({
        success: false,
        message: "This position is already occupied.",
      });
    }

    const symbol =
      session.createdBy.toString() === req.user.id ? "X" : "O";

    session.board[position] = symbol;

    session.moveHistory.push({
      player: req.user.id,
      position,
      symbol,
    });

    const wins = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];

    const hasWon = wins.some((line) =>
      line.every((index) => session.board[index] === symbol)
    );

    if (hasWon) {
      session.status = "completed";
      session.winner = req.user.id;
    } else if (session.board.every(Boolean)) {
      session.status = "completed";
      session.isDraw = true;
    } else {
      session.currentTurn = session.players.find(
        (player) => player.toString() !== req.user.id
      );
    }

    session.lastPlayedAt = new Date();
    await session.save();

    const io = req.app.get("io");

    session.players.forEach((playerId) => {
      io?.to(`user:${playerId}`).emit(
        "game_session_updated",
        session
      );
    });

    res.json({
      success: true,
      session,
    });
  } catch (error) {
    console.error("Game move:", error);
    res.status(500).json({
      success: false,
      message: "Unable to make move.",
    });
  }
};

// RESUME LAST UNFINISHED GAME
exports.getLastGame = async (req, res) => {
  try {
    const session = await GameSession.findOne({
      players: req.user.id,
      status: { $in: ["pending", "active"] },
    })
      .sort({ lastPlayedAt: -1 })
      .populate("players", "name fullName username avatar");

    res.json({
      success: true,
      session: session || null,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to restore game.",
    });
  }
};

// GET PULSE GAME ACTIVITY
exports.getPulseGames = async (req, res) => {
  try {
    const userId = req.user.id;

    const [invitations, activeGames, recentGames] =
      await Promise.all([
        GameSession.find({
          players: userId,
          status: "pending",
          createdBy: { $ne: userId },
          hiddenFor: { $ne: req.user.id },
        })
          .populate("players", "name fullName username avatar")
          .populate("createdBy", "name fullName username avatar")
          .sort({ createdAt: -1 })
          .limit(30)
          .lean(),

        GameSession.find({
          players: userId,
          status: "active",
        })
          .populate("players", "name fullName username avatar")
          .populate("createdBy", "name fullName username avatar")
          .sort({ lastPlayedAt: -1 })
          .limit(30)
          .lean(),

        GameSession.find({
          players: userId,
          status: "completed",
        })
          .populate("players", "name fullName username avatar")
          .populate("createdBy", "name fullName username avatar")
          .populate("winner", "name fullName username avatar")
          .sort({ lastPlayedAt: -1 })
          .limit(30)
          .lean(),
      ]);

    res.json({
      success: true,
      invitations,
      activeGames,
      recentGames,
    });
  } catch (error) {
    console.error("Pulse game activity:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load game activity.",
    });
  }
};
// HIDE ONE GAME FROM CURRENT USER'S PULSE
exports.hidePulseGame = async (req, res) => {
  try {
    const result = await GameSession.updateOne(
      {
        _id: req.params.sessionId,
        players: req.user.id,
      },
      {
        $addToSet: { hiddenFor: req.user.id },
      }
    );

    if (!result.modifiedCount) {
      return res.status(404).json({
        success: false,
        message: "Game not found.",
      });
    }

    res.json({ success: true, message: "Game removed from Pulse." });
  } catch (error) {
    console.error("Hide Pulse game:", error);
    res.status(500).json({ success: false, message: "Unable to remove game." });
  }
};

// CLEAR ALL GAMES FROM CURRENT USER'S PULSE
exports.clearPulseGames = async (req, res) => {
  try {
    await GameSession.updateMany(
      {
        players: req.user.id,
        status: { $in: ["pending", "active", "completed"] },
      },
      {
        $addToSet: { hiddenFor: req.user.id },
      }
    );

    res.json({ success: true, message: "Games cleared from Pulse." });
  } catch (error) {
    console.error("Clear Pulse games:", error);
    res.status(500).json({ success: false, message: "Unable to clear games." });
  }
};
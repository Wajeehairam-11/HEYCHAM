const mongoose = require("mongoose");

const gameSessionSchema = new mongoose.Schema(
  {
    gameId: {
      type: String,
      required: true,
      enum: [
        "tictactoe",
        "rps",
        "2048",
        "memory",
        "snake",
        "hangman",
        "wouldyourather",
        "emoji",
      ],
    },

    players: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    createdBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  default: null,
},

    status: {
      type: String,
      enum: ["pending", "active", "completed", "declined"],
      default: "pending",
    },

    // Tic Tac Toe board
    board: {
      type: [String],
      default: () => Array(9).fill(""),
    },

    currentTurn: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    winner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isDraw: {
      type: Boolean,
      default: false,
    },

    // Generic game state for other games
    gameState: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    scores: [
      {
        player: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        score: {
          type: Number,
          default: 0,
        },
      },
    ],

    outcome: {
      type: String,
      enum: ["win", "lose", "draw", "completed", null],
      default: null,
    },

    moveHistory: [
      {
        player: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        position: Number,
        symbol: String,
        action: String,
        movedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    lastPlayedAt: {
      type: Date,
      default: Date.now,
    },
        // Hide game only for the current user in Pulse
    hiddenFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true }
);

gameSessionSchema.index({ players: 1, status: 1 });
gameSessionSchema.index({ gameId: 1, createdBy: 1, status: 1 });

module.exports = mongoose.model("GameSession", gameSessionSchema);
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: false,
      trim: true,
      maxlength: 60,
      default: "",
    },

    username: {
  type: String,
  required: true,
  trim: true,
  lowercase: true,
  minlength: 3,
  maxlength: 20,
  match: /^[a-z0-9_]+$/,
},

usernameDisplay: {
  type: String,
  trim: true,
  default: "",
},

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    pendingEmail: {
  type: String,
  default: null,
  lowercase: true,
  trim: true,
},

emailChangeOtpHash: {
  type: String,
  default: null,
  select: false,
},

emailChangeOtpExpires: {
  type: Date,
  default: null,
  select: false,
},

emailChangeOtpRequestedAt: {
  type: Date,
  default: null,
  select: false,
},

// PASSWORD RESET OTP
passwordResetOtpHash: {
  type: String,
  default: null,
  select: false,
},

passwordResetOtpExpires: {
  type: Date,
  default: null,
  select: false,
},

passwordResetOtpRequestedAt: {
  type: Date,
  default: null,
  select: false,
},

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    avatar: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      default: "",
      maxlength: 160,
    },

    followers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],

    following: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],

    closeFriends: [{
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
}],

    followRequests: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],

    rejectedRequests: {
      type: [mongoose.Schema.Types.ObjectId],
      default: [],
    },

    blockedUsers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],

    isVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // Account deletion and 30-day recovery
deletionRequestedAt: {
  type: Date,
  default: null,
},

deletionScheduledAt: {
  type: Date,
  default: null,
},

deletionProcessingAt: {
  type: Date,
  default: null,
},

    mood: {
  emoji: {
    type: String,
    default: "",
    maxlength: 16,
  },
  label: {
    type: String,
    default: "",
    maxlength: 30,
  },
  note: {
    type: String,
    default: "",
    maxlength: 100,
  },
  updatedAt: {
    type: Date,
    default: null,
  },
  expiresAt: {
    type: Date,
    default: null,
  },
},

    lastSeen: {
      type: Date,
      default: Date.now,
    },

    isPrivate: {
      type: Boolean,
      default: false,
    },

    settings: {
      language: {
        type: String,
        enum: [
          "en", "hi", "te", "ur", "ar", "bn",
          "ta", "kn", "ml", "mr", "fr", "es",
        ],
        default: "en",
      },

      activityStatus: {
        type: Boolean,
        default: true,
      },

      typingIndicator: {
        type: Boolean,
        default: true,
      },

      theme: {
        type: String,
        enum: ["light", "dark"],
        default: "light",
      },

      sounds: {
        type: Boolean,
        default: true,
      },

      soundPreferences: {
        incomingMessage: { type: Boolean, default: true },
        messageSent: { type: Boolean, default: true },
        notifications: { type: Boolean, default: true },
        calls: { type: Boolean, default: true },
      },

      chatDefaults: {
        fontStyle: {
          type: String,
          enum: [
            "modern",
            "rounded",
            "elegant",
            "handwritten",
            "classic",
          ],
          default: "modern",
        },

        fontSize: {
          type: String,
          enum: ["small", "medium", "large", "extra-large"],
          default: "medium",
        },

        wallpaper: {
          type: String,
          default: "default",
        },

        disappearingMode: {
          type: String,
          enum: ["off", "view_once", "24_hours", "after_seen"],
          default: "off",
        },
      },

     notifications: {
  messages: { type: Boolean, default: true },

  friendRequests: { type: Boolean, default: true },
  messageRequests: { type: Boolean, default: true },

  voiceCalls: { type: Boolean, default: true },
  videoCalls: { type: Boolean, default: true },

  likes: { type: Boolean, default: true },
  comments: { type: Boolean, default: true },
  mentions: { type: Boolean, default: true },

  follows: { type: Boolean, default: true },
  stories: { type: Boolean, default: true },

  gameInvites: { type: Boolean, default: true },
  streaks: { type: Boolean, default: true },
},

      appLockEnabled: {
        type: Boolean,
        default: false,
      },

      appLockPinHash: {
        type: String,
        default: "",
        select: false,
      },
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Never expose password or internal fields in JSON
userSchema.set("toJSON", {
  transform: function (doc, ret) {
    delete ret.password;
    delete ret.__v;
    delete ret.settings?.appLockPinHash;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
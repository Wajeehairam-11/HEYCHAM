const mongoose = require("mongoose");

const {
  DailyQuiz,
  DailyRiddle,
  MysteryDay,
} = require("../models/PlayZoneContent");

const PlayZoneAttempt = require("../models/PlayZoneAttempt");
const UserPlayStats = require("../models/UserPlayStats");
const XPTransaction = require("../models/XPTransaction");
const User = require("../models/User");

// Get logged-in user ID
const getUserId = (req) => req.user?._id || req.user?.id;

// Get today's date in India timezone
const getToday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
};

// Get yesterday's date in India timezone
const getYesterday = () => {
  const yesterday = new Date(`${getToday()}T00:00:00.000Z`);

  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  return yesterday.toISOString().slice(0, 10);
};

// Update user's daily activity streak
const updateDailyStreak = async (stats) => {
  const today = getToday();
  const yesterday = getYesterday();

  if (stats.lastActivityDay === today) {
    return;
  }

  if (stats.lastActivityDay === yesterday) {
    stats.currentStreak += 1;
  } else {
    stats.currentStreak = 1;
  }

  stats.longestStreak = Math.max(
    stats.longestStreak,
    stats.currentStreak
  );

  stats.lastActivityDay = today;

  await stats.save();
};

// Get or create user stats
const getOrCreateStats = async (userId) => {
  return UserPlayStats.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { returnDocument: "after", upsert: true }
  );
};

// Normalize submitted answers
const normalizeAnswer = (answer) => {
  return String(answer || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“”‘’([{]+|[\s"'“”‘’)\]}.,!?;:]+$/g, "");
};

// ==========================================
// GET PLAY ZONE OVERVIEW
// ==========================================

exports.getOverview = async (req, res) => {
  try {
    const userId = getUserId(req);

    const now = new Date();

    const [quiz, riddle, mystery, stats] = await Promise.all([
      DailyQuiz.findOne({
        isPublished: true,
        publishAt: { $lte: now },
        expiresAt: { $gt: now },
      })
        .select("-questions.correctOption")
        .sort({ publishAt: -1 })
        .lean(),

      DailyRiddle.findOne({
        isPublished: true,
        publishAt: { $lte: now },
        expiresAt: { $gt: now },
      })
        .select("-acceptedAnswers")
        .sort({ publishAt: -1 })
        .lean(),

     MysteryDay.findOne({
  isPublished: true,
  publishAt: { $lte: now },
  expiresAt: { $gt: now },
})
  .select("-acceptedAnswers")
  .sort({ publishAt: -1 })
  .lean(),

      getOrCreateStats(userId),
    ]);

    const attempts = await PlayZoneAttempt.find({
      user: userId,
      contentType: { $in: ["quiz", "riddle", "mystery"] },
    }).lean();

    const quizAttempt = quiz
      ? attempts.find(
          (item) =>
            item.contentType === "quiz" &&
            String(item.contentId) === String(quiz._id)
        )
      : null;

    const riddleAttempt = riddle
      ? attempts.find(
          (item) =>
            item.contentType === "riddle" &&
            String(item.contentId) === String(riddle._id)
        )
      : null;

    const mysteryAttempt = mystery
      ? attempts.find(
          (item) =>
            item.contentType === "mystery" &&
            String(item.contentId) === String(mystery._id)
        )
      : null;

    return res.status(200).json({
      success: true,
      data: {
        quiz: quiz
          ? {
              ...quiz,
              alreadyAttempted: Boolean(quizAttempt),
              previousScore: quizAttempt?.score ?? null,
            }
          : null,

        riddle: riddle
          ? {
              ...riddle,
              attemptsUsed: riddleAttempt?.attemptsCount || 0,
              solved: Boolean(riddleAttempt?.isCorrect),
            }
          : null,

        mystery: mystery
  ? {
      ...mystery,
      attemptsUsed: mysteryAttempt?.attemptsCount || 0,
      attemptsRemaining: Math.max(
        0,
        5 - (mysteryAttempt?.attemptsCount || 0)
      ),
      solved: Boolean(mysteryAttempt?.isCorrect),
      completed:
        Boolean(mysteryAttempt?.isCorrect) ||
        (mysteryAttempt?.attemptsCount || 0) >= 5,
    }
  : null,

        stats,
      },
    });
  } catch (error) {
    console.error("Play Zone overview error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load Play Zone.",
    });
  }
};

// ==========================================
// SUBMIT DAILY QUIZ
// ==========================================

exports.submitQuiz = async (req, res) => {
  try {
    const userId = getUserId(req);

    const { quizId, answers, elapsedSeconds } = req.body;

    if (!mongoose.isValidObjectId(quizId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz ID.",
      });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Please submit your answers.",
      });
    }

    const quiz = await DailyQuiz.findOne({
      _id: quizId,
      isPublished: true,
      publishAt: { $lte: new Date() },
      expiresAt: { $gt: new Date() },
    });

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "This quiz is no longer available.",
      });
    }

    if (
      !Number.isFinite(Number(elapsedSeconds)) ||
      Number(elapsedSeconds) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz duration.",
      });
    }

    if (Number(elapsedSeconds) > quiz.durationSeconds + 5) {
      return res.status(400).json({
        success: false,
        message: "Quiz time limit exceeded.",
      });
    }

    const existingAttempt = await PlayZoneAttempt.findOne({
      user: userId,
      contentType: "quiz",
      contentId: quizId,
    });

    if (existingAttempt) {
      return res.status(409).json({
        success: false,
        message: "You have already attempted this quiz.",
        score: existingAttempt.score,
      });
    }

    const validQuestionIds = new Set(
  quiz.questions.map((question) => String(question._id))
);

const submittedMap = new Map();

for (const answer of answers) {
  if (!answer.questionId) continue;

  const questionId = String(answer.questionId);

  if (!validQuestionIds.has(questionId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid question submitted.",
    });
  }

  if (submittedMap.has(questionId)) {
    return res.status(400).json({
      success: false,
      message: "Duplicate question answer submitted.",
    });
  }

  const selectedOption = Number(answer.selectedOption);

  if (
  !Number.isInteger(selectedOption) ||
  selectedOption < -1
) {
  return res.status(400).json({
    success: false,
    message: "Invalid answer option.",
  });
}

if (
  selectedOption >= quiz.questions.find(
    (question) => String(question._id) === questionId
  ).options.length
) {
  return res.status(400).json({
    success: false,
    message: "Invalid answer option.",
  });
}

  submittedMap.set(questionId, selectedOption);
}

    let score = 0;
    let correctAnswers = 0;

    const evaluatedAnswers = quiz.questions.map((question) => {
      const selectedOption = submittedMap.get(
        String(question._id)
      );

      const isValidSelection =
        Number.isInteger(selectedOption) &&
        selectedOption >= 0 &&
        selectedOption < question.options.length;

      const isCorrect =
        isValidSelection &&
        selectedOption === question.correctOption;

      if (isCorrect) {
        score += question.points;
        correctAnswers += 1;
      }

      return {
        questionId: question._id,
        selectedOption: isValidSelection ? selectedOption : -1,
        isCorrect: Boolean(isCorrect),
      };
    });

    const totalQuestions = quiz.questions.length;

    const attempt = await PlayZoneAttempt.create({
      user: userId,
      contentType: "quiz",
      contentId: quizId,
      answers: evaluatedAnswers,
      score,
      isCorrect: correctAnswers === totalQuestions,
      attemptsCount: 1,
      completedAt: new Date(),
    });

   const stats = await getOrCreateStats(userId);

if (score > 0) {
  await XPTransaction.create({
    user: userId,
    sourceType: "quiz",
    sourceId: quiz._id,
    points: score,
    description: `Daily Quiz: ${quiz.title}`,
  });
}

stats.totalXP += score;
stats.quizPoints += score;
stats.quizzesCompleted += 1;

await updateDailyStreak(stats);
await stats.save();

    return res.status(200).json({
      success: true,
      message: "Quiz submitted successfully!",
      data: {
        score,
        correctAnswers,
        totalQuestions,
        percentage: Math.round(
          (correctAnswers / totalQuestions) * 100
        ),
        review: quiz.questions.map((question) => {
  const submitted = evaluatedAnswers.find(
    (item) =>
      String(item.questionId) === String(question._id)
  );

  return {
    questionId: question._id,
    question: question.question,
    options: question.options,
    selectedOption: submitted?.selectedOption ?? -1,
    correctOption: question.correctOption,
    isCorrect: submitted?.isCorrect ?? false,
    explanation: question.explanation,
  };
}),
        attemptId: attempt._id,
        totalXP: stats.totalXP,
        level: Math.floor(stats.totalXP / 500) + 1,
        currentStreak: stats.currentStreak,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already attempted this quiz.",
      });
    }

    console.error("Quiz submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit quiz.",
    });
  }
};

// ==========================================
// SUBMIT DAILY RIDDLE
// ==========================================

exports.submitRiddle = async (req, res) => {
  try {
    const userId = getUserId(req);

    const { riddleId, answer } = req.body;

    if (!mongoose.isValidObjectId(riddleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid riddle ID.",
      });
    }

    if (!answer || !String(answer).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter your answer.",
      });
    }

    const riddle = await DailyRiddle.findOne({
      _id: riddleId,
      isPublished: true,
      publishAt: { $lte: new Date() },
      expiresAt: { $gt: new Date() },
    });

    if (!riddle) {
      return res.status(404).json({
        success: false,
        message: "This riddle is no longer available.",
      });
    }

    let attempt = await PlayZoneAttempt.findOne({
      user: userId,
      contentType: "riddle",
      contentId: riddleId,
    });

    if (attempt?.isCorrect) {
      return res.status(409).json({
        success: false,
        message: "You have already solved this riddle.",
        solved: true,
      });
    }

    const attemptsUsed = attempt?.attemptsCount || 0;

    if (attemptsUsed >= 5) {
      return res.status(429).json({
        success: false,
        message: "You have used all 5 attempts.",
        solved: false,
      });
    }

    const normalizedSubmitted = normalizeAnswer(answer);

    const isCorrect = riddle.acceptedAnswers.some(
      (acceptedAnswer) =>
        normalizeAnswer(acceptedAnswer) === normalizedSubmitted
    );

    const nextAttemptCount = attemptsUsed + 1;

    if (!attempt) {
      attempt = await PlayZoneAttempt.create({
        user: userId,
        contentType: "riddle",
        contentId: riddleId,
        submittedAnswer: String(answer).trim(),
        attemptsCount: 1,
        isCorrect,
        score: isCorrect ? riddle.points : 0,
        completedAt: new Date(),
      });
    } else {
      attempt.submittedAnswer = String(answer).trim();
      attempt.attemptsCount = nextAttemptCount;
      attempt.isCorrect = isCorrect;

      if (isCorrect) {
        attempt.score = riddle.points;
      }

      attempt.completedAt = new Date();

      await attempt.save();
    }

    let stats = await getOrCreateStats(userId);

if (isCorrect) {
  await XPTransaction.create({
    user: userId,
    sourceType: "riddle",
    sourceId: riddle._id,
    points: riddle.points,
    description: `Daily Riddle: ${riddle.title}`,
  });

  stats.totalXP += riddle.points;
  stats.riddlePoints += riddle.points;
  stats.riddlesSolved += 1;

  await updateDailyStreak(stats);
}
// Save updated stats even when today's streak already exists
await stats.save();

    return res.status(200).json({
      success: true,
      solved: isCorrect,
      message: isCorrect
        ? "Correct answer! You earned XP."
        : "Not quite right. Try again!",
      data: {
        attemptsUsed: nextAttemptCount,
        attemptsRemaining: Math.max(
          0,
          5 - nextAttemptCount
        ),
        pointsEarned: isCorrect ? riddle.points : 0,
        totalXP: stats.totalXP,
        level: Math.floor(stats.totalXP / 500) + 1,
      },
    });
  } catch (error) {
    console.error("Riddle submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your answer.",
    });
  }
};

// ==========================================
// SUBMIT SUNDAY MYSTERY
// ==========================================

exports.submitMystery = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { mysteryId, answer } = req.body;

    if (!mongoose.isValidObjectId(mysteryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mystery ID.",
      });
    }

    if (!answer || !String(answer).trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter your answer.",
      });
    }

    const now = new Date();

    const mystery = await MysteryDay.findOne({
      _id: mysteryId,
      isPublished: true,
      publishAt: { $lte: now },
      expiresAt: { $gt: now },
    });

    if (!mystery) {
      return res.status(404).json({
        success: false,
        message: "This Sunday Mystery is no longer available.",
      });
    }

    let attempt = await PlayZoneAttempt.findOne({
      user: userId,
      contentType: "mystery",
      contentId: mysteryId,
    });

    if (attempt?.isCorrect) {
      return res.status(409).json({
        success: false,
        message: "You have already solved this mystery.",
        solved: true,
        attemptsUsed: attempt.attemptsCount,
      });
    }

    const attemptsUsed = attempt?.attemptsCount || 0;

    if (attemptsUsed >= 5) {
      return res.status(429).json({
        success: false,
        message: "You have used all 5 attempts.",
        solved: false,
        attemptsUsed: 5,
        attemptsRemaining: 0,
        answer: mystery.acceptedAnswers[0],
        explanation: mystery.explanation,
      });
    }

    const normalizedSubmitted = normalizeAnswer(answer);

    const isCorrect = mystery.acceptedAnswers.some(
      (acceptedAnswer) =>
        normalizeAnswer(acceptedAnswer) === normalizedSubmitted
    );

    const nextAttemptCount = attemptsUsed + 1;

    if (!attempt) {
      attempt = await PlayZoneAttempt.create({
        user: userId,
        contentType: "mystery",
        contentId: mysteryId,
        submittedAnswer: String(answer).trim(),
        attemptsCount: 1,
        isCorrect,
        score: isCorrect ? 1000 : 0,
        completedAt: now,
      });
    } else {
      attempt.submittedAnswer = String(answer).trim();
      attempt.attemptsCount = nextAttemptCount;
      attempt.isCorrect = isCorrect;
      attempt.score = isCorrect ? 1000 : 0;
      attempt.completedAt = now;

      await attempt.save();
    }

    const stats = await getOrCreateStats(userId);

    let pointsEarned = 0;

    if (isCorrect) {
      pointsEarned = 1000;

      await XPTransaction.create({
        user: userId,
        sourceType: "mystery",
        sourceId: mystery._id,
        points: pointsEarned,
        description: `Sunday Mystery: ${mystery.title}`,
      });

      stats.totalXP += pointsEarned;
      stats.mysteryPoints += pointsEarned;
      stats.mysteriesSolved += 1;

      await updateDailyStreak(stats);
    }

    await stats.save();

    const attemptsRemaining = Math.max(
      0,
      5 - nextAttemptCount
    );

    const attemptsExhausted =
      !isCorrect && attemptsRemaining === 0;

    return res.status(200).json({
      success: true,
      solved: isCorrect,
      completed: isCorrect || attemptsExhausted,

      message: isCorrect
        ? "Brilliant! Mystery solved. You earned 1000 XP!"
        : attemptsExhausted
          ? "You have used all 5 attempts. Here is the solution."
          : "That answer is not correct. Try again!",

      data: {
        attemptsUsed: nextAttemptCount,
        attemptsRemaining,
        pointsEarned,
        totalXP: stats.totalXP,
        level: Math.floor(stats.totalXP / 500) + 1,
        currentStreak: stats.currentStreak,

        ...(attemptsExhausted
          ? {
              answer: mystery.acceptedAnswers[0],
              explanation: mystery.explanation,
            }
          : {}),
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Your mystery attempt is already being processed. Refresh and try again.",
      });
    }

    console.error("Mystery submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your mystery answer.",
    });
  }
};

// ==========================================
// FRIENDS LEADERBOARD
// ==========================================

exports.getLeaderboard = async (req, res) => {
  try {
    const userId = getUserId(req);
    const period = req.query.period || "all";

    if (!["daily", "weekly", "all"].includes(period)) {
      return res.status(400).json({
        success: false,
        message: "Invalid leaderboard period.",
      });
    }

    const currentUser = await User.findById(userId)
      .select("followers following blockedUsers")
      .lean();

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const following = (currentUser.following || []).map(String);
    const followers = (currentUser.followers || []).map(String);

    const mutualFriends = following.filter((id) =>
      followers.includes(id)
    );

    const blockedIds = (currentUser.blockedUsers || []).map(String);

    const allowedIds = [
      userId,
      ...mutualFriends.filter(
        (id) => !blockedIds.includes(id)
      ),
    ];

    const users = await User.find({
      _id: { $in: allowedIds },
      blockedUsers: { $nin: [userId] },
      isActive: { $ne: false },
    })
      .select("_id name username avatar")
      .lean();

    const now = new Date();

    // India timezone: Asia/Kolkata (UTC + 5:30)
    const getIndiaMidnightUTC = (date) => {
      const indiaDate = new Date(
        date.toLocaleString("en-US", {
          timeZone: "Asia/Kolkata",
        })
      );

      indiaDate.setHours(0, 0, 0, 0);

      const localOffset =
        date.getTime() -
        new Date(
          date.toLocaleString("en-US", {
            timeZone: "Asia/Kolkata",
          })
        ).getTime();

      return new Date(indiaDate.getTime() + localOffset);
    };

    let startDate = null;

    if (period === "daily") {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(now);

      const values = Object.fromEntries(
        parts.map((part) => [part.type, part.value])
      );

      startDate = new Date(
        Date.UTC(
          Number(values.year),
          Number(values.month) - 1,
          Number(values.day)
        ) - 330 * 60 * 1000
      );
    }

    if (period === "weekly") {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(now);

      const values = Object.fromEntries(
        parts.map((part) => [part.type, part.value])
      );

      const indiaDate = new Date(
        Date.UTC(
          Number(values.year),
          Number(values.month) - 1,
          Number(values.day)
        )
      );

      const day = indiaDate.getUTCDay();
      const daysSinceMonday = (day + 6) % 7;

      indiaDate.setUTCDate(
        indiaDate.getUTCDate() - daysSinceMonday
      );

      startDate = new Date(
        indiaDate.getTime() - 330 * 60 * 1000
      );
    }

    let xpResults = [];

    if (period === "all") {
      xpResults = await UserPlayStats.find({
        user: { $in: allowedIds },
      })
        .select("user totalXP")
        .lean();
    } else {
      xpResults = await XPTransaction.aggregate([
        {
          $match: {
            user: {
              $in: users.map((user) => user._id),
            },
            createdAt: {
              $gte: startDate,
              $lte: now,
            },
            points: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: "$user",
            totalXP: { $sum: "$points" },
          },
        },
      ]);
    }

    const xpMap = new Map(
      xpResults.map((item) => [
        String(item.user || item._id),
        item.totalXP || 0,
      ])
    );

    const allStats = await UserPlayStats.find({
      user: { $in: allowedIds },
    })
      .select("user totalXP quizPoints riddlePoints gamesWon currentStreak")
      .lean();

    const statsMap = new Map(
      allStats.map((item) => [String(item.user), item])
    );

    const leaderboard = users.map((user) => {
      const stats = statsMap.get(String(user._id));

      const totalXP =
        period === "all"
          ? stats?.totalXP || 0
          : xpMap.get(String(user._id)) || 0;

      return {
        user: {
          _id: user._id,
          name: user.name,
          username: user.username,
          avatar: user.avatar,
        },
        totalXP,
        allTimeXP: stats?.totalXP || 0,
        quizPoints: stats?.quizPoints || 0,
        riddlePoints: stats?.riddlePoints || 0,
        gamesWon: stats?.gamesWon || 0,
        currentStreak: stats?.currentStreak || 0,
        level:
          Math.floor((stats?.totalXP || 0) / 500) + 1,
      };
    });

    leaderboard.sort((a, b) => b.totalXP - a.totalXP);

    const rankedLeaderboard = leaderboard.map(
      (item, index) => ({
        ...item,
        rank: index + 1,
        isMe: String(item.user._id) === String(userId),
      })
    );

    return res.status(200).json({
      success: true,
      period,
      timezone: "Asia/Kolkata",
      data: rankedLeaderboard,
    });
  } catch (error) {
    console.error("Leaderboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load leaderboard.",
    });
  }
};

// ==========================================
// GET MY PLAY ZONE STATS
// ==========================================

exports.getMyStats = async (req, res) => {
  try {
    const userId = getUserId(req);
    const stats = await getOrCreateStats(userId);

    return res.status(200).json({
      success: true,
      data: {
        ...stats.toObject(),
        level: Math.floor(stats.totalXP / 500) + 1,
        nextLevelXP:
          (Math.floor(stats.totalXP / 500) + 1) * 500,
        xpToNextLevel:
          500 - (stats.totalXP % 500),
      },
    });
  } catch (error) {
    console.error("Play Zone stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load your stats.",
    });
  }
};
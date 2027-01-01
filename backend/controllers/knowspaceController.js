const mongoose = require("mongoose");

const KnowledgeQuestion = require("../models/KnowledgeQuestion");
const MindGameContent = require("../models/MindGameContent");
const KnowledgeAttempt = require("../models/KnowledgeAttempt");
const UserPlayStats = require("../models/UserPlayStats");
const XPTransaction = require("../models/XPTransaction");
const User = require("../models/User");

const CATEGORIES = [
  "Science",
  "Technology",
  "History",
  "Geography",
  "Nature",
  "Space",
  "General Knowledge",
];

const isAvailable = (question) =>
  question.isPublished &&
  question.publishAt <= new Date() &&
  (!question.expiresAt || question.expiresAt > new Date());


// GET KNOWSPACE OVERVIEW
exports.getOverview = async (req, res) => {
  try {
    const userId = req.user._id;

    const stats = await UserPlayStats.findOne({ user: userId });

    const [attempts, discovery] = await Promise.all([
      KnowledgeAttempt.find({
        user: userId,
        status: "completed",
      })
        .sort({ completedAt: -1 })
        .limit(5)
        .lean(),

      KnowledgeQuestion.findOne({
        type: "discovery",
        isPublished: true,
        publishAt: { $lte: new Date() },
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } },
        ],
      })
        .sort({ publishAt: -1 })
        .select("question explanation category publishAt")
        .lean(),
    ]);

    const aggregate = await KnowledgeAttempt.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(userId),
          status: "completed",
        },
      },
      {
        $group: {
          _id: null,
          totalAttempts: { $sum: 1 },
          totalCorrect: { $sum: "$correctAnswers" },
          totalQuestions: { $sum: "$totalQuestions" },
          totalXP: { $sum: "$xpEarned" },
        },
      },
    ]);

    const progress = aggregate[0] || {
      totalAttempts: 0,
      totalCorrect: 0,
      totalQuestions: 0,
      totalXP: 0,
    };

    res.json({
      success: true,
      categories: CATEGORIES,
      discovery: discovery || null,
      progress: {
        ...progress,
        accuracy: progress.totalQuestions
          ? Math.round(
              (progress.totalCorrect / progress.totalQuestions) * 100
            )
          : 0,
        level: stats ? stats.level : 1,
        totalXP: stats ? stats.totalXP : 0,
      },
      recentAttempts: attempts,
    });
  } catch (error) {
    console.error("Knowspace overview error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load Knowspace.",
    });
  }
};


// GET QUESTIONS / START QUIZ
exports.startQuiz = async (req, res) => {
  try {
    const { category, difficulty, mode = "standard" } = req.query;

    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category.",
      });
    }

    if (!["Easy", "Medium", "Hard"].includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: "Invalid difficulty.",
      });
    }

    if (!["standard", "quick"].includes(mode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quiz mode.",
      });
    }

    const questionCount = mode === "quick" ? 5 : 10;

    const questions = await KnowledgeQuestion.aggregate([
      {
        $match: {
          type: "quiz",
          category,
          difficulty,
          isPublished: true,
          publishAt: { $lte: new Date() },
          $or: [
            { expiresAt: null },
            { expiresAt: { $gt: new Date() } },
          ],
        },
      },
      { $sample: { size: questionCount } },
      {
        $project: {
          question: 1,
          options: 1,
          category: 1,
          difficulty: 1,
          points: 1,
        },
      },
    ]);

    if (questions.length !== questionCount) {
      return res.status(404).json({
        success: false,
        message: `Not enough published questions available. Required: ${questionCount}, available: ${questions.length}.`,
      });
    }

    const attempt = await KnowledgeAttempt.create({
      user: req.user._id,
      category,
      difficulty,
      mode,
      questionIds: questions.map((q) => q._id),
      totalQuestions: questions.length,
    });

    res.json({
      success: true,
      attemptId: attempt._id,
      mode,
      category,
      difficulty,
      totalQuestions: questions.length,
      questions,
    });
  } catch (error) {
    console.error("Knowspace start quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to start quiz.",
    });
  }
};


// SUBMIT QUIZ
exports.submitQuiz = async (req, res) => {
  try {
    const { attemptId, answers } = req.body;

    if (!mongoose.Types.ObjectId.isValid(attemptId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attempt.",
      });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Answers must be an array.",
      });
    }

    const attempt = await KnowledgeAttempt.findOne({
      _id: attemptId,
      user: req.user._id,
      status: "started",
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found or already submitted.",
      });
    }

    const submittedMap = new Map();

    for (const answer of answers) {
      if (
        !answer.questionId ||
        !mongoose.Types.ObjectId.isValid(answer.questionId) ||
        !Number.isInteger(answer.selectedOption) ||
        answer.selectedOption < -1
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid answer format.",
        });
      }

      const id = String(answer.questionId);

      if (submittedMap.has(id)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate question answers are not allowed.",
        });
      }

      submittedMap.set(id, answer.selectedOption);
    }

    const questions = await KnowledgeQuestion.find({
      _id: { $in: attempt.questionIds },
      type: "quiz",
      isPublished: true,
    });

    if (questions.length !== attempt.questionIds.length) {
      return res.status(400).json({
        success: false,
        message: "Quiz questions are no longer available.",
      });
    }

    const questionMap = new Map(
      questions.map((question) => [
        String(question._id),
        question,
      ])
    );

    let correctAnswers = 0;
    let score = 0;

    const evaluatedAnswers = attempt.questionIds.map((questionId) => {
      const id = String(questionId);
      const question = questionMap.get(id);
      const selectedOption = submittedMap.has(id)
        ? submittedMap.get(id)
        : -1;

      if (
        selectedOption >= question.options.length ||
        selectedOption < -1
      ) {
        throw new Error("Invalid selected option.");
      }

      const isCorrect =
        selectedOption === question.correctOption;

      if (isCorrect) {
        correctAnswers++;
        score += question.points;
      }

      return {
        questionId: question._id,
        selectedOption,
        isCorrect,
      };
    });

    const percentage = Math.round(
      (correctAnswers / attempt.totalQuestions) * 100
    );

    const xpEarned = Math.max(1, score);

    // Atomically prevent duplicate submissions.
    const completedAttempt = await KnowledgeAttempt.findOneAndUpdate(
      {
        _id: attempt._id,
        user: req.user._id,
        status: "started",
      },
      {
        $set: {
          answers: evaluatedAnswers,
          correctAnswers,
          score,
          percentage,
          xpEarned,
          status: "completed",
          completedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!completedAttempt) {
      return res.status(409).json({
        success: false,
        message: "This quiz has already been submitted.",
      });
    }

    // Existing XP system.
    await XPTransaction.create({
      user: req.user._id,
      sourceType: "quiz",
      sourceId: completedAttempt._id,
      points: xpEarned,
      description: `Knowspace: ${attempt.category} quiz`,
    });

    const stats = await UserPlayStats.findOneAndUpdate(
      { user: req.user._id },
      {
        $inc: {
          totalXP: xpEarned,
          quizPoints: xpEarned,
          quizzesCompleted: 1,
        },
        $setOnInsert: {
          user: req.user._id,
        },
      },
      {
        new: true,
        upsert: true,
      }
    );

    const achievements = [];

    if (completedAttempt.percentage === 100) {
      achievements.push("knowspace_perfect_score");
    }

    if (stats.quizzesCompleted >= 1) {
      achievements.push("knowspace_first_quiz");
    }

    if (stats.quizzesCompleted >= 10) {
      achievements.push("knowspace_10_quizzes");
    }

    if (achievements.length) {
      await UserPlayStats.updateOne(
        { user: req.user._id },
        {
          $addToSet: {
            achievements: {
              $each: achievements.map((key) => ({
                key,
                unlockedAt: new Date(),
              })),
            },
          },
        }
      );
    }

    // Return correct answers only after submission.
    const results = attempt.questionIds.map((questionId) => {
      const question = questionMap.get(String(questionId));
      const submitted = evaluatedAnswers.find(
        (answer) =>
          String(answer.questionId) === String(questionId)
      );

      return {
        questionId: question._id,
        question: question.question,
        options: question.options,
        selectedOption: submitted.selectedOption,
        correctOption: question.correctOption,
        isCorrect: submitted.isCorrect,
        explanation: question.explanation,
      };
    });

    res.json({
      success: true,
      result: {
        attemptId: completedAttempt._id,
        totalQuestions: completedAttempt.totalQuestions,
        correctAnswers,
        score,
        percentage,
        xpEarned,
        level: stats.level,
        totalXP: stats.totalXP,
        achievements,
        answers: results,
      },
    });
  } catch (error) {
    console.error("Knowspace submit error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to submit quiz.",
    });
  }
};


// USER HISTORY
exports.getHistory = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 10));

    const [attempts, total] = await Promise.all([
      KnowledgeAttempt.find({
        user: req.user._id,
        status: "completed",
      })
        .sort({ completedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      KnowledgeAttempt.countDocuments({
        user: req.user._id,
        status: "completed",
      }),
    ]);

    res.json({
      success: true,
      attempts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Knowspace history error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load quiz history.",
    });
  }
};


// KNOWSPACE FRIEND LEADERBOARD
exports.getLeaderboard = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user._id)
      .select("followers following blockedUsers");

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const following = (currentUser.following || []).map(String);
    const followers = new Set(
      (currentUser.followers || []).map(String)
    );
    const blocked = new Set(
      (currentUser.blockedUsers || []).map(String)
    );

    const mutualIds = following.filter(
      (id) => followers.has(id) && !blocked.has(id)
    );

    mutualIds.push(String(req.user._id));

    const users = await User.find({
      _id: { $in: mutualIds },
      isActive: { $ne: false },
    }).select("_id name username avatar");

    const userIds = users.map((user) => user._id);

    const leaderboard = await KnowledgeAttempt.aggregate([
      {
        $match: {
          user: { $in: userIds },
          status: "completed",
        },
      },
      {
        $group: {
          _id: "$user",
          totalXP: { $sum: "$xpEarned" },
          quizzesCompleted: { $sum: 1 },
          totalCorrect: { $sum: "$correctAnswers" },
          totalQuestions: { $sum: "$totalQuestions" },
        },
      },
      { $sort: { totalXP: -1, quizzesCompleted: -1 } },
    ]);

    const scoreMap = new Map(
      leaderboard.map((item) => [
        String(item._id),
        item,
      ])
    );

    const rows = users.map((user) => {
      const stats = scoreMap.get(String(user._id));

      return {
        user,
        totalXP: stats?.totalXP || 0,
        quizzesCompleted: stats?.quizzesCompleted || 0,
        accuracy: stats?.totalQuestions
          ? Math.round(
              (stats.totalCorrect / stats.totalQuestions) * 100
            )
          : 0,
      };
    });

    rows.sort((a, b) => b.totalXP - a.totalXP);

    res.json({
      success: true,
      leaderboard: rows.map((row, index) => ({
        rank: index + 1,
        ...row,
      })),
    });
  } catch (error) {
    console.error("Knowspace leaderboard error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load leaderboard.",
    });
  }
};
// GET PUBLISHED MIND GAMES CONTENT
exports.getMindGameContent = async (req, res) => {
  try {
    const { gameId } = req.params;

    const allowedGames = [
      "movie",
      "song",
      "emoji",
      "personality",
    ];

    if (!allowedGames.includes(gameId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid game selected.",
      });
    }

    const now = new Date();

    const content = await MindGameContent.find({
      gameId,
      isPublished: true,
      publishAt: { $lte: now },
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: now } },
      ],
    })
      .select("-content.correctAnswer -content.answer -content.answers")
      .sort({ createdAt: -1 })
      .lean();

    if (!content.length) {
      return res.status(404).json({
        success: false,
        message: "No published content is available for this game yet.",
        content: [],
      });
    }

    return res.json({
      success: true,
      gameId,
      content,
    });
  } catch (error) {
    console.error("Mind game content error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load game content.",
    });
  }
};
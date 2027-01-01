const mongoose = require("mongoose");

const MindGameContent = require("../models/MindGameContent");
const MindGameAttempt = require("../models/MindGameAttempt");
const UserPlayStats = require("../models/UserPlayStats");
const XPTransaction = require("../models/XPTransaction");

const ALLOWED_GAMES = [
  "movie",
  "song",
  "lyrics",
  "personality",
  "emoji",
  "thisorthat",
  "mystery",
];

const OBJECTIVE_GAMES = [
  "movie",
  "song",
  "lyrics",
  "emoji",
  "mystery",
];

const normalize = (value) =>
  String(value ?? "").trim().toLowerCase();

const isPublished = (item) => {
  const now = new Date();

  return (
    item.isPublished &&
(!item.publishAt || item.publishAt <= now) &&
    (!item.expiresAt || item.expiresAt > now)
  );
};

const publicContent = (item) => {
  const content = item.content || {};

  return {
    id: item._id,
    gameId: item.gameId,
    title: item.title,
    description: item.description,
    difficulty: item.difficulty,
    content: {
      instructions: content.instructions || "",
      rounds: (content.rounds || []).map((round) => ({
        questionId: round.questionId,
        prompt: round.prompt,
        mediaUrl: round.mediaUrl || "",
        mediaType: round.mediaType || "",
        options: round.options || [],
        points: Number(round.points || 10),
        clue: round.clue || "",
        clues: round.clues || [],
      })),
    },
  };
};

// GET AVAILABLE GAMES
exports.getGames = async (req, res) => {
  try {
    const now = new Date();

    const counts = await MindGameContent.aggregate([
      {
        $match: {
          gameId: { $in: ALLOWED_GAMES },
          isPublished: true,
          publishAt: { $lte: now },
          $or: [
            { expiresAt: null },
            { expiresAt: { $gt: now } },
          ],
        },
      },
      {
        $group: {
          _id: "$gameId",
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = {};

    counts.forEach((item) => {
      countMap[item._id] = item.count;
    });

    return res.json({
      success: true,
      games: ALLOWED_GAMES.map((gameId) => ({
        gameId,
        available: countMap[gameId] || 0,
      })),
    });
  } catch (error) {
    console.error("Get Mind Games:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load games.",
    });
  }
};

// START GAME
exports.startGame = async (req, res) => {
  try {
    const { gameId } = req.params;
    const { difficulty } = req.query;

    if (!ALLOWED_GAMES.includes(gameId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid game.",
      });
    }

    if (
      difficulty &&
      !["Easy", "Medium", "Hard"].includes(difficulty)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid difficulty.",
      });
    }

    const filter = {
      gameId,
      isPublished: true,
      publishAt: { $lte: new Date() },
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } },
      ],
    };

    if (difficulty) {
      filter.difficulty = difficulty;
    }

    const available = await MindGameContent.aggregate([
      { $match: filter },
      { $sample: { size: 1 } },
    ]);

    if (!available.length) {
      return res.status(404).json({
        success: false,
        message: "No published challenges are available right now.",
      });
    }

    const selected = available[0];
    const rounds = selected.content?.rounds || [];

    if (!rounds.length) {
      return res.status(422).json({
        success: false,
        message: "This challenge has no playable rounds.",
      });
    }

    const invalidRound = rounds.some(
      (round) =>
        !round.questionId ||
        !round.prompt ||
        !Array.isArray(round.options) ||
        !round.options.length
    );

    if (invalidRound) {
      return res.status(422).json({
        success: false,
        message: "This challenge has incomplete round data.",
      });
    }

    const attempt = await MindGameAttempt.create({
      user: req.user.id,
      gameId,
      contentId: selected._id,
      totalQuestions: rounds.length,
      status: "started",
    });

    return res.status(201).json({
      success: true,
      attemptId: attempt._id,
      game: publicContent(selected),
    });
  } catch (error) {
    console.error("Start Mind Game:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start this game.",
    });
  }
};

// EVALUATE PERSONALITY QUIZ
const calculatePersonality = (rounds, answers) => {
  const scores = {};

  rounds.forEach((round) => {
    const submitted = answers.find(
      (item) => item.questionId === round.questionId
    );

    const selectedOption = round.options.find(
      (option) =>
        normalize(option.value ?? option.label ?? option) ===
        normalize(submitted?.answer)
    );

    const profileKey = selectedOption?.profileKey;

    if (profileKey) {
      scores[profileKey] = (scores[profileKey] || 0) + 1;
    }
  });

  const sorted = Object.entries(scores).sort(
    (a, b) => b[1] - a[1]
  );

  const winner = sorted[0];

  return winner
    ? {
        profileKey: winner[0],
        score: winner[1],
        profiles: scores,
      }
    : null;
};

// SUBMIT GAME
exports.submitGame = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { attemptId } = req.params;
    const { answers } = req.body;

    if (!mongoose.isValidObjectId(attemptId)) {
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

    const attempt = await MindGameAttempt.findOne({
      _id: attemptId,
      user: req.user.id,
      status: "started",
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Active attempt not found or already submitted.",
      });
    }

    const content = await MindGameContent.findOne({
      _id: attempt.contentId,
      gameId: attempt.gameId,
    });

    if (!content || !isPublished(content)) {
      return res.status(404).json({
        success: false,
        message: "Game content is no longer available.",
      });
    }

    const rounds = content.content?.rounds || [];

    if (answers.length !== rounds.length) {
      return res.status(400).json({
        success: false,
        message: "Please answer every round.",
      });
    }

    const submittedIds = answers.map((item) =>
      String(item.questionId)
    );

    if (
      new Set(submittedIds).size !== rounds.length ||
      rounds.some(
        (round) =>
          !submittedIds.includes(String(round.questionId))
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or duplicate answers.",
      });
    }

    let score = 0;
    let correctCount = 0;

    const evaluatedAnswers = rounds.map((round) => {
      const submitted = answers.find(
        (item) =>
          String(item.questionId) === String(round.questionId)
      );

      const answer = submitted?.answer ?? "";

      let isCorrect = false;

     if (OBJECTIVE_GAMES.includes(attempt.gameId)) {
  const acceptedAnswers = [
  round.answer,
  round.correctAnswer,
  round.correctAnswerText,
  ...(Array.isArray(round.acceptedAnswers)
    ? round.acceptedAnswers
    : []),
].filter(Boolean);

  isCorrect = acceptedAnswers.some(
    (correct) => normalize(correct) === normalize(answer)
  );
}
      const points = isCorrect
        ? Math.max(0, Number(round.points || 10))
        : 0;

      if (isCorrect) {
        score += points;
        correctCount += 1;
      }

      return {
        questionId: round.questionId,
        answer,
        isCorrect,
        points,
      };
    });

    let personalityResult = null;

    if (attempt.gameId === "personality") {
      personalityResult = calculatePersonality(
        rounds,
        answers
      );

      if (!personalityResult) {
        return res.status(422).json({
          success: false,
          message: "Personality profiles are not configured.",
        });
      }
    }

    // Preference-based games award completion XP.
    const xpEarned = [
      "personality",
      "thisorthat",
    ].includes(attempt.gameId)
      ? 10
      : Math.min(score, 100);

    await session.withTransaction(async () => {
      const completed = await MindGameAttempt.findOneAndUpdate(
        {
          _id: attempt._id,
          user: req.user.id,
          status: "started",
        },
        {
          $set: {
            answers: evaluatedAnswers,
            score,
            xpEarned,
            status: "completed",
            completedAt: new Date(),
          },
        },
        {
          new: true,
          session,
        }
      );

      if (!completed) {
        throw new Error("ATTEMPT_ALREADY_COMPLETED");
      }

      if (xpEarned > 0) {
        await XPTransaction.create(
          [
            {
              user: req.user.id,
              sourceType: "game",
              sourceId: completed._id,
              points: xpEarned,
              description: `${attempt.gameId} completed`,
            },
          ],
          { session }
        );

        await UserPlayStats.findOneAndUpdate(
          { user: req.user.id },
          {
            $inc: {
              totalXP: xpEarned,
            },
            $setOnInsert: {
              user: req.user.id,
            },
          },
          {
            upsert: true,
            new: true,
            session,
          }
        );
      }
    });

    return res.json({
      success: true,
      result: {
        gameId: attempt.gameId,
        score,
        correctAnswers: correctCount,
        totalQuestions: rounds.length,
        xpEarned,
        personalityResult,
        answers: evaluatedAnswers,
      },
    });
  } catch (error) {
    if (
      error.message === "ATTEMPT_ALREADY_COMPLETED" ||
      error.code === 11000
    ) {
      return res.status(409).json({
        success: false,
        message: "This attempt has already been submitted.",
      });
    }

    console.error("Submit Mind Game:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your game.",
    });
  } finally {
    await session.endSession();
  }
};

// GAME HISTORY
exports.getGameHistory = async (req, res) => {
  try {
    const { gameId } = req.query;

    const filter = {
      user: req.user.id,
      status: "completed",
    };

    if (gameId) {
      if (!ALLOWED_GAMES.includes(gameId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid game.",
        });
      }

      filter.gameId = gameId;
    }

    const attempts = await MindGameAttempt.find(filter)
      .sort({ completedAt: -1 })
      .limit(50)
      .select(
        "gameId score totalQuestions xpEarned completedAt"
      )
      .lean();

    return res.json({
      success: true,
      attempts,
    });
  } catch (error) {
    console.error("Mind Game History:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load game history.",
    });
  }
};
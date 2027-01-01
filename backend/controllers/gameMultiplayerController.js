const mongoose = require("mongoose");
const GameSession = require("../models/GameSession");

const GAME_IDS = [
  "tictactoe",
  "rps",
  "2048",
  "memory",
  "snake",
  "hangman",
  "wouldyourather",
  "emoji",
];

const getId = (value) => String(value?._id || value);

const emitSession = (req, session, event = "game_session_updated") => {
  const io = req.app.get("io");

  if (!io) return;

  session.players.forEach((player) => {
    io.to(`user:${getId(player)}`).emit(event, session);
  });
};

const randomItem = (items) =>
  items[Math.floor(Math.random() * items.length)];

const createInitialGameState = (gameId, players) => {
  const playerIds = players.map(getId);

  const common = {
    turnIndex: 0,
    scores: playerIds.map((player) => ({ player, score: 0 })),
    completed: false,
    outcome: null,
    round: 1,
  };

  switch (gameId) {
    case "rps":
      return {
        ...common,
        choices: {},
        roundResult: null,
        wins: playerIds.map((player) => ({ player, wins: 0 })),
        draws: 0,
      };

    case "2048": {
      const board = Array(16).fill(0);
      board[randomItem([...Array(16).keys()])] = 2;

      let second = randomItem([...Array(16).keys()]);
      while (board[second] !== 0) {
        second = randomItem([...Array(16).keys()]);
      }

      board[second] = 2;

      return {
        ...common,
        board,
        activePlayer: playerIds[0],
        scores: playerIds.map((player) => ({ player, score: 0 })),
        highestTile: 2,
      };
    }

    case "memory": {
      const emojis = [
        "🍓", "🍋", "🍉", "🍇",
        "🍒", "🥝", "🍍", "🥑",
      ];

      const cards = [...emojis, ...emojis]
        .sort(() => Math.random() - 0.5)
        .map((emoji, index) => ({ id: index, emoji }));

      return {
        ...common,
        cards,
        activePlayer: playerIds[0],
        flipped: [],
        matched: [],
        moves: 0,
      };
    }

    case "snake":
      return {
        ...common,
        snakes: playerIds.map((player, index) => ({
          player,
          body: index === 0
            ? [[3, 5], [2, 5], [1, 5]]
            : [[11, 9], [12, 9], [13, 9]],
          direction: index === 0 ? "RIGHT" : "LEFT",
          score: 0,
          alive: true,
        })),
        food: [7, 7],
        boardSize: 15,
      };

    case "hangman":
      return {
        ...common,
        word: randomItem([
          "JAVASCRIPT",
          "RAINBOW",
          "ELEPHANT",
          "SUNSHINE",
          "COMPUTER",
          "BUTTERFLY",
          "CHOCOLATE",
          "GARDEN",
          "ADVENTURE",
          "MOUNTAIN",
        ]),
        guesses: [],
        activePlayer: playerIds[0],
        wrongGuesses: 0,
        maxWrongGuesses: 6,
      };

    case "wouldyourather":
      return {
        ...common,
        questions: [
          ["Travel anywhere for free", "Eat your favourite food forever"],
          ["Read minds", "Become invisible"],
          ["Live near the beach", "Live near the mountains"],
          ["Never use social media", "Never watch movies"],
          ["Time travel to the past", "Travel to the future"],
          ["Have unlimited money", "Have unlimited free time"],
          ["Talk to animals", "Speak every language"],
          ["Always be early", "Never wait in a queue"],
          ["Explore space", "Explore the deep ocean"],
          ["Live without music", "Live without movies"],
        ],
        answers: {},
      };

    case "emoji":
      return {
        ...common,
        questions: [
          { emojis: "🦁👑", answer: "lion king" },
          { emojis: "🕷️🧑", answer: "spiderman" },
          { emojis: "🌧️☂️", answer: "rainy day" },
          { emojis: "🌙⭐", answer: "night sky" },
          { emojis: "🍎📱", answer: "apple phone" },
          { emojis: "🐠🌊", answer: "finding nemo" },
          { emojis: "❄️👸", answer: "frozen" },
          { emojis: "🦇👨", answer: "batman" },
          { emojis: "🚀🌕", answer: "moon landing" },
          { emojis: "🍫🎂", answer: "chocolate cake" },
        ],
        answers: {},
      };

    default:
      return {};
  }
};

const getActiveSession = async (sessionId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) return null;

  return GameSession.findOne({
    _id: sessionId,
    players: userId,
    status: "active",
  });
};

exports.submitGameAction = async (req, res) => {
  try {
    const { action, payload = {} } = req.body;

    const session = await getActiveSession(
      req.params.sessionId,
      req.user.id
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Active game session not found.",
      });
    }

    if (!GAME_IDS.includes(session.gameId)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported game.",
      });
    }

    const state = session.gameState || {};
    const playerId = req.user.id;
    const opponentId = session.players
      .map(getId)
      .find((id) => id !== playerId);

    if (!opponentId) {
      return res.status(400).json({
        success: false,
        message: "A second player is required.",
      });
    }

    if (state.completed) {
      return res.status(409).json({
        success: false,
        message: "This game has already finished.",
      });
    }

    switch (session.gameId) {
      case "tictactoe":
        return res.status(400).json({
          success: false,
          message: "Use the existing Tic Tac Toe move endpoint.",
        });

      case "rps": {
        if (action !== "choose") break;

        const choice = payload.choice;

        if (!["Rock", "Paper", "Scissors"].includes(choice)) {
          return res.status(400).json({
            success: false,
            message: "Invalid choice.",
          });
        }

        if (state.choices?.[playerId]) {
          return res.status(409).json({
            success: false,
            message: "Your choice has already been submitted.",
          });
        }

        state.choices = {
          ...(state.choices || {}),
          [playerId]: choice,
        };

        if (state.choices[opponentId]) {
          const a = state.choices[playerId];
          const b = state.choices[opponentId];

          let winner = null;

          if (a !== b) {
            const aWins =
              (a === "Rock" && b === "Scissors") ||
              (a === "Paper" && b === "Rock") ||
              (a === "Scissors" && b === "Paper");

            winner = aWins ? playerId : opponentId;
          }

          if (winner) {
            state.wins = (state.wins || []).map((item) => ({
              ...item,
              wins: item.wins + (getId(item.player) === winner ? 1 : 0),
            }));
          } else {
            state.draws = (state.draws || 0) + 1;
          }

          state.roundResult = {
            choices: state.choices,
            winner,
            draw: !winner,
          };

          const winningPlayer = state.wins.find(
            (item) => item.wins >= 3
          );

          if (winningPlayer) {
            state.completed = true;
            state.outcome = {
              winner: getId(winningPlayer.player),
              draw: false,
            };
            session.status = "completed";
            session.winner = getId(winningPlayer.player);
          } else {
            state.round += 1;
            state.choices = {};
          }
        }

        break;
      }

      case "2048": {
        if (action !== "move") break;

        if (getId(state.activePlayer) !== playerId) {
          return res.status(403).json({
            success: false,
            message: "Wait for your opponent's turn.",
          });
        }

        const direction = payload.direction;

        if (!["LEFT", "RIGHT", "UP", "DOWN"].includes(direction)) {
          return res.status(400).json({
            success: false,
            message: "Invalid direction.",
          });
        }

        const rows = Array.from({ length: 4 }, (_, row) =>
          state.board.slice(row * 4, row * 4 + 4)
        );

        let gained = 0;

        const processLine = (line) => {
          const values = line.filter(Boolean);

          for (let index = 0; index < values.length - 1; index++) {
            if (values[index] === values[index + 1]) {
              values[index] *= 2;
              gained += values[index];
              values.splice(index + 1, 1);
            }
          }

          while (values.length < 4) values.push(0);
          return values;
        };

        let result;

        if (direction === "LEFT" || direction === "RIGHT") {
          result = rows.map((row) => {
            const line = direction === "RIGHT" ? [...row].reverse() : row;
            const processed = processLine(line);
            return direction === "RIGHT" ? processed.reverse() : processed;
          });
        } else {
          const columns = [0, 1, 2, 3].map((col) =>
            rows.map((row) => row[col])
          );

          const processed = columns.map((column) => {
            const line = direction === "DOWN"
              ? [...column].reverse()
              : column;

            const values = processLine(line);
            return direction === "DOWN" ? values.reverse() : values;
          });

          result = [0, 1, 2, 3].map((row) =>
            [0, 1, 2, 3].map((col) => processed[col][row])
          );
        }

        const board = result.flat();

        if (board.every((value, index) => value === state.board[index])) {
          return res.status(400).json({
            success: false,
            message: "That move does not change the board.",
          });
        }

        const empty = board
          .map((value, index) => value === 0 ? index : -1)
          .filter((index) => index !== -1);

        if (empty.length) {
          board[randomItem(empty)] = Math.random() < 0.9 ? 2 : 4;
        }

        state.board = board;
        state.scores = state.scores.map((item) => ({
          ...item,
          score: item.score + (getId(item.player) === playerId ? gained : 0),
        }));

        state.highestTile = Math.max(...board);

        const hasMoves = board.some((value, index) => {
          if (value === 0) return true;

          const row = Math.floor(index / 4);
          const col = index % 4;

          return (
            (col < 3 && board[index + 1] === value) ||
            (row < 3 && board[index + 4] === value)
          );
        });

        if (board.some((value) => value >= 2048) || !hasMoves) {
          state.completed = true;
          state.outcome = { winner: playerId, draw: false };
          session.status = "completed";
          session.winner = playerId;
        } else {
          state.activePlayer = opponentId;
        }

        break;
      }

      case "memory": {
        if (action !== "flip") break;

        const index = Number(payload.index);

        if (
          !Number.isInteger(index) ||
          index < 0 ||
          index >= state.cards.length ||
          state.matched.includes(index) ||
          state.flipped.length >= 2 ||
          state.flipped.includes(index)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid card selection.",
          });
        }

        if (getId(state.activePlayer || session.currentTurn || session.createdBy) !== playerId) {
          return res.status(403).json({
            success: false,
            message: "Wait for your turn.",
          });
        }

        state.flipped.push(index);

        if (state.flipped.length === 2) {
          const [first, second] = state.flipped;
          state.moves = (state.moves || 0) + 1;

          if (
            state.cards[first].emoji === state.cards[second].emoji
          ) {
            state.matched = [...state.matched, first, second];

            state.scores = state.scores.map((item) => ({
              ...item,
              score: item.score + (getId(item.player) === playerId ? 10 : 0),
            }));

            if (state.matched.length === state.cards.length) {
              state.completed = true;

              const sorted = [...state.scores].sort(
                (a, b) => b.score - a.score
              );

              const draw = sorted[0].score === sorted[1].score;
              state.outcome = {
                winner: draw ? null : getId(sorted[0].player),
                draw,
              };

              session.status = "completed";
              session.winner = draw ? null : getId(sorted[0].player);
              session.isDraw = draw;
            }
          } else {
            state.pendingMismatch = true;
          }
        }

        break;
      }

      case "snake": {
        if (action !== "move") break;

        const direction = payload.direction;

        if (!["UP", "DOWN", "LEFT", "RIGHT"].includes(direction)) {
          return res.status(400).json({
            success: false,
            message: "Invalid direction.",
          });
        }

        const snake = state.snakes.find(
          (item) => getId(item.player) === playerId
        );

        if (!snake || !snake.alive) {
          return res.status(400).json({
            success: false,
            message: "Your snake is no longer active.",
          });
        }

        const opposites = {
          UP: "DOWN",
          DOWN: "UP",
          LEFT: "RIGHT",
          RIGHT: "LEFT",
        };

        if (opposites[snake.direction] === direction) {
          return res.status(400).json({
            success: false,
            message: "You cannot reverse directly.",
          });
        }

        snake.direction = direction;

        const [x, y] = snake.body[0];
        const next = [x, y];

        if (direction === "UP") next[1]--;
        if (direction === "DOWN") next[1]++;
        if (direction === "LEFT") next[0]--;
        if (direction === "RIGHT") next[0]++;

        const hitWall =
          next[0] < 0 || next[0] >= 15 ||
          next[1] < 0 || next[1] >= 15;

        const hitSelf = snake.body.some(
          (part) => part[0] === next[0] && part[1] === next[1]
        );

        if (hitWall || hitSelf) {
          snake.alive = false;
        } else {
          snake.body.unshift(next);

          if (
            next[0] === state.food[0] &&
            next[1] === state.food[1]
          ) {
            snake.score += 10;
            state.scores = state.scores.map((item) => ({
              ...item,
              score: getId(item.player) === playerId
                ? snake.score
                : item.score,
            }));

            const occupied = state.snakes.flatMap((item) => item.body);
            const empty = [];

            for (let x = 0; x < 15; x++) {
              for (let y = 0; y < 15; y++) {
                if (!occupied.some((part) => part[0] === x && part[1] === y)) {
                  empty.push([x, y]);
                }
              }
            }

            if (empty.length) state.food = randomItem(empty);
          } else {
            snake.body.pop();
          }
        }

        if (state.snakes.every((item) => !item.alive)) {
          state.completed = true;

          const sorted = [...state.snakes].sort(
            (a, b) => b.score - a.score
          );

          const draw = sorted[0].score === sorted[1].score;

          state.outcome = {
            winner: draw ? null : getId(sorted[0].player),
            draw,
          };

          session.status = "completed";
          session.winner = draw ? null : getId(sorted[0].player);
          session.isDraw = draw;
        }

        break;
      }

      case "hangman": {
        if (action !== "guess") break;

        const letter = String(payload.letter || "").toUpperCase();

        if (!/^[A-Z]$/.test(letter) || state.guesses.includes(letter)) {
          return res.status(400).json({
            success: false,
            message: "Invalid or repeated letter.",
          });
        }

        if (getId(state.activePlayer || session.currentTurn || session.createdBy) !== playerId) {
          return res.status(403).json({
            success: false,
            message: "Wait for your turn.",
          });
        }

        state.guesses.push(letter);

        if (state.word.includes(letter)) {
          state.scores = state.scores.map((item) => ({
            ...item,
            score: item.score + (getId(item.player) === playerId ? 10 : 0),
          }));
        } else {
          state.wrongGuesses += 1;
        }

        const won = state.word
          .split("")
          .every((character) => state.guesses.includes(character));

        const lost = state.wrongGuesses >= state.maxWrongGuesses;

        if (won || lost) {
          state.completed = true;
          state.outcome = {
            winner: won ? playerId : null,
            draw: false,
          };

          session.status = "completed";
          session.winner = won ? playerId : null;
        } else {
          state.activePlayer = opponentId;
        }

        break;
      }

      case "wouldyourather": {
        if (action !== "answer") break;

        const answer = Number(payload.answer);

        if (![0, 1].includes(answer)) {
          return res.status(400).json({
            success: false,
            message: "Choose one of the two options.",
          });
        }

        if (state.answers?.[playerId] !== undefined) {
          return res.status(409).json({
            success: false,
            message: "You have already answered this question.",
          });
        }

        state.answers = {
          ...(state.answers || {}),
          [playerId]: answer,
        };

        if (state.answers[opponentId] !== undefined) {
          state.roundAnswers = state.answers;
          state.scores = state.scores.map((item) => ({
            ...item,
            score: item.score + 10,
          }));

          state.answers = {};
          state.round += 1;

          if (state.round > state.questions.length) {
            state.completed = true;
            state.outcome = { winner: null, draw: true };
            session.status = "completed";
            session.isDraw = true;
          }
        }

        break;
      }

      case "emoji": {
        if (action !== "answer") break;

        const question = state.questions[state.round - 1];
        const answer = String(payload.answer || "").trim().toLowerCase();

        if (!question || !answer) {
          return res.status(400).json({
            success: false,
            message: "Enter an answer.",
          });
        }

        if (state.answers?.[playerId] !== undefined) {
          return res.status(409).json({
            success: false,
            message: "Your answer has already been submitted.",
          });
        }

        const correct = answer === question.answer;

        state.answers = {
          ...(state.answers || {}),
          [playerId]: {
            answer,
            correct,
          },
        };

        if (correct) {
          state.scores = state.scores.map((item) => ({
            ...item,
            score: item.score + (getId(item.player) === playerId ? 10 : 0),
          }));
        }

        if (state.answers[opponentId] !== undefined) {
          state.roundAnswers = state.answers;
          state.answers = {};
          state.round += 1;

          if (state.round > state.questions.length) {
            state.completed = true;

            const sorted = [...state.scores].sort(
              (a, b) => b.score - a.score
            );

            const draw = sorted[0].score === sorted[1].score;

            state.outcome = {
              winner: draw ? null : getId(sorted[0].player),
              draw,
            };

            session.status = "completed";
            session.winner = draw ? null : getId(sorted[0].player);
            session.isDraw = draw;
          }
        }

        break;
      }

      default:
        return res.status(400).json({
          success: false,
          message: "Unknown game action.",
        });
    }

    session.gameState = state;
    session.markModified("gameState");
    session.lastPlayedAt = new Date();

    await session.save();
    emitSession(req, session);

    return res.json({
      success: true,
      session,
    });
  } catch (error) {
    console.error("Multiplayer game action:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process game action.",
    });
  }
};

exports.rematchGame = async (req, res) => {
  try {
    const oldSession = await GameSession.findOne({
      _id: req.params.sessionId,
      players: req.user.id,
      status: "completed",
    });

    if (!oldSession) {
      return res.status(404).json({
        success: false,
        message: "Completed game session not found.",
      });
    }

    const newSession = await GameSession.create({
      gameId: oldSession.gameId,
      players: oldSession.players,
      createdBy: oldSession.createdBy,
      status: "active",
      currentTurn: oldSession.createdBy,
      gameState: createInitialGameState(
        oldSession.gameId,
        oldSession.players
      ),
    });

    newSession.lastPlayedAt = new Date();
    await newSession.save();

    emitSession(req, newSession, "game_rematch_started");

    return res.status(201).json({
      success: true,
      session: newSession,
    });
  } catch (error) {
    console.error("Game rematch:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to start rematch.",
    });
  }
};
exports.createInitialGameState = createInitialGameState;
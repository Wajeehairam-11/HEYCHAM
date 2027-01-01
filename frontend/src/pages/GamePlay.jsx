import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  RotateCcw,
  Pause,
  Play,
  Trophy,
  Heart,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ArrowLeft as Left,
  ArrowRight,
  Home,
} from "lucide-react";

import "./GamePlay.css";

const STORAGE_PREFIX = "heycham_game_";
const BEST_PREFIX = "heycham_best_";

const emojiQuestions = [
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
];

const wouldYouRatherQuestions = [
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
];

const hangmanWords = [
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
];

const memoryEmojis = [
  "🍓", "🍋", "🍉", "🍇",
  "🍒", "🥝", "🍍", "🥑",
];

const randomItem = (items) =>
  items[Math.floor(Math.random() * items.length)];

const create2048Board = () => {
  const board = Array(16).fill(0);
  add2048Tile(board);
  add2048Tile(board);
  return board;
};

const add2048Tile = (board) => {
  const empty = board
    .map((value, index) => value === 0 ? index : -1)
    .filter((index) => index !== -1);

  if (!empty.length) return;

  const position = randomItem(empty);
  board[position] = Math.random() < 0.9 ? 2 : 4;
};

const createMemoryCards = () =>
  [...memoryEmojis, ...memoryEmojis]
    .sort(() => Math.random() - 0.5)
    .map((emoji, index) => ({ id: index, emoji }));

const createInitialState = (id) => {
  switch (id) {
    case "rps":
      return {
        score: 0,
        round: 1,
        playerWins: 0,
        computerWins: 0,
        draws: 0,
        rpsChoice: "",
        computerChoice: "",
        rpsResult: "",
        completed: false,
        outcome: "",
      };

    case "2048":
      return {
        score: 0,
        board: create2048Board(),
        completed: false,
        outcome: "",
      };

    case "memory":
      return {
        score: 0,
        cards: createMemoryCards(),
        flipped: [],
        matched: [],
        moves: 0,
        completed: false,
        outcome: "",
      };

    case "snake":
      return {
        score: 0,
        snake: [[5, 5], [4, 5], [3, 5]],
        food: [8, 8],
        direction: "RIGHT",
        completed: false,
        outcome: "",
      };

    case "hangman":
      return {
        score: 0,
        word: randomItem(hangmanWords),
        guesses: [],
        completed: false,
        outcome: "",
      };

    case "wouldyourather":
      return {
        score: 0,
        choice: "",
        questionIndex: 0,
        completed: false,
        outcome: "",
      };

    case "emoji":
      return {
        score: 0,
        emojiIndex: 0,
        emojiAnswer: "",
        emojiFeedback: "",
        completed: false,
        outcome: "",
      };

    default:
      return {};
  }
};

const loadGame = (id) => {
  try {
    const saved = JSON.parse(
      localStorage.getItem(`${STORAGE_PREFIX}${id}`)
    );

    if (saved && typeof saved === "object") {
      return { ...createInitialState(id), ...saved };
    }
  } catch {
    // Start a fresh game if saved data is invalid.
  }

  return createInitialState(id);
};

function GamePlay({ game, onExit }) {
  const gameId = game?.id;

  const [state, setState] = useState(() => loadGame(gameId));
  const [paused, setPaused] = useState(false);
  const touchStart = useRef(null);

  const {
    score = 0,
    completed = false,
    outcome = "",
  } = state;

  const [bestScore, setBestScore] = useState(
    () => Number(localStorage.getItem(`${BEST_PREFIX}${gameId}`)) || 0
  );

  const update = (changes) => {
    setState((previous) => ({
      ...previous,
      ...changes,
    }));
  };

  // SAVE COMPLETE GAME PROGRESS
  useEffect(() => {
    if (!gameId) return;

    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}${gameId}`,
        JSON.stringify(state)
      );
    } catch (error) {
      console.error("Unable to save game progress:", error);
    }
  }, [gameId, state]);

  // SAVE BEST SCORE
  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      localStorage.setItem(`${BEST_PREFIX}${gameId}`, String(score));
    }
  }, [score, bestScore, gameId]);

  const finishGame = (result, finalScore = score) => {
    setState((previous) => ({
      ...previous,
      score: finalScore,
      completed: true,
      outcome: result,
    }));
  };

  // ROCK PAPER SCISSORS
  const playRPS = (player) => {
    if (paused || completed) return;

    const computer = randomItem(["Rock", "Paper", "Scissors"]);

    let result = "It's a draw!";
    let playerWins = state.playerWins;
    let computerWins = state.computerWins;
    let draws = state.draws;
    let nextScore = score;

    if (player === computer) {
      draws++;
    } else if (
      (player === "Rock" && computer === "Scissors") ||
      (player === "Paper" && computer === "Rock") ||
      (player === "Scissors" && computer === "Paper")
    ) {
      result = "You won this round!";
      playerWins++;
      nextScore += 10;
    } else {
      result = "Computer wins this round!";
      computerWins++;
    }

    const matchFinished = playerWins === 3 || computerWins === 3;

    setState((previous) => ({
      ...previous,
      rpsChoice: player,
      computerChoice: computer,
      rpsResult: result,
      playerWins,
      computerWins,
      draws,
      score: nextScore,
      round: previous.round + 1,
      completed: matchFinished,
      outcome: matchFinished
        ? playerWins === 3 ? "win" : "lose"
        : "",
    }));
  };

  // 2048
  const move2048 = useCallback((direction) => {
    if (paused || completed || gameId !== "2048") return;

    setState((previous) => {
      const rows = [];

      for (let row = 0; row < 4; row++) {
        rows.push(previous.board.slice(row * 4, row * 4 + 4));
      }

      let gained = 0;

      const processLine = (line) => {
        const values = line.filter(Boolean);

        for (let i = 0; i < values.length - 1; i++) {
          if (values[i] === values[i + 1]) {
            values[i] *= 2;
            gained += values[i];
            values.splice(i + 1, 1);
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

          return direction === "RIGHT"
            ? processed.reverse()
            : processed;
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

          return direction === "DOWN"
            ? values.reverse()
            : values;
        });

        result = [0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) => processed[col][row])
        );
      }

      const flattened = result.flat();

      if (flattened.every((value, index) =>
        value === previous.board[index]
      )) {
        return previous;
      }

      add2048Tile(flattened);

      const nextScore = previous.score + gained;
      const won = flattened.some((value) => value >= 2048);

      const hasMoves = flattened.some((value, index) => {
        if (value === 0) return true;

        const row = Math.floor(index / 4);
        const col = index % 4;

        return (
          (col < 3 && flattened[index + 1] === value) ||
          (row < 3 && flattened[index + 4] === value)
        );
      });

      return {
        ...previous,
        board: flattened,
        score: nextScore,
        completed: won || !hasMoves,
        outcome: won ? "win" : !hasMoves ? "lose" : "",
      };
    });
  }, [paused, completed, gameId]);

  // 2048 KEYBOARD + MOBILE SWIPE
  useEffect(() => {
    if (gameId !== "2048") return;

    const handleKey = (event) => {
      const keys = {
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
        ArrowUp: "UP",
        ArrowDown: "DOWN",
      };

      if (keys[event.key]) {
        event.preventDefault();
        move2048(keys[event.key]);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [gameId, move2048]);

  const handleTouchStart = (event) => {
    const touch = event.touches[0];

    touchStart.current = {
      x: touch.clientX,
      y: touch.clientY,
    };
  };

  const handleTouchEnd = (event) => {
    if (!touchStart.current) return;

    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      move2048(dx > 0 ? "RIGHT" : "LEFT");
    } else {
      move2048(dy > 0 ? "DOWN" : "UP");
    }

    touchStart.current = null;
  };

  // MEMORY MATCH
  useEffect(() => {
    if (
      gameId !== "memory" ||
      state.flipped.length !== 2 ||
      completed
    ) return;

    const [first, second] = state.flipped;
    const isMatch =
      state.cards[first]?.emoji === state.cards[second]?.emoji;

    if (isMatch) {
      const matched = [...state.matched, first, second];
      const moves = state.moves + 1;
      const finalScore = Math.max(0, 1000 - moves * 20);
      const isFinished = matched.length === state.cards.length;

      update({
        matched,
        flipped: [],
        moves,
        score: isFinished ? finalScore : score,
        completed: isFinished,
        outcome: isFinished ? "win" : "",
      });
    } else {
      update({ moves: state.moves + 1 });

      const timer = setTimeout(() => {
        setState((previous) => ({
          ...previous,
          flipped: [],
        }));
      }, 850);

      return () => clearTimeout(timer);
    }
  }, [state.flipped]);

  const flipMemoryCard = (index) => {
    if (
      paused ||
      completed ||
      state.flipped.length >= 2 ||
      state.flipped.includes(index) ||
      state.matched.includes(index)
    ) return;

    update({ flipped: [...state.flipped, index] });
  };

  // SNAKE
  useEffect(() => {
    if (gameId !== "snake" || paused || completed) return;

    const timer = setInterval(() => {
      setState((previous) => {
        const head = [...previous.snake[0]];
        const direction = previous.direction;

        if (direction === "UP") head[1]--;
        if (direction === "DOWN") head[1]++;
        if (direction === "LEFT") head[0]--;
        if (direction === "RIGHT") head[0]++;

        const hitWall =
          head[0] < 0 || head[0] >= 15 ||
          head[1] < 0 || head[1] >= 15;

        const eating =
          head[0] === previous.food[0] &&
          head[1] === previous.food[1];

        const body = eating
          ? previous.snake
          : previous.snake.slice(0, -1);

        const hitSelf = body.some(
          (part) => part[0] === head[0] && part[1] === head[1]
        );

        if (hitWall || hitSelf) {
          return {
            ...previous,
            completed: true,
            outcome: "lose",
          };
        }

        const nextSnake = [head, ...previous.snake];

        if (!eating) nextSnake.pop();

        let nextFood = previous.food;
        let nextScore = previous.score;

        if (eating) {
          nextScore += 10;

          const emptyCells = [];

          for (let x = 0; x < 15; x++) {
            for (let y = 0; y < 15; y++) {
              if (!nextSnake.some(
                (part) => part[0] === x && part[1] === y
              )) {
                emptyCells.push([x, y]);
              }
            }
          }

          if (!emptyCells.length) {
            return {
              ...previous,
              snake: nextSnake,
              score: nextScore,
              completed: true,
              outcome: "win",
            };
          }

          nextFood = randomItem(emptyCells);
        }

        return {
          ...previous,
          snake: nextSnake,
          food: nextFood,
          score: nextScore,
        };
      });
    }, 150);

    return () => clearInterval(timer);
  }, [gameId, paused, completed]);

  const changeSnakeDirection = (next) => {
    if (paused || completed) return;

    const opposites = {
      UP: "DOWN",
      DOWN: "UP",
      LEFT: "RIGHT",
      RIGHT: "LEFT",
    };

    if (opposites[state.direction] === next) return;

    update({ direction: next });
  };

  useEffect(() => {
    if (gameId !== "snake") return;

    const handleKey = (event) => {
      const keys = {
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
      };

      if (keys[event.key]) {
        event.preventDefault();
        changeSnakeDirection(keys[event.key]);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [gameId, state.direction, paused, completed]);

  // HANGMAN
  const guessLetter = (letter) => {
    if (paused || completed || state.guesses.includes(letter)) return;

    const guesses = [...state.guesses, letter];
    const won = state.word
      .split("")
      .every((char) => guesses.includes(char));

    const wrong = guesses.filter(
      (item) => !state.word.includes(item)
    ).length;

    const lost = wrong >= 6;

    update({
      guesses,
      score: won ? 100 : score,
      completed: won || lost,
      outcome: won ? "win" : lost ? "lose" : "",
    });
  };

  // WOULD YOU RATHER
  const chooseOption = (option) => {
    if (paused || completed || state.choice) return;

    update({
      choice: option,
      score: score + 10,
    });
  };

  const nextWYRQuestion = () => {
    if (!state.choice) return;

    if (state.questionIndex === wouldYouRatherQuestions.length - 1) {
      finishGame("completed");
      return;
    }

    update({
      questionIndex: state.questionIndex + 1,
      choice: "",
    });
  };

  // EMOJI GUESS
  const submitEmojiAnswer = () => {
    if (paused || completed || state.emojiFeedback) return;

    const correct = emojiQuestions[state.emojiIndex].answer;
    const answer = state.emojiAnswer.trim().toLowerCase();

    if (!answer) return;

    const isCorrect = answer === correct;

    update({
      emojiFeedback: isCorrect
        ? "Correct! 🎉"
        : `Incorrect! Answer: ${correct}`,
      score: isCorrect ? score + 10 : score,
    });
  };

  const nextEmojiQuestion = () => {
    if (state.emojiIndex >= emojiQuestions.length - 1) {
      finishGame("completed");
      return;
    }

    update({
      emojiIndex: state.emojiIndex + 1,
      emojiAnswer: "",
      emojiFeedback: "",
    });
  };

  // RESTART
  const restartGame = () => {
    setPaused(false);
    setState(createInitialState(gameId));
    localStorage.removeItem(`${STORAGE_PREFIX}${gameId}`);
  };

  const exitGame = () => {
    onExit?.();
  };

  const resultTitle = {
    win: "YOU WIN!",
    lose: "YOU LOSE!",
    draw: "IT'S A DRAW!",
    completed: "GAME COMPLETED!",
  }[outcome] || "GAME OVER!";

  const getSummary = () => {
    switch (gameId) {
      case "rps":
        return [
          `Your wins: ${state.playerWins}`,
          `Computer wins: ${state.computerWins}`,
          `Draws: ${state.draws}`,
        ];

      case "2048":
        return [
          `Final score: ${score}`,
          `Highest tile: ${Math.max(...state.board)}`,
        ];

      case "memory":
        return [
          `Total moves: ${state.moves}`,
          `Pairs matched: ${state.matched.length / 2}/8`,
        ];

      case "snake":
        return [`Food collected: ${score / 10}`];

      case "hangman":
        return [`Word: ${state.word}`];

      case "wouldyourather":
        return [
          `Questions answered: ${state.questionIndex + 1}/10`,
        ];

      case "emoji":
        return [
          `Questions completed: ${state.emojiIndex + 1}/10`,
        ];

      default:
        return [];
    }
  };

  const renderGame = () => {
    switch (gameId) {
      case "rps":
        return (
          <div className="gp-rps">
            <h2>Make your move!</h2>

            <div className="gp-rps-options">
              {[
                ["Rock", "✊"],
                ["Paper", "✋"],
                ["Scissors", "✌️"],
              ].map(([name, emoji]) => (
                <button
                  key={name}
                  onClick={() => playRPS(name)}
                  disabled={paused || completed}
                >
                  <span>{emoji}</span>
                  {name}
                </button>
              ))}
            </div>

            {state.rpsChoice && (
              <div className="gp-rps-result">
                <p>You: {state.rpsChoice}</p>
                <p>Computer: {state.computerChoice}</p>
                <h3>{state.rpsResult}</h3>
                <p>
                  You {state.playerWins} - {state.computerWins} Computer
                </p>
              </div>
            )}

            <p>First to 3 wins the match!</p>
          </div>
        );

      case "2048":
        return (
          <div className="gp-2048">
            <div className="gp-score-box">
              <span>Score</span>
              <strong>{score}</strong>
            </div>

            <div
              className="gp-2048-board"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {state.board.map((value, index) => (
                <div
                  key={index}
                  className={`gp-2048-cell tile-${value}`}
                >
                  {value || ""}
                </div>
              ))}
            </div>

            <p className="gp-keyboard-hint">
              Use arrow keys or swipe to move tiles.
            </p>

            <div className="gp-mobile-arrows">
              <button onClick={() => move2048("UP")}>
                <ArrowUp />
              </button>
              <div>
                <button onClick={() => move2048("LEFT")}>
                  <Left />
                </button>
                <button onClick={() => move2048("DOWN")}>
                  <ArrowDown />
                </button>
                <button onClick={() => move2048("RIGHT")}>
                  <ArrowRight />
                </button>
              </div>
            </div>
          </div>
        );

      case "memory":
        return (
          <div className="gp-memory">
            <div className="gp-memory-stats">
              <span>Moves: {state.moves}</span>
              <span>Pairs: {state.matched.length / 2}/8</span>
            </div>

            <div className="gp-memory-grid">
              {state.cards.map((card, index) => {
                const visible =
                  state.flipped.includes(index) ||
                  state.matched.includes(index);

                return (
                  <button
                    key={card.id}
                    className={`gp-memory-card ${
                      visible ? "revealed" : ""
                    }`}
                    onClick={() => flipMemoryCard(index)}
                    disabled={
                      visible ||
                      paused ||
                      completed ||
                      state.flipped.length === 2
                    }
                  >
                    {visible ? card.emoji : "?"}
                  </button>
                );
              })}
            </div>
          </div>
        );

      case "snake":
        return (
          <div className="gp-snake">
            <div className="gp-score-box">
              <span>Score</span>
              <strong>{score}</strong>
            </div>

            <div className="gp-snake-board">
              {Array.from({ length: 225 }, (_, index) => {
                const x = index % 15;
                const y = Math.floor(index / 15);

                const isSnake = state.snake.some(
                  (part) => part[0] === x && part[1] === y
                );

                const isHead =
                  state.snake[0][0] === x &&
                  state.snake[0][1] === y;

                const isFood =
                  state.food[0] === x &&
                  state.food[1] === y;

                return (
                  <div
                    key={index}
                    className={[
                      "gp-snake-cell",
                      isSnake ? "snake-part" : "",
                      isHead ? "snake-head" : "",
                      isFood ? "snake-food" : "",
                    ].join(" ")}
                  />
                );
              })}
            </div>

            <p className="gp-keyboard-hint">
              Use arrow keys or the controls below.
            </p>

            <div className="gp-snake-controls">
              <button onClick={() => changeSnakeDirection("UP")}>
                <ArrowUp />
              </button>
              <div>
                <button onClick={() => changeSnakeDirection("LEFT")}>
                  <Left />
                </button>
                <button onClick={() => changeSnakeDirection("DOWN")}>
                  <ArrowDown />
                </button>
                <button onClick={() => changeSnakeDirection("RIGHT")}>
                  <ArrowRight />
                </button>
              </div>
            </div>
          </div>
        );

      case "hangman": {
        const wrong = state.guesses.filter(
          (letter) => !state.word.includes(letter)
        );

        return (
          <div className="gp-hangman">
            <div className="gp-hangman-word">
              {state.word.split("").map((letter, index) => (
                <span key={index}>
                  {state.guesses.includes(letter) || completed
                    ? letter
                    : "_"}
                </span>
              ))}
            </div>

            <p>
              Remaining attempts: {Math.max(0, 6 - wrong.length)}
            </p>

            <div className="gp-alphabet">
              {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => (
                <button
                  key={letter}
                  disabled={
                    state.guesses.includes(letter) ||
                    paused ||
                    completed
                  }
                  onClick={() => guessLetter(letter)}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        );
      }

      case "wouldyourather":
        return (
          <div className="gp-wyr">
            <span>QUESTION {state.questionIndex + 1} OF 10</span>
            <h2>Would you rather...</h2>

            {wouldYouRatherQuestions[state.questionIndex].map(
              (option, index) => (
                <button
                  key={option}
                  className={state.choice === option ? "selected" : ""}
                  disabled={Boolean(state.choice) || paused}
                  onClick={() => chooseOption(option)}
                >
                  <span>{index === 0 ? "A" : "B"}</span>
                  {option}
                </button>
              )
            )}

            {state.choice && (
              <button
                className="gp-next-question"
                onClick={nextWYRQuestion}
              >
                {state.questionIndex === 9
                  ? "Finish Game"
                  : "Next Question →"}
              </button>
            )}
          </div>
        );

      case "emoji":
        return (
          <div className="gp-emoji">
            <span>GUESS THE PHRASE</span>

            <div className="gp-emoji-clue">
              {emojiQuestions[state.emojiIndex].emojis}
            </div>

            <p>Question {state.emojiIndex + 1} of 10</p>

            <input
              value={state.emojiAnswer}
              onChange={(event) =>
                update({ emojiAnswer: event.target.value })
              }
              placeholder="Type your answer..."
              disabled={paused || completed || Boolean(state.emojiFeedback)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submitEmojiAnswer();
              }}
            />

            {!state.emojiFeedback ? (
              <button
                onClick={submitEmojiAnswer}
                disabled={!state.emojiAnswer.trim() || paused}
              >
                Check Answer
              </button>
            ) : (
              <>
                <h3>{state.emojiFeedback}</h3>
                <button onClick={nextEmojiQuestion}>
                  {state.emojiIndex === 9
                    ? "Finish Game"
                    : "Next Question →"}
                </button>
              </>
            )}
          </div>
        );

      default:
        return <p>This game is not available.</p>;
    }
  };

  return (
    <div className="gp-overlay">
      <div className="gp-container">
        <header className="gp-header">
          <button onClick={exitGame} className="gp-back">
            <ArrowLeft size={20} />
          </button>

          <div>
            <span>HEYCHAM GAMES</span>
            <h1>{game?.name}</h1>
          </div>

          <button
            className="gp-control"
            onClick={() => setPaused((previous) => !previous)}
            disabled={completed}
          >
            {paused ? <Play size={19} /> : <Pause size={19} />}
          </button>
        </header>

        <div className="gp-stats">
          <div>
            <Trophy size={17} />
            <span>Score: {score}</span>
          </div>

          <div>
            <Heart size={17} />
            <span>Best: {bestScore}</span>
          </div>
        </div>

        <main className="gp-game-area">
          {paused ? (
            <div className="gp-pause-screen">
              <Pause size={42} />
              <h2>Game Paused</h2>
              <p>Your progress is saved.</p>

              <button onClick={() => setPaused(false)}>
                <Play size={17} /> Resume Game
              </button>

              <button onClick={restartGame}>
                <RotateCcw size={17} /> Restart Game
              </button>

              <button onClick={exitGame}>
                <Home size={17} /> Back to Games
              </button>
            </div>
          ) : completed ? (
            <div className="gp-result-screen">
              <Trophy size={48} />

              <h2>{resultTitle}</h2>

              <p>Your final score: {score}</p>
              <p>Best score: {Math.max(bestScore, score)}</p>

              <div className="gp-result-summary">
                {getSummary().map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>

              <button onClick={restartGame}>
                <RotateCcw size={17} /> Play Again
              </button>

              <button onClick={exitGame}>
                <Home size={17} /> Back to Games
              </button>
            </div>
          ) : (
            renderGame()
          )}
        </main>

        <footer className="gp-footer">
          <Sparkles size={15} />
          <span>Have fun. Play your way.</span>
        </footer>

        {!completed && !paused && (
          <button className="gp-exit-btn" onClick={exitGame}>
            Exit Game
          </button>
        )}
      </div>
    </div>
  );
}

export default GamePlay;
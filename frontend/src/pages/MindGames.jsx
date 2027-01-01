import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Film,
  Gamepad2,
  Globe,
  History,
  Lightbulb,
  Loader2,
  Music2,
  Puzzle,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";

import api from "../services/api";
import "./MindGames.css";

const modules = [
  {
    id: "movie",
    title: "Guess the Movie",
    description: "Decode clues and guess the movie.",
    icon: Film,
    color: "coral",
    label: "MOVIES",
  },
  {
    id: "song",
    title: "Guess the Song",
    description: "Recognise Bollywood and international songs.",
    icon: Music2,
    color: "rose",
    label: "MUSIC",
  },
  {
    id: "emoji",
    title: "Emoji Puzzles",
    description: "Decode the meaning behind emojis.",
    icon: Puzzle,
    color: "coral",
    label: "PUZZLES",
  },
  {
    id: "personality",
    title: "Personality Quiz",
    description: "Discover your personality type.",
    icon: Brain,
    color: "gold",
    label: "PERSONALITY",
  },
  {
    id: "quick",
    title: "Quick Quiz",
    description: "Fast questions. Faster answers.",
    icon: Zap,
    color: "rose",
    label: "QUICK PLAY",
  },
];

const categories = [
  { name: "Science", icon: "🔬" },
  { name: "Technology", icon: "💻" },
  { name: "History", icon: "🏛️" },
  { name: "Geography", icon: "🌍" },
  { name: "Nature", icon: "🌿" },
  { name: "Space", icon: "🚀" },
  { name: "General Knowledge", icon: "🧠" },
];

const difficulties = ["Easy", "Medium", "Hard"];

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

export default function MindGames() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("discover");
  const [activeModule, setActiveModule] = useState(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const [overview, setOverview] = useState(null);
  const [history, setHistory] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedDifficulty, setSelectedDifficulty] = useState("Easy");
  const [selectedMode, setSelectedMode] = useState("standard");

  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [quizResult, setQuizResult] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [quizStartedAt, setQuizStartedAt] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
const [mindAttemptId, setMindAttemptId] = useState(null);
const [mindRounds, setMindRounds] = useState([]);
const [mindAnswers, setMindAnswers] = useState({});
const [mindCurrentRound, setMindCurrentRound] = useState(0);
const [mindResult, setMindResult] = useState(null);
const [mindShowResult, setMindShowResult] = useState(false);
const [mindGameHistory, setMindGameHistory] = useState([]);

  const loadOverview = useCallback(async () => {
    try {
      const response = await api.get("/knowspace/overview");
      setOverview(response.data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

 const loadHistory = async () => {
  try {
    const [quizResponse, gameResponse] = await Promise.all([
      api.get("/knowspace/history"),
      api.get("/mind-games/history"),
    ]);

    setHistory(quizResponse.data?.attempts || []);
    setMindGameHistory(gameResponse.data?.attempts || []);
  } catch (err) {
    setError(getErrorMessage(err));
  }
};

  const loadLeaderboard = async () => {
    try {
      const response = await api.get("/knowspace/leaderboard");
      setLeaderboard(response.data?.leaderboard || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "history") loadHistory();
    if (activeTab === "leaderboard") loadLeaderboard();
  }, [activeTab]);

  useEffect(() => {
    if (!quizStartedAt || showResults) return;

    const timer = setInterval(() => {
      setElapsedSeconds(
        Math.floor((Date.now() - quizStartedAt) / 1000)
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [quizStartedAt, showResults]);

  const startQuiz = async (categoryOverride) => {
    const category = categoryOverride || selectedCategory;

    if (!category) {
      setError("Please select a category first.");
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      const response = await api.get("/knowspace/questions", {
        params: {
          category,
          difficulty: selectedDifficulty,
          mode: selectedMode,
        },
      });

      const data = response.data;

      if (!data?.questions?.length || !data?.attemptId) {
        throw new Error("No published questions are available right now.");
      }

      setSelectedCategory(category);
      setAttemptId(data.attemptId);
      setQuestions(data.questions);
      setAnswers({});
      setCurrentQuestion(0);
      setQuizResult(null);
      setShowResults(false);
      setElapsedSeconds(0);
      setQuizStartedAt(Date.now());
      setActiveTab("quiz");
      setActiveModule(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const selectAnswer = (optionIndex) => {
    if (showResults || !questions[currentQuestion]) return;

    const questionId = questions[currentQuestion]._id;

    setAnswers((previous) => ({
      ...previous,
      [questionId]: optionIndex,
    }));
  };

  const submitQuiz = async () => {
    if (!attemptId || actionLoading) return;

    setActionLoading(true);
    setError("");

    try {
      const submittedAnswers = questions.map((question) => ({
        questionId: question._id,
        selectedOption: answers[question._id] ?? -1,
      }));

      const response = await api.post("/knowspace/submit", {
        attemptId,
        answers: submittedAnswers,
      });

      setQuizResult(response.data.result);
      setShowResults(true);
      await loadOverview();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const resetQuiz = () => {
    setAttemptId(null);
    setQuestions([]);
    setAnswers({});
    setCurrentQuestion(0);
    setQuizResult(null);
    setShowResults(false);
    setQuizStartedAt(null);
    setElapsedSeconds(0);
    setActiveTab("discover");
  };

  const openModule = (module) => {
  setError("");

  if (module.id === "quick") {
    setActiveModule(null);
    setActiveTab("discover");

    setTimeout(() => {
      document
        .getElementById("mg-quick-quiz")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

    return;
  }

  setActiveModule(module);
  setMindAttemptId(null);
  setMindRounds([]);
  setMindAnswers({});
  setMindCurrentRound(0);
  setMindResult(null);
  setMindShowResult(false);
  setActiveTab("module");
};

const startMindGame = async () => {
  if (!activeModule || actionLoading) return;

  setActionLoading(true);
  setError("");

  try {
    const response = await api.get(
      `/mind-games/${activeModule.id}/start`
    );

    const data = response.data;

    if (!data?.attemptId || !data?.game?.content?.rounds?.length) {
      throw new Error("No playable challenges are available right now.");
    }

    setMindAttemptId(data.attemptId);
    setMindRounds(data.game.content.rounds);
    setMindAnswers({});
    setMindCurrentRound(0);
    setMindResult(null);
    setMindShowResult(false);
  } catch (err) {
    setError(getErrorMessage(err));
  } finally {
    setActionLoading(false);
  }
};

const selectMindAnswer = (questionId, answer) => {
  if (mindShowResult) return;

  setMindAnswers((previous) => ({
    ...previous,
    [questionId]: answer,
  }));
};

const submitMindGame = async () => {
  if (!mindAttemptId || actionLoading) return;

  const unanswered = mindRounds.some(
    (round) => !mindAnswers[round.questionId]
  );

  if (unanswered) {
    setError("Please answer every question before submitting.");
    return;
  }

  setActionLoading(true);
  setError("");

  try {
    const submittedAnswers = mindRounds.map((round) => ({
      questionId: round.questionId,
      answer: mindAnswers[round.questionId],
    }));

    const response = await api.post(
      `/mind-games/attempts/${mindAttemptId}/submit`,
      { answers: submittedAnswers }
    );

    setMindResult(response.data.result);
    setMindShowResult(true);

    await loadOverview();
  } catch (err) {
    setError(getErrorMessage(err));
  } finally {
    setActionLoading(false);
  }
};

const resetMindGame = () => {
  setMindAttemptId(null);
  setMindRounds([]);
  setMindAnswers({});
  setMindCurrentRound(0);
  setMindResult(null);
  setMindShowResult(false);
};

  const progress = overview?.progress || {};
  const question = questions[currentQuestion];

  const answeredCount = questions.filter(
    (item) => answers[item._id] !== undefined
  ).length;

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");

    const remaining = (seconds % 60)
      .toString()
      .padStart(2, "0");

    return `${minutes}:${remaining}`;
  };

  if (loading) {
    return (
      <div className="mg-loading">
        <Loader2 className="mg-spin" size={35} />
        <p>Entering Mind Games...</p>
      </div>
    );
  }

  return (
    <div className="mg-page">
      <header className="mg-topbar">
        <button
          className="mg-back"
          onClick={() => navigate("/games")}
        >
          <ArrowLeft size={18} />
          <span>Play Zone</span>
        </button>

        <div className="mg-brand">
          <div className="mg-brand-icon">
            <Brain size={23} />
          </div>
          <div>
            <h1>MIND GAMES</h1>
            <span>Think • Guess • Play</span>
          </div>
        </div>

        <div className="mg-xp">
          <Zap size={16} />
          {progress.totalXP || 0} XP
        </div>
      </header>

      <div className="mg-layout">
        <aside className="mg-sidebar">
          <span className="mg-sidebar-title">YOUR SPACE</span>

          <button
            className={activeTab === "discover" ? "active" : ""}
            onClick={() => {
              setActiveTab("discover");
              setActiveModule(null);
            }}
          >
            <Globe size={18} /> Discover
          </button>

          <button
            className={activeTab === "history" ? "active" : ""}
            onClick={() => setActiveTab("history")}
          >
            <History size={18} /> My History
          </button>

          <button
            className={activeTab === "leaderboard" ? "active" : ""}
            onClick={() => setActiveTab("leaderboard")}
          >
            <Trophy size={18} /> Leaderboard
          </button>

          <div className="mg-sidebar-duel">
            <div className="mg-duel-icon">
              <Users size={22} />
            </div>
            <strong>DUEL ZONE</strong>
            <span>Think Fast. Challenge Friends.</span>
            <p>
              Challenge friends and compare your scores in real-time.
            </p>
            <button
              onClick={() =>
                setError(
                  "Duel Zone needs its dedicated challenge-session backend before invitations can be sent."
                )
              }
            >
              Explore Duel Zone <ArrowRight size={15} />
            </button>
          </div>

          <div className="mg-sidebar-bottom">
            <Sparkles size={18} />
            <div>
              <strong>Stay curious!</strong>
              <span>Every challenge starts with curiosity.</span>
            </div>
          </div>
        </aside>

        <main className="mg-main">
          {error && (
            <div className="mg-error">
              <span>{error}</span>
              <button onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}

          {activeTab === "discover" && (
            <>
              <section className="mg-hero">
                <div className="mg-hero-content">
                  <span className="mg-eyebrow">
                    <Sparkles size={14} /> YOUR ENTERTAINMENT UNIVERSE
                  </span>

                  <h2>
                    A little curiosity.
                    <br />
                    <span>A lot of fun.</span>
                  </h2>

                  <p>
                    Guess, discover, solve and challenge yourself.
                    Your next favourite game is waiting.
                  </p>

                  <button
                    onClick={() =>
                      document
                        .getElementById("mg-explore")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Explore Games <ArrowRight size={17} />
                  </button>
                </div>

                <div className="mg-hero-art">
                  <div className="mg-orbit mg-orbit-one" />
                  <div className="mg-orbit mg-orbit-two" />
                  <div className="mg-hero-center">
                    <Brain size={70} />
                  </div>
                  <span className="mg-floating mg-float-one">✦</span>
                  <span className="mg-floating mg-float-two">★</span>
                  <span className="mg-floating mg-float-three">?</span>
                </div>
              </section>

              <section className="mg-stats">
                <div className="mg-stat">
                  <span className="mg-stat-icon gold">
                    <Zap size={20} />
                  </span>
                  <div>
                    <small>Total XP</small>
                    <strong>{progress.totalXP || 0}</strong>
                  </div>
                </div>

                <div className="mg-stat">
                  <span className="mg-stat-icon coral">
                    <BookOpen size={20} />
                  </span>
                  <div>
                    <small>Quizzes Completed</small>
                    <strong>{progress.totalAttempts || 0}</strong>
                  </div>
                </div>

                <div className="mg-stat">
                  <span className="mg-stat-icon rose">
                    <Target size={20} />
                  </span>
                  <div>
                    <small>Accuracy</small>
                    <strong>{progress.accuracy || 0}%</strong>
                  </div>
                </div>

                <div className="mg-stat">
                  <span className="mg-stat-icon purple">
                    <Award size={20} />
                  </span>
                  <div>
                    <small>Level</small>
                    <strong>{progress.level || 1}</strong>
                  </div>
                </div>
              </section>

              <section className="mg-section">
                <div className="mg-section-heading">
                  <div>
                    <span className="mg-eyebrow">EXPLORE SOMETHING NEW</span>
                    <h3>Pick Your Experience</h3>
                    <p>Choose what you feel like playing today.</p>
                  </div>
                  <Sparkles size={25} />
                </div>

                <div id="mg-explore" className="mg-module-grid">
                  {modules.map((module, index) => {
                    const Icon = module.icon;

                    return (
                      <button
                        className={`mg-module-card ${module.color}`}
                        key={module.id}
                        onClick={() => openModule(module)}
                      >
                        <div className="mg-module-top">
                          <span className="mg-module-icon">
                            <Icon size={23} />
                          </span>
                          <span className="mg-module-number">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                        </div>

                        <span className="mg-module-label">
                          {module.label}
                        </span>

                        <strong>{module.title}</strong>
                        <p>{module.description}</p>

                        <span className="mg-module-arrow">
                          Explore <ChevronRight size={17} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="mg-quiz-section" id="mg-quick-quiz">
                <div className="mg-section-heading">
                  <div>
                    <span className="mg-eyebrow">READY FOR A CHALLENGE?</span>
                    <h3>Quick Quiz Arena</h3>
                    <p>Choose a topic and test your knowledge.</p>
                  </div>
                  <Brain size={27} />
                </div>

                <div className="mg-category-grid">
                  {categories.map((category) => (
                    <button
                      key={category.name}
                      className={
                        selectedCategory === category.name
                          ? "selected"
                          : ""
                      }
                      onClick={() => {
                        setSelectedCategory(category.name);
                        setError("");
                      }}
                    >
                      <span>{category.icon}</span>
                      <strong>{category.name}</strong>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>

                <div className="mg-quiz-controls">
                  <div className="mg-control-heading">
                    <div>
                      <span className="mg-eyebrow">SET YOUR LEVEL</span>
                      <h4>Choose Difficulty</h4>
                    </div>
                  </div>

                  <div className="mg-difficulty">
                    {difficulties.map((difficulty) => (
                      <button
                        key={difficulty}
                        className={
                          selectedDifficulty === difficulty
                            ? "selected"
                            : ""
                        }
                        onClick={() => setSelectedDifficulty(difficulty)}
                      >
                        {difficulty}
                      </button>
                    ))}
                  </div>

                  <div className="mg-mode">
                    <button
                      className={
                        selectedMode === "standard" ? "selected" : ""
                      }
                      onClick={() => setSelectedMode("standard")}
                    >
                      <BookOpen size={19} />
                      <span>
                        <strong>Standard Quiz</strong>
                        <small>10 Questions</small>
                      </span>
                    </button>

                    <button
                      className={
                        selectedMode === "quick" ? "selected" : ""
                      }
                      onClick={() => setSelectedMode("quick")}
                    >
                      <Zap size={19} />
                      <span>
                        <strong>Quick Challenge</strong>
                        <small>5 Questions</small>
                      </span>
                    </button>
                  </div>

                  <button
                    className="mg-primary-button"
                    disabled={!selectedCategory || actionLoading}
                    onClick={() => startQuiz()}
                  >
                    {actionLoading ? (
                      <Loader2 className="mg-spin" size={18} />
                    ) : (
                      <>
                        Start Quiz <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>
              </section>

             
            </>
          )}

          {activeTab === "module" && activeModule && (
  <section className="mg-module-detail">
    <button
      className="mg-text-back"
      onClick={() => {
        resetMindGame();
        setActiveTab("discover");
      }}
    >
      <ArrowLeft size={17} /> Back to Discover
    </button>

    <div className={`mg-detail-icon ${activeModule.color}`}>
      {(() => {
        const Icon = activeModule.icon;
        return <Icon size={34} />;
      })()}
    </div>

    <span className="mg-eyebrow">{activeModule.label}</span>
    <h2>{activeModule.title}</h2>
    <p>{activeModule.description}</p>

    {/* QUICK QUIZ — existing implementation */}
    {activeModule.id === "quick" && (
      <div className="mg-empty mg-module-empty">
        <Zap size={32} />
        <div>
          <strong>Quick Quiz Arena</strong>
          <p>
            Select a category below to start your Quick Quiz.
          </p>
        </div>
      </div>
    )}

    {/* GAME INTRO */}
    {activeModule.id !== "quick" &&
      !mindAttemptId &&
      !mindShowResult && (
        <div className="mg-empty mg-module-empty">
          <Gamepad2 size={32} />
          <div>
            <strong>Ready to play?</strong>
            <p>
              Your challenge will be loaded from the published
              game content.
            </p>
          </div>

          <button
            className="mg-primary-button"
            disabled={actionLoading}
            onClick={startMindGame}
          >
            {actionLoading ? (
              <Loader2 className="mg-spin" size={18} />
            ) : (
              <>
                Start Game <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      )}

    {/* PLAY GAME */}
    {mindAttemptId && !mindShowResult && (
      <div className="mg-question-card">
        <div className="mg-question-progress">
          <div>
            <span>QUESTION {mindCurrentRound + 1}</span>
            <strong>
              {mindCurrentRound + 1} / {mindRounds.length}
            </strong>
          </div>

          <div className="mg-progress-track">
            <span
              style={{
                width: `${
                  ((mindCurrentRound + 1) / mindRounds.length) * 100
                }%`,
              }}
            />
          </div>
        </div>

        <span className="mg-eyebrow">
          {activeModule.label}
        </span>

        <h2>
          {mindRounds[mindCurrentRound]?.prompt}
        </h2>

        {mindRounds[mindCurrentRound]?.mediaUrl && (
          <div className="mg-game-media">
            {mindRounds[mindCurrentRound].mediaType === "audio" ? (
              <audio
                controls
                src={mindRounds[mindCurrentRound].mediaUrl}
              />
            ) : (
              <img
                src={mindRounds[mindCurrentRound].mediaUrl}
                alt="Game clue"
              />
            )}
          </div>
        )}

        <div className="mg-options">
          {mindRounds[mindCurrentRound]?.options?.map(
            (option, index) => {
              const value =
                typeof option === "object"
                  ? option.label ?? option.value
                  : option;

              return (
                <button
                  key={index}
                  className={
                    mindAnswers[
                      mindRounds[mindCurrentRound].questionId
                    ] === value
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    selectMindAnswer(
                      mindRounds[mindCurrentRound].questionId,
                      value
                    )
                  }
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  {value}
                  {mindAnswers[
                    mindRounds[mindCurrentRound].questionId
                  ] === value && <Check size={18} />}
                </button>
              );
            }
          )}
        </div>

        <div className="mg-quiz-navigation">
          <button
            disabled={mindCurrentRound === 0}
            onClick={() =>
              setMindCurrentRound((value) => value - 1)
            }
          >
            <ArrowLeft size={17} /> Previous
          </button>

          {mindCurrentRound < mindRounds.length - 1 ? (
            <button
              className="next"
              onClick={() =>
                setMindCurrentRound((value) => value + 1)
              }
            >
              Next <ArrowRight size={17} />
            </button>
          ) : (
            <button
              className="next"
              disabled={actionLoading}
              onClick={submitMindGame}
            >
              {actionLoading ? (
                <Loader2 className="mg-spin" size={18} />
              ) : (
                <>
                  Submit <Check size={18} />
                </>
              )}
            </button>
          )}
        </div>

        <p className="mg-answered">
          {Object.keys(mindAnswers).length} of {mindRounds.length} answered
        </p>
      </div>
    )}

    {/* GAME RESULT */}
    {mindShowResult && mindResult && (
      <div className="mg-result">
        <div className="mg-result-icon">
          <Trophy size={42} />
        </div>

        <span className="mg-eyebrow">CHALLENGE COMPLETED</span>
        <h2>Well Played!</h2>

        <div className="mg-result-score">
          <strong>{mindResult.score ?? 0}</strong>
          <span>Score</span>
        </div>

        <div className="mg-result-stats">
          <div>
            <Check size={20} />
            <strong>{mindResult.correctAnswers ?? 0}</strong>
            <span>Correct</span>
          </div>

          <div>
            <BookOpen size={20} />
            <strong>{mindResult.totalQuestions ?? mindRounds.length}</strong>
            <span>Questions</span>
          </div>

          <div>
            <Zap size={20} />
            <strong>+{mindResult.xpEarned ?? 0}</strong>
            <span>XP Earned</span>
          </div>
        </div>

        {mindResult.personalityResult && (
  <div className="mg-fact-card">
    <span>YOUR PERSONALITY TYPE</span>

    <h3>
      {mindResult.personalityResult.profileKey
        ?.charAt(0)
        .toUpperCase() +
        mindResult.personalityResult.profileKey?.slice(1)}
    </h3>

    <p>
      You discovered your personality through your choices.
    </p>
  </div>
)}

        <button
          className="mg-primary-button"
          onClick={() => {
            resetMindGame();
            setActiveTab("discover");
          }}
        >
          Back to Games <ArrowRight size={18} />
        </button>
      </div>
    )}
  </section>
)}

          {activeTab === "quiz" && question && !showResults && (
            <section className="mg-quiz-screen">
              <div className="mg-quiz-header">
                <button onClick={resetQuiz}>
                  <ArrowLeft size={17} /> Exit Quiz
                </button>

                <span>{selectedCategory} · {selectedDifficulty}</span>

                <div>
                  <Clock size={16} />
                  {formatTime(elapsedSeconds)}
                </div>
              </div>

              <div className="mg-question-progress">
                <div>
                  <span>QUESTION {currentQuestion + 1}</span>
                  <strong>
                    {currentQuestion + 1} / {questions.length}
                  </strong>
                </div>

                <div className="mg-progress-track">
                  <span
                    style={{
                      width: `${
                        ((currentQuestion + 1) / questions.length) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="mg-question-card">
                <span className="mg-eyebrow">
                  QUESTION {String(currentQuestion + 1).padStart(2, "0")}
                </span>

                <h2>{question.question}</h2>

                <div className="mg-options">
                  {question.options.map((option, index) => (
                    <button
                      key={index}
                      className={
                        answers[question._id] === index ? "selected" : ""
                      }
                      onClick={() => selectAnswer(index)}
                    >
                      <span>
                        {String.fromCharCode(65 + index)}
                      </span>
                      {option}
                      {answers[question._id] === index && (
                        <Check size={18} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mg-quiz-navigation">
                <button
                  disabled={currentQuestion === 0}
                  onClick={() =>
                    setCurrentQuestion((value) => value - 1)
                  }
                >
                  <ArrowLeft size={17} /> Previous
                </button>

                {currentQuestion < questions.length - 1 ? (
                  <button
                    className="next"
                    onClick={() =>
                      setCurrentQuestion((value) => value + 1)
                    }
                  >
                    Next Question <ArrowRight size={17} />
                  </button>
                ) : (
                  <button
                    className="next"
                    disabled={actionLoading}
                    onClick={submitQuiz}
                  >
                    {actionLoading ? (
                      <Loader2 className="mg-spin" size={18} />
                    ) : (
                      <>
                        Submit Quiz <Check size={18} />
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="mg-answered">
                {answeredCount} of {questions.length} answered
              </p>
            </section>
          )}

          {activeTab === "quiz" && showResults && quizResult && (
            <section className="mg-result">
              <div className="mg-result-icon">
                <Trophy size={42} />
              </div>

              <span className="mg-eyebrow">CHALLENGE COMPLETED</span>
              <h2>Well Played!</h2>
              <p>Your quiz results are ready.</p>

              <div className="mg-result-score">
                <strong>{quizResult.percentage}%</strong>
                <span>Accuracy</span>
              </div>

              <div className="mg-result-stats">
                <div>
                  <Check size={20} />
                  <strong>{quizResult.correctAnswers}</strong>
                  <span>Correct</span>
                </div>
                <div>
                  <BookOpen size={20} />
                  <strong>{quizResult.totalQuestions}</strong>
                  <span>Questions</span>
                </div>
                <div>
                  <Zap size={20} />
                  <strong>+{quizResult.xpEarned}</strong>
                  <span>XP Earned</span>
                </div>
              </div>

              <div className="mg-review">
                <h3>Answer Review</h3>

                {quizResult.answers?.map((item, index) => (
                  <div
                    className={`mg-review-item ${
                      item.isCorrect ? "correct" : "incorrect"
                    }`}
                    key={item.questionId}
                  >
                    <strong>
                      {index + 1}. {item.question}
                    </strong>

                    <p>
                      Your answer:{" "}
                      {item.selectedOption >= 0
                        ? item.options[item.selectedOption]
                        : "Not answered"}
                    </p>

                    <p>
                      Correct answer:{" "}
                      <b>{item.options[item.correctOption]}</b>
                    </p>

                    {item.explanation && <small>{item.explanation}</small>}
                  </div>
                ))}
              </div>

              <button className="mg-primary-button" onClick={resetQuiz}>
                <RotateCcw size={18} /> Explore More
              </button>
            </section>
          )}

          {activeTab === "history" && (
            <section className="mg-list-page">
              <span className="mg-eyebrow">YOUR PROGRESS</span>
              <h2>My History</h2>
              <p>Your completed quizzes and achievements.</p>

              {history.length > 0 || mindGameHistory.length > 0 ? (
                <div className="mg-history-list">
                  {history.map((item) => (
                    <div className="mg-history-card" key={item._id}>
                      <span className="mg-history-icon">
                        <BookOpen size={22} />
                      </span>

                      <div>
                        <strong>{item.category}</strong>
                        <small>
                          {item.difficulty} ·{" "}
                          {item.mode === "quick"
                            ? "Quick Challenge"
                            : "Standard Quiz"}
                        </small>
                        <small>
                          {item.completedAt
                            ? new Date(item.completedAt).toLocaleDateString()
                            : ""}
                        </small>
                      </div>

                      <div className="mg-history-score">
                        <strong>{item.percentage}%</strong>
                        <small>+{item.xpEarned} XP</small>
                      </div>
                    </div>
                                    ))}

                  {mindGameHistory.map((item) => (
                    <div className="mg-history-card" key={item._id}>
                      <span className="mg-history-icon">
                        <Brain size={22} />
                      </span>

                      <div>
                        <strong>
                          {modules.find(
                            (module) => module.id === item.gameId
                          )?.title || item.gameId}
                        </strong>

                        <small>
                          {item.totalQuestions} questions
                        </small>

                        <small>
                          {item.completedAt
                            ? new Date(item.completedAt).toLocaleDateString()
                            : ""}
                        </small>
                      </div>

                      <div className="mg-history-score">
                        <strong>{item.score} pts</strong>
                        <small>+{item.xpEarned} XP</small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mg-empty mg-large-empty">
                  <History size={40} />
                  <strong>No quiz history yet</strong>
                  <p>Complete your first quiz to see your progress here.</p>
                  <button onClick={() => setActiveTab("discover")}>
                    Explore Quizzes <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </section>
          )}

          {activeTab === "leaderboard" && (
            <section className="mg-list-page">
              <span className="mg-eyebrow">FRIENDLY COMPETITION</span>
              <h2>Leaderboard</h2>
              <p>See how you rank among your mutual friends.</p>

              {leaderboard.length ? (
                <div className="mg-leaderboard">
                  {leaderboard.map((item) => (
                    <div
                      className="mg-leader-row"
                      key={item.user?._id}
                    >
                      <span className="mg-rank">
                        {item.rank === 1 ? (
                          <Crown size={21} />
                        ) : (
                          `#${item.rank}`
                        )}
                      </span>

                      <span className="mg-avatar">
                        {item.user?.avatar ? (
                          <img src={item.user.avatar} alt="" />
                        ) : (
                          item.user?.name?.charAt(0)?.toUpperCase() || "?"
                        )}
                      </span>

                      <div className="mg-leader-info">
                        <strong>
                          {item.user?.name || item.user?.username}
                        </strong>
                        <small>
                          {item.quizzesCompleted} quizzes · {item.accuracy}%
                          accuracy
                        </small>
                      </div>

                      <span className="mg-leader-xp">
                        <Zap size={15} /> {item.totalXP} XP
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mg-empty mg-large-empty">
                  <Trophy size={40} />
                  <strong>No leaderboard entries yet</strong>
                  <p>Complete quizzes to build your ranking.</p>
                </div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
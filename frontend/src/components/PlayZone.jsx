import { useEffect, useRef, useState } from "react";
import {
  Brain,
  Lightbulb,
  Trophy,
  Clock3,
  Sparkles,
  Loader2,
  Lock,
  CheckCircle2,
  RefreshCw,
  Star,
} from "lucide-react";
<div className="pz-card pz-daily-mystery-card"></div>
import api from "../services/api";
import "./PlayZone.css";

export default function PlayZone() {
  const [overview, setOverview] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [period, setPeriod] = useState("daily");
const [showScoreboard, setShowScoreboard] = useState(false);
const [dailyMysteryOpen, setDailyMysteryOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

 const [selectedAnswers, setSelectedAnswers] = useState({});
const [quizStartedAt, setQuizStartedAt] = useState(null);
const [quizResult, setQuizResult] = useState(null);
const [timeLeft, setTimeLeft] = useState(0);

const [quizStarted, setQuizStarted] = useState(false);
const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

const autoSubmitRef = useRef(false);
const quizSubmittedRef = useRef(false);

  const [riddleAnswer, setRiddleAnswer] = useState("");
  const [riddleResult, setRiddleResult] = useState(null);
  const [visibleHints, setVisibleHints] = useState(0);
const [isRiddleOpen, setIsRiddleOpen] = useState(false);

const [mysteryAnswer, setMysteryAnswer] = useState("");
const [mysteryResult, setMysteryResult] = useState(null);
const [visibleMysteryHints, setVisibleMysteryHints] = useState(0);

const loadOverview = async () => {
  try {
    setLoading(true);
    setError("");

    const { data } = await api.get("/playzone/overview");

    setOverview(data.data || null);
  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Unable to load Play Zone."
    );
  } finally {
    setLoading(false);
  }
};



const startQuiz = () => {
  if (!overview?.quiz || overview.quiz.alreadyAttempted) return;

  setQuizStarted(true);
  setQuizStartedAt(Date.now());
  setTimeLeft(overview.quiz.durationSeconds);

  setCurrentQuestionIndex(0);
  setSelectedAnswers({});
  setQuizResult(null);

  setNotice("");
  setError("");

  autoSubmitRef.current = false;
  quizSubmittedRef.current = false;
};

const submitCurrentAnswer = () => {
  const questions = overview?.quiz?.questions || [];
  const currentQuestion = questions[currentQuestionIndex];

  if (!currentQuestion) return;

  if (selectedAnswers[currentQuestion._id] === undefined) {
    setNotice("Please select an answer first.");
    return;
  }

  setNotice("");

  if (currentQuestionIndex === questions.length - 1) {
    submitQuiz();
  } else {
    setCurrentQuestionIndex((previous) => previous + 1);
  }
};

  const loadLeaderboard = async (selectedPeriod = period) => {
    try {
      const { data } = await api.get(
        `/playzone/leaderboard?period=${selectedPeriod}`
      );

      setLeaderboard(data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load leaderboard."
      );
    }
  };

  useEffect(() => {
    loadOverview();
    loadLeaderboard("daily");
  }, []);

  // BRAIN ARENA COUNTDOWN TIMER
useEffect(() => {
  if (
    !quizStarted ||
    !quizStartedAt ||
    !overview?.quiz ||
    quizResult
  ) {
    return;
  }

  const updateTimer = () => {
    const elapsed = Math.floor(
      (Date.now() - quizStartedAt) / 1000
    );

    const remaining = Math.max(
      0,
      overview.quiz.durationSeconds - elapsed
    );

    setTimeLeft(remaining);
  };

  updateTimer();

  const interval = setInterval(updateTimer, 1000);

  return () => clearInterval(interval);
}, [
  quizStarted,
  quizStartedAt,
  overview?.quiz?._id,
  overview?.quiz?.durationSeconds,
  quizResult,
]);

// AUTO SUBMIT WHEN TIMER ENDS
useEffect(() => {
  if (
    quizStarted &&
    timeLeft === 0 &&
    quizStartedAt &&
    overview?.quiz &&
    !quizResult &&
    !quizSubmittedRef.current &&
    !autoSubmitRef.current
  ) {
    autoSubmitRef.current = true;
    submitQuiz(true);
  }
}, [timeLeft, quizStarted]);

  const submitQuiz = async (autoSubmit = false) => {
  if (
    !overview?.quiz ||
    submitting ||
    quizSubmittedRef.current
  ) {
    return;
  }

  const questions = overview.quiz.questions || [];

  if (!autoSubmit) {
    const unanswered = questions.some(
      (question) =>
        selectedAnswers[question._id] === undefined
    );

    if (unanswered) {
      setNotice("Please answer all questions first.");
      return;
    }
  }

  try {
    setSubmitting(true);
    setError("");
    setNotice("");

    const elapsedSeconds = Math.floor(
      (Date.now() - quizStartedAt) / 1000
    );

    const answers = questions.map((question) => ({
      questionId: question._id,
      selectedOption:
        selectedAnswers[question._id] ?? -1,
    }));

    const { data } = await api.post(
      "/playzone/quiz/submit",
      {
        quizId: overview.quiz._id,
        answers,
        elapsedSeconds,
      }
    );

    quizSubmittedRef.current = true;

    setQuizResult(data.data);

    setNotice(
      autoSubmit
        ? "Time is up! Your quiz has been submitted."
        : data.message || "Quiz submitted successfully!"
    );

    await loadOverview();
    await loadLeaderboard(period);

  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Unable to submit quiz."
    );

    autoSubmitRef.current = false;

  } finally {
    setSubmitting(false);
  }
};

  const submitRiddle = async () => {
    if (!overview?.riddle || !riddleAnswer.trim() || submitting) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setNotice("");

      const { data } = await api.post(
        "/playzone/riddle/submit",
        {
          riddleId: overview.riddle._id,
          answer: riddleAnswer.trim(),
        }
      );

      setRiddleResult(data);
      setNotice(data.message || "");

      if (data.solved) {
        await loadOverview();
        await loadLeaderboard(period);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to submit your answer."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitMystery = async () => {
  if (
    !overview?.mystery ||
    !mysteryAnswer.trim() ||
    submitting
  ) {
    return;
  }

  try {
    setSubmitting(true);
    setError("");
    setNotice("");

    const { data } = await api.post(
      "/playzone/mystery/submit",
      {
        mysteryId: overview.mystery._id,
        answer: mysteryAnswer.trim(),
      }
    );

    setMysteryResult(data);
    setMysteryAnswer("");
    setNotice(data.message || "");

    if (data.solved || data.data?.attemptsRemaining === 0) {
      await loadOverview();
      await loadLeaderboard(period);
    }
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to submit your mystery answer."
    );
  } finally {
    setSubmitting(false);
  }
};

  const changePeriod = async (value) => {
    setPeriod(value);
    await loadLeaderboard(value);
  };

  if (loading) {
    return (
      <div className="pz-loading">
        <Loader2 className="pz-spin" size={30} />
        <p>Loading your Play Zone...</p>
      </div>
    );
  }

  const quiz = overview?.quiz;
  const riddle = overview?.riddle;
  const stats = overview?.stats;
  const mystery = overview?.mystery;

  return (
    <section className="play-zone">

<div className="pz-heading">
  <div>
    <span className="pz-eyebrow">
      <Sparkles size={15} /> YOUR DAILY FUN
    </span>
    <h2>Play Zone</h2>
    <p>Challenge yourself, earn XP and have fun!</p>
  </div>

  <button
    className="pz-scoreboard-trigger"
    onClick={() => setShowScoreboard(true)}
  >
    <Trophy size={17} />
    Your ScoreBoard
  </button>
</div>

  

      {showScoreboard && (
  <div
    className="pz-scoreboard-overlay"
    onClick={() => setShowScoreboard(false)}
  >
    <div
      className="pz-scoreboard-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="pz-scoreboard-header">
        <h3>Your ScoreBoard</h3>
        <button onClick={() => setShowScoreboard(false)}>✕</button>
      </div>

      <div className="pz-stats-grid">
        <div className="pz-stat-card">
          <Star size={21} />
          <span>Total XP</span>
          <strong>{stats?.totalXP ?? 0}</strong>
        </div>
        <div className="pz-stat-card">
          <Trophy size={21} />
          <span>Level</span>
          <strong>{Math.floor((stats?.totalXP || 0) / 500) + 1}</strong>
        </div>
        <div className="pz-stat-card">
          <Sparkles size={21} />
          <span>Daily Streak</span>
          <strong>{stats?.currentStreak ?? 0}</strong>
        </div>
        <div className="pz-stat-card">
          <Brain size={21} />
          <span>Quizzes</span>
          <strong>{stats?.quizzesCompleted ?? 0}</strong>
        </div>
      </div>
    </div>
  </div>
)}

     {/* BRAIN ARENA */}
<div className="pz-card pz-brain-card">

  <div className="pz-brain-art" aria-hidden="true">
    <svg viewBox="0 0 300 190" fill="none">
      <path d="M150 22 C135 2 105 12 103 35 C78 25 57 48 67 72 C43 86 52 119 76 126 C73 151 101 166 122 151 C137 170 163 170 178 151 C201 166 228 151 224 126 C248 119 257 86 233 72 C243 48 221 25 197 35 C195 12 165 2 150 22Z"
        fill="#F3A77F" stroke="#754536" strokeWidth="5"/>
      <path d="M150 24 C136 39 143 52 150 60 M104 38 C124 42 126 59 119 72 M196 38 C176 42 174 59 181 72 M69 76 C91 76 97 91 91 105 M231 76 C209 76 203 91 209 105 M83 130 C102 116 115 127 116 145 M217 130 C198 116 185 127 184 145"
        stroke="#C97858" strokeWidth="5" strokeLinecap="round"/>
      <ellipse cx="132" cy="91" rx="5" ry="7" fill="#49352F"/>
      <ellipse cx="168" cy="91" rx="5" ry="7" fill="#49352F"/>
      <path d="M140 109 Q150 120 160 109" stroke="#754536" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="119" cy="105" r="7" fill="#E77D75" opacity=".65"/>
      <circle cx="181" cy="105" r="7" fill="#E77D75" opacity=".65"/>
      <path d="M49 46 L54 57 L66 61 L54 65 L49 77 L45 65 L33 61 L45 57Z" fill="#E7A84F"/>
      <path d="M246 36 L250 46 L260 50 L250 54 L246 64 L242 54 L232 50 L242 46Z" fill="#E7A84F"/>
      <circle cx="49" cy="113" r="12" fill="#FFF0D9" stroke="#D98D60" strokeWidth="3"/>
      <text x="49" y="119" textAnchor="middle" fontSize="17" fontWeight="bold" fill="#754536">?</text>
      <rect x="218" y="112" width="38" height="30" rx="8" fill="#FFF0D9" stroke="#D98D60" strokeWidth="3"/>
      <path d="M228 122 H246 M228 130 H241" stroke="#D98D60" strokeWidth="3" strokeLinecap="round"/>
      <path d="M132 151 L126 169 M168 151 L174 169" stroke="#754536" strokeWidth="5" strokeLinecap="round"/>
    </svg>
  </div>

  <div className="pz-card-heading">
    <div className="pz-icon"><Brain size={24} /></div>
    <div>
      <span>TEST YOUR KNOWLEDGE</span>
      <h3>Brain Arena</h3>
    </div>
  </div>

  {!quiz ? (

    <div className="pz-empty">
      <Brain size={32} />
      <h4>No active quiz right now</h4>
      <p>Come back when the next daily quiz is published.</p>
    </div>

  ) : quizResult ? (

    <div className="pz-quiz-result">
      <Trophy size={38} />

      <h3>Quiz Completed!</h3>

      <div className="pz-result-stats">

        <div>
          <strong>{quizResult.score}</strong>
          <span>XP Earned</span>
        </div>

        <div>
          <strong>
            {quizResult.correctAnswers}/{quizResult.totalQuestions}
          </strong>
          <span>Correct Answers</span>
        </div>

        <div>
          <strong>{quizResult.percentage}%</strong>
          <span>Accuracy</span>
        </div>

      </div>

      <p>Level {quizResult.level}</p>
    </div>

  ) : quiz.alreadyAttempted ? (

    <div className="pz-completed">
      <CheckCircle2 size={35} />

      <h4>Quiz completed!</h4>

      <p>
        Your score: {quiz.previousScore ?? 0} XP
      </p>
    </div>

  ) : !quizStarted ? (

    <>
      <div className="pz-quiz-info">
        <span>{quiz.category}</span>

        <span>
          <Clock3 size={14} />
          {quiz.durationSeconds} seconds
        </span>

        <span>
          {quiz.questions?.length || 0} Questions
        </span>
      </div>

      <h4 className="pz-quiz-title">
        {quiz.title}
      </h4>

      <p className="pz-description">
        {quiz.description}
      </p>

      <button
        className="pz-primary-btn"
        onClick={startQuiz}
      >
        <Brain size={17} />
        Play Quiz
      </button>
    </>

  ) : (

    <>
      <div className="pz-quiz-info">

        <span>
          <Clock3 size={15} />
          Time Remaining
        </span>

        <strong className={timeLeft <= 30 ? "pz-timer-danger" : ""}>
          {Math.floor(timeLeft / 60)
            .toString()
            .padStart(2, "0")}
          :
          {(timeLeft % 60)
            .toString()
            .padStart(2, "0")}
        </strong>

        <span>
          Question {currentQuestionIndex + 1}/
          {quiz.questions.length}
        </span>

      </div>

      {quiz.questions?.[currentQuestionIndex] && (
        <div className="pz-question">

          <h4>
            {currentQuestionIndex + 1}.{" "}
            {quiz.questions[currentQuestionIndex].question}
          </h4>

          <div className="pz-options">

            {quiz.questions[currentQuestionIndex].options?.map(
              (option, optionIndex) => (

                <button
                  key={optionIndex}
                  className={
                    selectedAnswers[
                      quiz.questions[currentQuestionIndex]._id
                    ] === optionIndex
                      ? "selected"
                      : ""
                  }
                  onClick={() =>
                    setSelectedAnswers((previous) => ({
                      ...previous,
                      [quiz.questions[currentQuestionIndex]._id]:
                        optionIndex,
                    }))
                  }
                >
                  <span>
                    {String.fromCharCode(65 + optionIndex)}
                  </span>

                  {option}
                </button>

              )
            )}

          </div>

        </div>
      )}

      <button
        className="pz-primary-btn"
        onClick={submitCurrentAnswer}
        disabled={submitting}
      >
        {submitting ? (
          <Loader2 className="pz-spin" size={17} />
        ) : (
          <Trophy size={17} />
        )}

        {currentQuestionIndex === quiz.questions.length - 1
          ? "Submit Quiz"
          : "Next Question"}
      </button>

    </>

  )}

</div>

      {/* DAILY MYSTERY — SEALED ENVELOPE */}

<div className={`pz-card pz-daily-mystery-card ${isRiddleOpen ? "envelope-open" : "envelope-closed"}`}>

  {!isRiddleOpen ? (

    <button
      type="button"
      className="pz-envelope-seal"
      onClick={() => setIsRiddleOpen(true)}
      aria-label="Open Daily Mystery envelope"
    >
      <div className="pz-envelope-top">
        <span className="pz-envelope-stamp">✦</span>
      </div>

      <div className="pz-envelope-body">
        <div className="pz-envelope-icon">
          <Lightbulb size={30} />
        </div>

        <span className="pz-envelope-label">A SPECIAL MESSAGE FOR YOU</span>

        <h3>Daily Mystery</h3>

        <p>Your mystery is waiting inside...</p>

        <span className="pz-envelope-open-btn">
          OPEN ENVELOPE <span>↗</span>
        </span>
      </div>

      <span className="pz-envelope-seal-sticker">✉</span>
    </button>

  ) : (

    <div className="pz-mystery-letter">

      <div className="pz-letter-top">
        <span>HEYCHAM • DAILY MYSTERY</span>

        <button
          type="button"
          onClick={() => setIsRiddleOpen(false)}
          aria-label="Close mystery letter"
        >
          ✕
        </button>
      </div>

      <div className="pz-letter-content">

        <div className="pz-letter-icon">
          <Lightbulb size={25} />
        </div>

        <span className="pz-letter-eyebrow">YOUR DAILY CHALLENGE</span>

        <h3>Daily Mystery</h3>

        {!riddle ? (

          <div className="pz-empty">
            <Lock size={32} />
            <h4>No mystery available</h4>
            <p>A new mystery will appear here when published.</p>
          </div>

        ) : riddle.solved ? (

          <div className="pz-completed">
            <CheckCircle2 size={35} />
            <h4>Mystery solved!</h4>
            <p>You have already solved today's riddle.</p>
          </div>

        ) : (

          <>
            <h4 className="pz-riddle-title">
              {riddle.title}
            </h4>

            <p className="pz-riddle-prompt">
              {riddle.prompt}
            </p>

            <div className="pz-hints">

              {riddle.hints?.slice(0, visibleHints).map(
                (hint, index) => (
                  <div key={index}>
                    <Lightbulb size={15} />
                    {hint}
                  </div>
                )
              )}

              {visibleHints < (riddle.hints?.length || 0) && (
                <button
                  onClick={() =>
                    setVisibleHints((value) => value + 1)
                  }
                >
                  Reveal Hint
                </button>
              )}

            </div>

            <div className="pz-riddle-form">

              <input
                value={riddleAnswer}
                onChange={(e) => setRiddleAnswer(e.target.value)}
                placeholder="Enter your answer..."
                disabled={
                  riddleResult?.data?.attemptsRemaining === 0
                }
              />

              <button
                onClick={submitRiddle}
                disabled={
                  submitting ||
                  !riddleAnswer.trim() ||
                  riddle.solved ||
                  riddleResult?.solved
                }
              >
                {submitting ? (
                  <Loader2 className="pz-spin" size={17} />
                ) : (
                  "Submit"
                )}
              </button>

            </div>

            <p className="pz-attempts">
              Attempts used: {riddle.attemptsUsed || 0}/5
            </p>

            {riddleResult && (
              <p className="pz-riddle-result">
                {riddleResult.message}
              </p>
            )}

          </>
        )}

      </div>

      <div className="pz-letter-footer">
        MADE FOR CURIOUS MINDS ✦
      </div>

    </div>

  )}

</div>

      {/* SUNDAY MASTER MYSTERY */}
<div className="pz-card pz-sunday-mystery-card">

  <div className="pz-sunday-art" aria-hidden="true">
    <svg viewBox="0 0 300 190" fill="none">
      <path d="M72 55 L228 55 L228 151 Q228 160 219 160 L81 160 Q72 160 72 151Z"
        fill="#F8E7C9" stroke="#946C49" strokeWidth="4"/>
      <path d="M72 57 L150 119 L228 57" fill="#EBCB9F" stroke="#946C49" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M72 151 L126 104 M228 151 L174 104" stroke="#C39464" strokeWidth="3"/>
      <circle cx="150" cy="111" r="23" fill="#C96F58" stroke="#8F493B" strokeWidth="4"/>
      <path d="M150 97 L154 107 L165 108 L157 116 L159 127 L150 121 L141 127 L143 116 L135 108 L146 107Z"
        fill="#FFE7B8"/>
      <path d="M48 47 L54 60 L68 64 L54 69 L48 82 L43 69 L29 64 L43 60Z" fill="#E8B35C"/>
      <path d="M246 28 L251 38 L262 42 L251 46 L246 57 L242 46 L231 42 L242 38Z" fill="#E8B35C"/>
      <circle cx="245" cy="105" r="12" fill="#F4D9B0" stroke="#A87950" strokeWidth="3"/>
      <path d="M245 99 V111 M239 105 H251" stroke="#946C49" strokeWidth="3" strokeLinecap="round"/>
      <path d="M55 140 Q42 126 55 115 Q68 126 55 140Z" fill="#E7B35F"/>
      <path d="M55 140 V151" stroke="#946C49" strokeWidth="3"/>
      <path d="M108 35 L120 35 M114 29 L114 41" stroke="#B9854F" strokeWidth="3" strokeLinecap="round"/>
      <path d="M190 34 L202 34 M196 28 L196 40" stroke="#B9854F" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  </div>

  <div className="pz-card-heading">
    <div className="pz-icon"><Lock size={24} /></div>
    <div>
      <span>THE ULTIMATE CHALLENGE</span>
      <h3>Sunday Master Mystery</h3>
    </div>
  </div>

  {!mystery ? (
    <div className="pz-empty">
      <Lock size={32} />
      <h4>No Sunday Mystery available</h4>
      <p>
        A new Master Mystery will appear every Sunday.
      </p>
    </div>
  ) : mystery.solved ? (
    <div className="pz-completed">
      <Trophy size={35} />
      <h4>Master Mystery Solved!</h4>
      <p>Congratulations! You earned 1000 XP.</p>
    </div>
  ) : mystery.completed ? (
    <div className="pz-completed">
      <CheckCircle2 size={35} />

      <h4>All Attempts Used</h4>

      <p>
        You have used all 5 attempts.
      </p>

      <div className="pz-riddle-result">
        <strong>Correct Answer:</strong>
        <p>{mystery.answer}</p>

        <strong>Explanation:</strong>
        <p>{mystery.explanation}</p>
      </div>
    </div>
  ) : (
    <>
      <div className="pz-quiz-info">
        <span>{mystery.category}</span>
        <span>{mystery.difficulty}</span>
        <span>1000 XP Reward</span>
      </div>

      <h4 className="pz-riddle-title">
        {mystery.title}
      </h4>

      <p className="pz-riddle-prompt">
        {mystery.prompt}
      </p>

      {mystery.instructions && (
        <p className="pz-description">
          {mystery.instructions}
        </p>
      )}

      <div className="pz-hints">

        {mystery.hints
          ?.slice(0, visibleMysteryHints)
          .map((hint, index) => (
            <div key={index}>
              <Lightbulb size={15} />
              {hint}
            </div>
          ))}

        {visibleMysteryHints <
          (mystery.hints?.length || 0) && (
          <button
            onClick={() =>
              setVisibleMysteryHints((value) => value + 1)
            }
          >
            Reveal Hint
          </button>
        )}

      </div>

      <div className="pz-riddle-form">

        <input
          value={mysteryAnswer}
          onChange={(e) =>
            setMysteryAnswer(e.target.value)
          }
          placeholder="Enter your final answer..."
          disabled={submitting}
        />

        <button
          onClick={submitMystery}
          disabled={
            submitting || !mysteryAnswer.trim()
          }
        >
          {submitting ? (
            <Loader2 className="pz-spin" size={17} />
          ) : (
            "Submit Answer"
          )}
        </button>

      </div>

      <p className="pz-attempts">
        Attempts used: {mystery.attemptsUsed || 0}/5
        {" · "}
        Remaining: {mystery.attemptsRemaining ?? 5}
      </p>

      {mysteryResult && (
        <div className="pz-riddle-result">
          <p>{mysteryResult.message}</p>

          {mysteryResult.data?.pointsEarned > 0 && (
            <strong>
              +{mysteryResult.data.pointsEarned} XP
            </strong>
          )}

          {mysteryResult.data?.attemptsRemaining === 0 && (
            <>
              <p>
                <strong>Correct Answer:</strong>{" "}
                {mysteryResult.data.answer}
              </p>

              <p>
                <strong>Explanation:</strong>{" "}
                {mysteryResult.data.explanation}
              </p>
            </>
          )}
        </div>
      )}
    </>
  )}

</div>

      {/* LEADERBOARD */}

     <div className="pz-card pz-friends-leaderboard-card">
        <div className="pz-card-heading">
          <div className="pz-icon">
            <Trophy size={24} />
          </div>

          <div>
            <span>COMPETE WITH FRIENDS</span>
            <h3>Leaderboard</h3>
          </div>
        </div>

        <div className="pz-period-tabs">
          {["daily", "weekly", "all"].map((value) => (
            <button
              key={value}
              className={period === value ? "active" : ""}
              onClick={() => changePeriod(value)}
            >
              {value === "all"
                ? "All Time"
                : value.charAt(0).toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>

        {leaderboard.length === 0 ? (
          <div className="pz-empty">
            <Trophy size={30} />
            <h4>No scores yet</h4>
            <p>Complete activities to appear on the leaderboard.</p>
          </div>
        ) : (
          <div className="pz-leaderboard">

            {leaderboard.map((item) => (
              <div
                className={`pz-leader-row ${
                  item.isMe ? "is-me" : ""
                }`}
                key={item.user._id}
              >
                <strong className="pz-rank">
                  #{item.rank}
                </strong>

                <img
                  src={
                    item.user.avatar ||
                    "/default-avatar.png"
                  }
                  alt={item.user.username}
                />

                <div className="pz-player">
                  <strong>
                    {item.user.name || item.user.username}
                    {item.isMe ? " (You)" : ""}
                  </strong>

                  <span>@{item.user.username}</span>
                </div>

                <strong className="pz-xp">
                  {item.totalXP} XP
                </strong>
              </div>
            ))}

          </div>
        )}

      </div>

    </section>
  );
}
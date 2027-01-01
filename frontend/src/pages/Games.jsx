import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  Sparkles,
  Brain,
  Lightbulb,
  Gamepad2,
  Trophy,
  Users,
  Search,
  ChevronRight,
  Grid2X2,
  Hand,
  Hash,
  Puzzle,
  Zap,
  Gift,
  X,
  UserPlus,
  RotateCcw,
  ArrowLeft,
  Loader2,
  Circle,
  Clock3,
  Star,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import GamePlay from "./GamePlay";
import PlayZone from "../components/PlayZone";

import "./Games.css";

const gameCategories = [
  "All Games",
  "Daily Challenges",
  "Classic",
  "Nostalgia",
  "Play with Friends",
];

const games = [
  {
    id: "tictactoe",
    name: "Tic Tac Toe",
    description: "A little friendly competition never hurts!",
    category: "Classic",
    icon: Grid2X2,
    color: "peach",
    players: "2 Players",
    tag: "Classic",
  },
  {
    id: "rps",
    name: "Rock Paper Scissors",
    description: "Rock, paper or scissors? Make your move!",
    category: "Classic",
    icon: Hand,
    color: "rose",
    players: "1 Player",
    tag: "Quick Play",
  },
  {
    id: "2048",
    name: "2048",
    description: "Combine numbers and reach the magic tile.",
    category: "Nostalgia",
    icon: Hash,
    color: "lavender",
    players: "1 Player",
    tag: "Brain Game",
  },
  {
    id: "memory",
    name: "Memory Match",
    description: "Test how sharp your memory really is.",
    category: "Classic",
    icon: Puzzle,
    color: "mint",
    players: "1 Player",
    tag: "Brain Game",
  },
  {
    id: "snake",
    name: "Snake",
    description: "A nostalgic little trip back in time.",
    category: "Nostalgia",
    icon: Zap,
    color: "peach",
    players: "1 Player",
    tag: "Retro",
  },
  {
    id: "hangman",
    name: "Hangman",
    description: "Guess the hidden word before attempts run out.",
    category: "Nostalgia",
    icon: Lightbulb,
    color: "rose",
    players: "1 Player",
    tag: "Word Game",
  },
  {
    id: "wouldyourather",
    name: "Would You Rather",
    description: "Two choices. One impossible decision.",
    category: "Play with Friends",
    icon: Users,
    color: "lavender",
    players: "With Friends",
    tag: "Fun",
  },
  {
    id: "emoji",
    name: "Emoji Guess",
    description: "Can you decode the message hidden in emojis?",
    category: "Classic",
    icon: Sparkles,
    color: "mint",
    players: "1 Player",
    tag: "Guessing",
  },
];

const getId = (value) =>
  String(value?._id || value?.id || value || "");

function Games() {
    const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const socket = useSocket();

  const [activeCategory, setActiveCategory] = useState("All Games");
  const [searchQuery, setSearchQuery] = useState("");

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [selectedGame, setSelectedGame] = useState(null);

  const [friends, setFriends] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
const [searchingUsers, setSearchingUsers] = useState(false);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [sendingInvite, setSendingInvite] = useState("");

  const [gameSession, setGameSession] = useState(null);
  const [showGameBoard, setShowGameBoard] = useState(false);
  const [loadingGame, setLoadingGame] = useState(false);
  const [gameError, setGameError] = useState("");
const [recentlyPlayed, setRecentlyPlayed] = useState([]);
const [friendSearch, setFriendSearch] = useState("");
  const [resuming, setResuming] = useState(false);
const [activeSingleGame, setActiveSingleGame] = useState(null);

  const filteredGames = games.filter((game) => {
    const matchesCategory =
      activeCategory === "All Games" ||
      game.category === activeCategory;

    const matchesSearch = game.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });

    // FILTER INVITE FRIENDS
  const normalizedFriendSearch = friendSearch
    .trim()
    .toLowerCase();

  const filterFriends = (list) =>
    list.filter((friend) => {
      const name = (
        friend.fullName ||
        friend.name ||
        ""
      ).toLowerCase();

      const username = (
        friend.username || ""
      ).toLowerCase();

      return (
        name.includes(normalizedFriendSearch) ||
        username.includes(normalizedFriendSearch)
      );
    });

  const filteredFriends = filterFriends(friends);
  const filteredRecentFriends = filterFriends(recentlyPlayed);
// SEARCH ALL REGISTERED USERS
useEffect(() => {
  const query = friendSearch.trim();

  if (query.length < 2 || !showInviteModal) {
    setSearchResults([]);
    setSearchingUsers(false);
    return;
  }

  const timer = setTimeout(async () => {
    try {
      setSearchingUsers(true);

      const { data } = await api.get(
        `/games/friends?search=${encodeURIComponent(query)}`
      );

      setSearchResults(data.searchResults || []);
    } catch (error) {
      setSearchResults([]);
      setGameError(
        error.response?.data?.message ||
          "Unable to search users."
      );
    } finally {
      setSearchingUsers(false);
    }
  }, 300);

  return () => clearTimeout(timer);
}, [friendSearch, showInviteModal]);
  // OPEN GAME SESSION FROM CHAT INVITATION

  useEffect(() => {
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) return;

    const loadInvitedGame = async () => {
      setLoadingGame(true);
      setGameError("");

      try {
        const { data } = await api.get(`/games/${sessionId}`);
if (data.session.gameId !== "tictactoe") {
  setGameError(
    `${data.session.gameId} multiplayer gameplay is not available yet.`
  );
  return;
}
        setGameSession(data.session);
        setShowGameBoard(true);
      } catch (error) {
        setGameError(
          error.response?.data?.message ||
            "Unable to open this game."
        );
      } finally {
        setLoadingGame(false);
      }
    };

    loadInvitedGame();
  }, [searchParams]);

  // REAL-TIME GAME UPDATES

  useEffect(() => {
    if (!socket) return;

    const handleGameUpdate = (updatedSession) => {
      setGameSession((previous) => {
        if (
          !previous ||
          getId(previous) !== getId(updatedSession)
        ) {
          return previous;
        }

        return updatedSession;
      });
    };

    socket.on("game_session_updated", handleGameUpdate);

    return () => {
      socket.off("game_session_updated", handleGameUpdate);
    };
  }, [socket]);

  // OPEN FRIEND LIST
const openInviteModal = async (game) => {
  setSelectedGame(game);
  setShowInviteModal(true);
  setLoadingFriends(true);
  setGameError("");
  setFriendSearch("");
  setFriends([]);
  setRecentlyPlayed([]);

  try {
    const { data } = await api.get(
      `/games/friends?gameId=${encodeURIComponent(game.id)}`
    );

    setFriends(data.friends || []);
    setRecentlyPlayed(data.recentlyPlayed || []);
  } catch (error) {
    setGameError(
      error.response?.data?.message ||
        "Unable to load your friends."
    );
  } finally {
    setLoadingFriends(false);
  }
};

// SEND GAME INVITATION
const sendGameInvite = async (friend) => {
  if (!selectedGame) return;

  setSendingInvite(getId(friend));
  setGameError("");

  try {
    const { data } = await api.post("/games/invite", {
      friendId: friend._id,
      gameId: selectedGame.id,
    });

    setShowInviteModal(false);

    if (selectedGame.id === "tictactoe") {
      setGameSession(data.session);
      setShowGameBoard(true);
    } else {
      setGameError(
        `${selectedGame.name} invitation sent to your friend's chat!`
      );
    }
  } catch (error) {
    setGameError(
      error.response?.data?.message ||
        "Unable to send game invitation."
    );
  } finally {
    setSendingInvite("");
  }
};

 // RESUME GAME
const resumeGame = async (game) => {
  setGameError("");

  // TIC TAC TOE: Resume multiplayer session
  if (game.id === "tictactoe") {
    setResuming(true);

    try {
      const { data } = await api.get("/games/resume");

      if (!data.session || data.session.gameId !== "tictactoe") {
        setGameError("No unfinished Tic Tac Toe game found.");
        return;
      }

      setGameSession(data.session);
      setShowGameBoard(true);
    } catch (error) {
      setGameError(
        error.response?.data?.message ||
          "Unable to resume your game."
      );
    } finally {
      setResuming(false);
    }

    return;
  }

  // SINGLE PLAYER: Restore saved local progress
  try {
    const saved = localStorage.getItem(
      `heycham_game_${game.id}`
    );

    if (!saved) {
      setGameError("No saved progress found. Start a new game!");
      return;
    }

    const parsed = JSON.parse(saved);

    if (!parsed || typeof parsed !== "object") {
      setGameError("Saved game data is invalid. Start a new game.");
      return;
    }

    setActiveSingleGame(game);
  } catch {
    setGameError("Unable to restore saved game progress.");
  }
};


  // LOAD SESSION

  const loadGameSession = async (sessionId) => {
    setLoadingGame(true);
    setGameError("");

    try {
      const { data } = await api.get(`/games/${sessionId}`);

      setGameSession(data.session);
      setShowGameBoard(true);
    } catch (error) {
      setGameError(
        error.response?.data?.message ||
          "Unable to load game."
      );
    } finally {
      setLoadingGame(false);
    }
  };

  // MAKE TIC TAC TOE MOVE

  const makeMove = async (position) => {
    if (
      !gameSession ||
      gameSession.status !== "active" ||
      gameSession.board[position]
    ) {
      return;
    }

    setGameError("");

    try {
      const { data } = await api.post(
        `/games/${gameSession._id}/move`,
        { position }
      );

      setGameSession(data.session);
    } catch (error) {
      setGameError(
        error.response?.data?.message ||
          "Unable to make your move."
      );
    }
  };

  // CLOSE GAME BOARD

  const closeGameBoard = () => {
    setShowGameBoard(false);
    setGameSession(null);
    setGameError("");

    if (searchParams.has("sessionId")) {
      setSearchParams({});
    }
  };

  const getGameStatus = () => {
    if (!gameSession) return "";

    if (gameSession.status === "pending") {
      return "Waiting for your friend to join...";
    }

    if (gameSession.status === "completed") {
      if (gameSession.isDraw) {
        return "It's a draw!";
      }

      return "Game completed!";
    }

    return "Game in progress";
  };

  const isMyTurn = () => {
  if (!gameSession || !user) return false;

  const currentUserId = getId(user);
  const currentTurnId = getId(gameSession.currentTurn);

  return currentUserId === currentTurnId;
};

  // GAME BOARD
  const renderGameBoard = () => {
    if (!gameSession) return null;

    const board = gameSession.board || [];
    const isCompleted = gameSession.status === "completed";
    const isPending = gameSession.status === "pending";

    return (
      <div className="game-board-overlay">
        <div className="game-board-modal">

          <div className="game-board-header">
            <button onClick={closeGameBoard}>
              <ArrowLeft size={19} />
            </button>

            <div>
              <span>HEYCHAM GAMES</span>
              <h2>Tic Tac Toe</h2>
            </div>

            <button onClick={closeGameBoard}>
              <X size={20} />
            </button>
          </div>

          <div className="game-board-content">

            <div className="game-status">
              <Sparkles size={18} />
              <span>{getGameStatus()}</span>
            </div>

            {isPending ? (
              <div className="game-waiting">
                <Clock3 size={38} />
                <h3>Invitation sent!</h3>

                <p>
                  Your friend needs to accept the invitation
                  before the game can begin.
                </p>

                <button onClick={closeGameBoard}>
                  Back to Games
                </button>
              </div>
            ) : (
              <>
                <div className="tic-tac-toe-board">
                  {board.map((cell, index) => (
                    <button
                      key={index}
                      className={`tic-cell ${
                        cell ? `filled ${cell.toLowerCase()}` : ""
                      }`}
                      disabled={
                        Boolean(cell) ||
                        isCompleted ||
                        !isMyTurn()
                      }
                      onClick={() => makeMove(index)}
                    >
                      {cell === "X" ? (
                        <X size={36} />
                      ) : cell === "O" ? (
                        <Circle size={34} />
                      ) : null}
                    </button>
                  ))}
                </div>

                {isCompleted && (
                  <div className="game-result">
                    <Trophy size={25} />

                    <h3>
                      {gameSession.isDraw
                        ? "It's a Draw!"
                        : "Game Over!"}
                    </h3>

                    <p>
                      {gameSession.isDraw
                        ? "Well played by both!"
                        : "The winner has been decided."}
                    </p>
                  </div>
                )}

                {!isCompleted && (
                  <p className="game-turn-note">
                    {isMyTurn()
                      ? "It's your turn!"
                      : "Waiting for your opponent..."}
                  </p>
                )}
              </>
            )}

            {gameError && (
              <p className="game-error">{gameError}</p>
            )}

            <button
              className="game-back-btn"
              onClick={closeGameBoard}
            >
              Back to Games
            </button>

          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="games-page">

      {/* HEADER */}

      <section className="games-heading">
        <div>
          <span className="games-eyebrow">
            <Sparkles size={15} />
            YOUR FUN ZONE
          </span>

          <h1>Let's Play! 🎮</h1>

          <p>
            Take a break, challenge your brain and make
            memories with your friends.
          </p>
        </div>

        <div className="games-heading-decoration">
          <Gamepad2 size={55} strokeWidth={1.3} />
        </div>
      </section>
            <PlayZone />
      

     {/* MIND GAMES */}

<section className="games-section knowspace-section">
  <div
    className="knowspace-card mind-games-card"
    onClick={() => navigate("/mind-games")}
    role="link"
    tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        navigate("/mind-games");
      }
    }}
  >
    <div className="challenge-icon mind-games-icon">
      <Brain size={30} />
    </div>

    <span>THINK • GUESS • PLAY</span>

    <h3>Mind Games</h3>

    <p>
      Think, guess, solve puzzles and discover
      something new with exciting mind challenges.
    </p>

    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigate("/mind-games");
      }}
    >
      Explore <ChevronRight size={16} />
    </button>

    <div className="mind-games-decoration">
      <Brain size={105} />
    </div>
  </div>
</section>

      {/* GAMES LIBRARY */}

      <section className="games-section">

        <div className="games-section-heading">
          <div>
            <span className="games-section-kicker">
              FIND YOUR FAVOURITE
            </span>

            <h2>Games Library</h2>
          </div>

          <Gamepad2 size={23} />
        </div>

        <div className="games-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Search games..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="games-categories">
          {gameCategories.map((category) => (
            <button
              key={category}
              className={
                activeCategory === category ? "active" : ""
              }
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        {/* GAME CARDS */}

        <div className="games-grid">

          {filteredGames.length > 0 ? (
            filteredGames.map((game) => {
              const Icon = game.icon;

              return (
                <article
                  className="game-card"
                  key={game.id}
                >
                  <div className="game-card-actions">
                    <button
                      onClick={() => openInviteModal(game)}
                      title="Invite Friend"
                    >
                      <UserPlus size={15} />
                      Invite Friend
                    </button>

                    <button
                     onClick={() => resumeGame(game)}
                      title="Resume Play"
                      disabled={resuming}
                    >
                      {resuming ? (
                        <Loader2 size={15} className="spin" />
                      ) : (
                        <RotateCcw size={15} />
                      )}
                      Resume Play
                    </button>
                  </div>

                  <div className={`game-card-icon ${game.color}`}>
                    <Icon size={29} />
                  </div>

                  <span className="game-tag">
                    {game.tag}
                  </span>

                  <h3>{game.name}</h3>

                  <p>{game.description}</p>

                  <div className="game-card-footer">
                    <span>
                      <Users size={14} />
                      {game.players}
                    </span>

                   <button
  onClick={() => {
    if (game.id === "tictactoe") {
      openInviteModal(game);
    } else {
      setActiveSingleGame(game);
    }
  }}
>
  {game.id === "tictactoe" ? "Play with Friend" : "Play"}
  <ChevronRight size={16} />
</button>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="games-empty">
              <Search size={30} />
              <h3>No games found</h3>
              <p>Try searching for another game.</p>
            </div>
          )}

        </div>
      </section>

      

      <div className="games-footer-note">
        <Gift size={15} />
        <span>More games and surprises are on their way!</span>
      </div>

      {/* ERROR MESSAGE */}

      {gameError && !showInviteModal && !showGameBoard && (
        <div className="games-error-toast">
          <span>{gameError}</span>
          <button onClick={() => setGameError("")}>
            <X size={16} />
          </button>
        </div>
      )}

         {/* INVITE FRIEND MODAL */}
      {showInviteModal && (
        <div
          className="game-modal-overlay"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className="game-invite-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="game-modal-header">
              <div>
                <span>PLAY TOGETHER</span>
                <h2>Invite a Friend</h2>
              </div>

              <button onClick={() => setShowInviteModal(false)}>
                <X size={20} />
              </button>
            </div>

            <p className="game-modal-description">
              Choose a friend to challenge in {selectedGame?.name}.
            </p>

            {/* SEARCH FRIENDS */}
            <div className="game-friend-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search by name or username..."
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
              />

              {friendSearch && (
                <button
                  type="button"
                  onClick={() => setFriendSearch("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {loadingFriends ? (
              <div className="game-loading">
                <Loader2 size={25} className="spin" />
                <span>Loading friends...</span>
              </div>
            ) : (
              <div className="game-invite-content">

                {/* SEARCH RESULTS */}
                {friendSearch.trim().length >= 2 ? (
                  <section className="game-friend-section">
                    <div className="game-friend-section-heading">
                      <div>
                        <Search size={17} />
                        <h3>Search Results</h3>
                      </div>

                      <span>{searchResults.length}</span>
                    </div>

                    {searchingUsers ? (
                      <div className="game-loading">
                        <Loader2 size={22} className="spin" />
                        <span>Searching users...</span>
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="game-friends-list">
                        {searchResults.map((person) => {
                          const isFriend = friends.some(
                            (friend) => getId(friend) === getId(person)
                          );

                          return (
                            <div
                              className="game-friend-item"
                              key={person._id}
                            >
                              <div className="game-friend-info">
                                <img
                                  src={person.avatar || "/default-avatar.png"}
                                  alt={person.username}
                                />

                                <div>
                                  <h4>
                                    {person.fullName ||
                                      person.name ||
                                      person.username}
                                  </h4>

                                  <span>@{person.username}</span>
                                </div>
                              </div>

                              <button
                                disabled={
                                  !isFriend ||
                                  sendingInvite === getId(person)
                                }
                                onClick={() => sendGameInvite(person)}
                              >
                                {sendingInvite === getId(person) ? (
                                  <Loader2 size={16} className="spin" />
                                ) : (
                                  <UserPlus size={16} />
                                )}

                                {isFriend ? "Invite" : "Not a Friend"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="game-friend-empty">
                        No users found with this name.
                      </p>
                    )}
                  </section>
                ) : (
                  <>
                    {/* RECENTLY PLAYED */}
                    <section className="game-friend-section">
                      <div className="game-friend-section-heading">
                        <div>
                          <RotateCcw size={16} />
                          <h3>Recently Played</h3>
                        </div>

                        <span>{filteredRecentFriends.length}</span>
                      </div>

                      {filteredRecentFriends.length > 0 ? (
                        <div className="game-friends-list">
                          {filteredRecentFriends.map((friend) => (
                            <div
                              className="game-friend-item"
                              key={friend._id}
                            >
                              <div className="game-friend-info">
                                <img
                                  src={friend.avatar || "/default-avatar.png"}
                                  alt={friend.username}
                                />

                                <div>
                                  <h4>
                                    {friend.fullName ||
                                      friend.name ||
                                      friend.username}
                                  </h4>

                                  <span>@{friend.username}</span>
                                </div>
                              </div>

                              <button
                                disabled={sendingInvite === getId(friend)}
                                onClick={() => sendGameInvite(friend)}
                              >
                                {sendingInvite === getId(friend) ? (
                                  <Loader2 size={16} className="spin" />
                                ) : (
                                  <UserPlus size={16} />
                                )}
                                Invite
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="game-friend-empty">
                          No recent players for this game yet.
                        </p>
                      )}
                    </section>

                    {/* ALL FRIENDS */}
                    <section className="game-friend-section">
                      <div className="game-friend-section-heading">
                        <div>
                          <Users size={17} />
                          <h3>All Friends</h3>
                        </div>

                        <span>{filteredFriends.length}</span>
                      </div>

                      {filteredFriends.length > 0 ? (
                        <div className="game-friends-list">
                          {filteredFriends.map((friend) => (
                            <div
                              className="game-friend-item"
                              key={friend._id}
                            >
                              <div className="game-friend-info">
                                <img
                                  src={friend.avatar || "/default-avatar.png"}
                                  alt={friend.username}
                                />

                                <div>
                                  <h4>
                                    {friend.fullName ||
                                      friend.name ||
                                      friend.username}
                                  </h4>

                                  <span>@{friend.username}</span>
                                </div>
                              </div>

                              <button
                                disabled={sendingInvite === getId(friend)}
                                onClick={() => sendGameInvite(friend)}
                              >
                                {sendingInvite === getId(friend) ? (
                                  <Loader2 size={16} className="spin" />
                                ) : (
                                  <UserPlus size={16} />
                                )}
                                Invite
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="game-friend-empty">
                          No friends available. Follow each other to become friends.
                        </p>
                      )}
                    </section>
                  </>
                )}
              </div>
            )}

            {gameError && (
              <p className="game-error">{gameError}</p>
            )}
          </div>
        </div>
      )}


      {/* GAME BOARD MODAL */}

      {showGameBoard && renderGameBoard()}

{/* SINGLE PLAYER GAME SCREEN */}

{activeSingleGame && (
  <GamePlay
    key={activeSingleGame.id}
    game={activeSingleGame}
    onExit={() => setActiveSingleGame(null)}
  />
)}

      {loadingGame && (
        <div className="game-loading-overlay">
          <Loader2 size={30} className="spin" />
          <span>Opening game...</span>
        </div>
      )}

    </div>
  );
}

export default Games;
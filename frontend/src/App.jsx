import { Routes, Route, Navigate } from "react-router-dom";
import { useEffect } from "react";
import API from "./services/api";

// SAFE UNIQUE ID GENERATOR
const generateUniqueId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
    /[xy]/g,
    (char) => {
      const random = Math.floor(Math.random() * 16);
      const value =
        char === "x" ? random : (random & 0x3) | 0x8;

      return value.toString(16);
    }
  );
};

import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";

import AppLayout from "./components/AppLayout";
import CallPanel from "./components/CallPanel";

import Home from "./pages/Home";
import Stories from "./pages/Stories";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Profile from "./pages/Profile";
import PublicProfile from "./pages/PublicProfile";
import Discover from "./pages/Discover";
import Chats from "./pages/Chats";
import FollowRequests from "./pages/FollowRequests";
import Pulse from "./pages/Pulse";
import Settings from "./pages/Settings";
import Mood from "./pages/Mood";
import Games from "./pages/Games";
import MindGames from "./pages/MindGames";

import DailySmileAdmin from "./pages/DailySmileAdmin";
import SmileStudio from "./pages/SmileStudio";
import PlayZoneAdmin from "./pages/PlayZoneAdmin";

const ADMIN_EMAIL = "paisaura.official@gmail.com";

// PROTECTED ROUTE
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="auth-loading">Loading HEYCHAM...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

// GUEST ROUTE
function GuestRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="auth-loading">Loading HEYCHAM...</div>;
  }

  return isAuthenticated
    ? <Navigate to="/" replace />
    : children;
}

// ADMIN ROUTE
function AdminRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="auth-loading">Loading HEYCHAM...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const isAdmin =
    user?.email?.trim().toLowerCase() === ADMIN_EMAIL;

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

// SEPARATE PLAY ZONE ADMIN ROUTE
function PlayZoneAdminRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="auth-loading">Loading HEYCHAM...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const isAdmin =
    user?.email?.trim().toLowerCase() === ADMIN_EMAIL;

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

function App() {
    // Track first website visit per browser.
  useEffect(() => {
    const VISITOR_KEY = "heycham_visitor_id";
    let visitorId = localStorage.getItem(VISITOR_KEY);

    if (!visitorId) {
  visitorId = generateUniqueId();
  localStorage.setItem(VISITOR_KEY, visitorId);
}

    API.post("/admin-events/first-visit", {
      visitorId,
    }).catch((error) => {
      console.error(
        "HEYCHAM first visit tracking failed:",
        error.message
      );
    });
  }, []);

  const { user } = useAuth();
  const socket = useSocket();

  const currentUserId = user?._id || user?.id;

  return (
    <>
      <Routes>

        {/* AUTHENTICATION */}
        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <Register />
            </GuestRoute>
          }
        />

        <Route
  path="/forgot-password"
  element={
    <GuestRoute>
      <ForgotPassword />
    </GuestRoute>
  }
/>

        {/* HOME */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        {/* STORIES */}
<Route
  path="/stories"
  element={
    <ProtectedRoute>
      <Stories />
    </ProtectedRoute>
  }
/>

        {/* PROFILE */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/user/:username"
          element={
            <ProtectedRoute>
              <PublicProfile />
            </ProtectedRoute>
          }
        />

        {/* DISCOVER */}
        <Route
          path="/discover"
          element={
            <ProtectedRoute>
              <Discover />
            </ProtectedRoute>
          }
        />

        {/* FRIEND REQUESTS */}
        <Route
          path="/follow-requests"
          element={
            <ProtectedRoute>
              <FollowRequests />
            </ProtectedRoute>
          }
        />

        {/* CHATS */}
        <Route
          path="/chats"
          element={
            <ProtectedRoute>
              <Chats />
            </ProtectedRoute>
          }
        />

        {/* PULSE */}
        <Route
          path="/pulse"
          element={
            <ProtectedRoute>
              <Pulse />
            </ProtectedRoute>
          }
        />

        {/* SETTINGS */}
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />

        {/* AURA */}
        <Route
          path="/mood"
          element={
            <ProtectedRoute>
              <Mood />
            </ProtectedRoute>
          }
        />

        {/* GAMES */}
        <Route
          path="/games"
          element={
            <ProtectedRoute>
              <Games />
            </ProtectedRoute>
          }
        />

        {/* MIND GAMES */}
        <Route
          path="/mind-games"
          element={
            <ProtectedRoute>
              <MindGames />
            </ProtectedRoute>
          }
        />

        {/* ADMIN: SMILE STUDIO */}
        <Route
          path="/admin/smile-studio"
          element={
            <AdminRoute>
              <SmileStudio />
            </AdminRoute>
          }
        />

        {/* ADMIN: DAILY SMILE */}
        <Route
          path="/admin/daily-smile"
          element={
            <AdminRoute>
              <DailySmileAdmin />
            </AdminRoute>
          }
        />

        {/* ADMIN: PLAY ZONE */}
<Route
  path="/admin/play-zone"
  element={
    <PlayZoneAdminRoute>
      <PlayZoneAdmin />
    </PlayZoneAdminRoute>
  }
/>

        {/* OLD ROUTE REDIRECT */}
        <Route
          path="/knowspace"
          element={<Navigate to="/mind-games" replace />}
        />

        {/* UNKNOWN ROUTES */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>

      {/* GLOBAL CALL PANEL */}
      {currentUserId && (
        <CallPanel
          socket={socket}
          currentUserId={currentUserId}
          globalMode={true}
        />
      )}
    </>
  );
}

export default App;

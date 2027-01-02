import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import API from "../services/api";

const AuthContext = createContext(null);

const LANGUAGE_CONFIG = {
  en: { lang: "en", dir: "ltr" },
  hi: { lang: "hi", dir: "ltr" },
  te: { lang: "te", dir: "ltr" },
  ur: { lang: "ur", dir: "rtl" },
  ar: { lang: "ar", dir: "rtl" },
  bn: { lang: "bn", dir: "ltr" },
  ta: { lang: "ta", dir: "ltr" },
  kn: { lang: "kn", dir: "ltr" },
  ml: { lang: "ml", dir: "ltr" },
  mr: { lang: "mr", dir: "ltr" },
  fr: { lang: "fr", dir: "ltr" },
  es: { lang: "es", dir: "ltr" },
};

const applyAppPreferences = (settings = {}) => {
  const theme = settings.theme === "dark" ? "dark" : "light";
  const language = settings.language || "en";

  const languageConfig =
    LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.en;

  document.documentElement.dataset.theme = theme;
  localStorage.setItem("heycham_theme", theme);

  document.documentElement.lang = languageConfig.lang;
  document.documentElement.dir = languageConfig.dir;

  localStorage.setItem("heycham_language", language);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      applyAppPreferences(user.settings || {});
    }
  }, [user]);

  // RESTORE SAVED DEVICE PREFERENCES
  useEffect(() => {
    const savedTheme = localStorage.getItem("heycham_theme");
    const savedLanguage = localStorage.getItem("heycham_language");

    if (savedTheme) {
      document.documentElement.dataset.theme =
        savedTheme === "dark" ? "dark" : "light";
    }

    if (savedLanguage) {
      const config =
        LANGUAGE_CONFIG[savedLanguage] || LANGUAGE_CONFIG.en;

      document.documentElement.lang = config.lang;
      document.documentElement.dir = config.dir;
    }
  }, []);

  // RESTORE AUTHENTICATION SESSION
  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        // API interceptor automatically refreshes an expired token.
        // It also attempts refresh when no access token exists.
        const response = await API.get("/auth/me");

        if (!mounted) return;

        const loggedInUser = response.data.user;

        setUser(loggedInUser);
        applyAppPreferences(loggedInUser.settings || {});
      } catch (error) {
        if (!mounted) return;

        localStorage.removeItem("heycham_token");
        setUser(null);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    checkAuth();

    return () => {
      mounted = false;
    };
  }, []);

  const register = async (formData) => {
    const response = await API.post("/auth/register", formData);

    localStorage.setItem("heycham_token", response.data.token);

    setUser(response.data.user);
    applyAppPreferences(response.data.user.settings || {});

    return response.data;
  };

  const login = async (credentials) => {
    const response = await API.post("/auth/login", credentials);

    localStorage.setItem("heycham_token", response.data.token);

    setUser(response.data.user);
    applyAppPreferences(response.data.user.settings || {});

    return response.data;
  };

  // LOGOUT AND REVOKE BACKEND SESSION
  const logout = async () => {
    try {
      await API.post(
        "/auth/logout",
        {},
        { skipAuthRefresh: true }
      );
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      localStorage.removeItem("heycham_token");
      setUser(null);

      const savedTheme =
        localStorage.getItem("heycham_theme") || "light";

      const savedLanguage =
        localStorage.getItem("heycham_language") || "en";

      document.documentElement.dataset.theme = savedTheme;

      const config =
        LANGUAGE_CONFIG[savedLanguage] || LANGUAGE_CONFIG.en;

      document.documentElement.lang = config.lang;
      document.documentElement.dir = config.dir;
    }
  };

  const updateUser = (updatedUser) => {
    setUser((previousUser) => ({
      ...previousUser,
      ...updatedUser,
      settings: {
        ...(previousUser?.settings || {}),
        ...(updatedUser?.settings || {}),
      },
    }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        register,
        login,
        logout,
        updateUser,
        applyAppPreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
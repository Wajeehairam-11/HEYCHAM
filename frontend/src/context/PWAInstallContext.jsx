import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { Download, X, Share, Smartphone } from "lucide-react";
import "./PWAInstall.css";

import API from "../services/api";

const PWAInstallContext = createContext(null);

const SEEN_KEY = "heycham-install-prompt-seen";
const INSTALLED_KEY = "heycham-app-installed";

function isAppInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    localStorage.getItem(INSTALLED_KEY) === "true"
  );
}

function PWAInstallModal({
  onClose,
  onInstall,
  canInstall,
  isIOS,
  installing,
}) {
  return (
    <div className="pwa-overlay">
      <div className="pwa-modal">

        <button
          className="pwa-close"
          onClick={onClose}
          aria-label="Close install popup"
        >
          <X size={19} />
        </button>

        <div className="pwa-icon">
          <Smartphone size={32} />
        </div>

        <span className="pwa-eyebrow">
          YOUR SPACE, ONE TAP AWAY
        </span>

        <h2>Take HEYCHAM Everywhere!</h2>

        <p className="pwa-description">
          Install HEYCHAM for a smoother, app-like experience.
          Stay connected with your people anytime.
        </p>

        {isIOS ? (
          <>
            <div className="pwa-ios-guide">
              <div>
                <Share size={19} />
                <span>
                  1. Open your browser's Share menu.
                </span>
              </div>

              <div>
                <Download size={19} />
                <span>
                  2. Select "Add to Home Screen".
                </span>
              </div>

              <div>
                <Smartphone size={19} />
                <span>
                  3. Tap Add to finish.
                </span>
              </div>
            </div>

            <button
              className="pwa-install-primary"
              onClick={onClose}
            >
              Continue to Install
            </button>
          </>
        ) : (
          <>
            <button
              className="pwa-install-primary"
              onClick={onInstall}
              disabled={installing || !canInstall}
            >
              <Download size={19} />

              {installing ? "Installing..." : "Install Now"}
            </button>

            {!canInstall && (
              <p className="pwa-unavailable">
                Installation is not available in this browser.
                Try Chrome or Edge.
              </p>
            )}
          </>
        )}

        <button
          className="pwa-later"
          onClick={onClose}
        >
          Maybe Later
        </button>

        <small className="pwa-footer">
          Made with love by HEYCHAM
        </small>

      </div>
    </div>
  );
}

export function PWAInstallProvider({ children }) {
  const location = useLocation();

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(isAppInstalled);
  const [showModal, setShowModal] = useState(false);
  const [promptSeen, setPromptSeen] = useState(
    () => localStorage.getItem(SEEN_KEY) === "true"
  );
  const [installing, setInstalling] = useState(false);

  const isIOS =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const isAuthPage =
    location.pathname === "/login" ||
    location.pathname === "/register";

  const isHomePage = location.pathname === "/";

  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleInstalled = async () => {
  localStorage.setItem(INSTALLED_KEY, "true");
  localStorage.setItem(SEEN_KEY, "true");

  setInstalled(true);
  setShowModal(false);
  setDeferredPrompt(null);

  try {
    let visitorId = localStorage.getItem("heycham_visitor_id");

    if (!visitorId) {
      visitorId = crypto.randomUUID();

      localStorage.setItem(
        "heycham_visitor_id",
        visitorId
      );
    }

    await API.post("/admin-events/app-installed", {
      visitorId,
    });

    console.log("HEYCHAM installation tracked successfully.");
  } catch (error) {
    console.error(
      "HEYCHAM installation tracking failed:",
      error.message
    );
  }
};

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  // First-visit popup on Login or Register
  useEffect(() => {
    if (
      isAuthPage &&
      !installed &&
      !promptSeen
    ) {
      const timer = setTimeout(() => {
        setShowModal(true);
        setPromptSeen(true);
        localStorage.setItem(SEEN_KEY, "true");
      }, 700);

      return () => clearTimeout(timer);
    }

    if (installed) {
      setShowModal(false);
    }
  }, [isAuthPage, installed, promptSeen]);

  const closeModal = useCallback(() => {
    setShowModal(false);
    setPromptSeen(true);
    localStorage.setItem(SEEN_KEY, "true");
  }, []);

  const installApp = useCallback(async () => {
    if (!deferredPrompt) {
      if (isIOS) {
        setShowModal(true);
      }
      return;
    }

    try {
      setInstalling(true);

      await deferredPrompt.prompt();

      const choice = await deferredPrompt.userChoice;

      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }

      setShowModal(false);
    } catch (error) {
      console.error("HEYCHAM installation error:", error);
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, isIOS]);

  const openInstallModal = useCallback(() => {
    setShowModal(true);
  }, []);

  const showHomeInstallButton =
    isHomePage &&
    !installed &&
    promptSeen;

  return (
    <PWAInstallContext.Provider
      value={{
        installed,
        showHomeInstallButton,
        openInstallModal,
      }}
    >
      {children}

      {showModal && !installed && (
        <PWAInstallModal
          onClose={closeModal}
          onInstall={installApp}
          canInstall={Boolean(deferredPrompt)}
          isIOS={isIOS}
          installing={installing}
        />
      )}
    </PWAInstallContext.Provider>
  );
}

export function usePWAInstall() {
  const context = useContext(PWAInstallContext);

  if (!context) {
    throw new Error(
      "usePWAInstall must be used inside PWAInstallProvider"
    );
  }

  return context;
}
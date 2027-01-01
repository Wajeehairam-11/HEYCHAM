import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { useLocation } from "react-router-dom";

import {
  Download,
  X,
  Share,
  Smartphone,
  MoreVertical,
} from "lucide-react";

import "./PWAInstall.css";

import API from "../services/api";

const PWAInstallContext = createContext(null);

const SEEN_KEY = "heycham-install-prompt-seen";
const INSTALLED_KEY = "heycham-app-installed";

function isAppInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function getDeviceInfo() {
  const ua = navigator.userAgent;

  const isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1);

  const isAndroid = /android/i.test(ua);

  const isSamsungBrowser =
    /SamsungBrowser/i.test(ua);

  const isChrome =
    /Chrome/i.test(ua) &&
    !/Edg|OPR|SamsungBrowser/i.test(ua);

  const isEdge = /Edg/i.test(ua);

  return {
    isIOS,
    isAndroid,
    isSamsungBrowser,
    isChrome,
    isEdge,
  };
}

function PWAInstallModal({
  onClose,
  onInstall,
  canInstall,
  device,
  installing,
  installError,
}) {
  const {
    isIOS,
    isAndroid,
    isSamsungBrowser,
  } = device;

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

        {canInstall ? (
          <button
            className="pwa-install-primary"
            onClick={onInstall}
            disabled={installing}
          >
            <Download size={19} />

            {installing
              ? "Installing..."
              : "Install HEYCHAM"}
          </button>
        ) : isIOS ? (
          <div className="pwa-ios-guide">

            <div>
              <Share size={19} />

              <span>
                1. Open the browser Share menu.
              </span>
            </div>

            <div>
              <Download size={19} />

              <span>
                2. Choose Add to Home Screen.
              </span>
            </div>

            <div>
              <Smartphone size={19} />

              <span>
                3. Tap Add to install HEYCHAM.
              </span>
            </div>

          </div>
        ) : (
          <div className="pwa-ios-guide">

            {isSamsungBrowser ? (
              <>
                <div>
                  <MoreVertical size={19} />
                  <span>
                    1. Open the browser menu.
                  </span>
                </div>

                <div>
                  <Download size={19} />
                  <span>
                    2. Select Add page to.
                  </span>
                </div>

                <div>
                  <Smartphone size={19} />
                  <span>
                    3. Select Home screen.
                  </span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <MoreVertical size={19} />
                  <span>
                    1. Open your browser menu.
                  </span>
                </div>

                <div>
                  <Download size={19} />
                  <span>
                    2. Look for Install app or Add to Home screen.
                  </span>
                </div>

                <div>
                  <Smartphone size={19} />
                  <span>
                    3. Follow the installation confirmation.
                  </span>
                </div>
              </>
            )}

          </div>
        )}

        {installError && (
          <p className="pwa-unavailable">
            {installError}
          </p>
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

  const [installError, setInstallError] = useState("");

  const device = getDeviceInfo();

  const {
    isIOS,
    isAndroid,
  } = device;

  const isAuthPage =
    location.pathname === "/login" ||
    location.pathname === "/register";

  const isHomePage = location.pathname === "/";

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(display-mode: standalone)"
    );

    const handleDisplayChange = () => {
      if (isAppInstalled()) {
        setInstalled(true);
        setShowModal(false);
      }
    };

    mediaQuery.addEventListener(
      "change",
      handleDisplayChange
    );

    const handleBeforeInstall = (event) => {
      event.preventDefault();

      setDeferredPrompt(event);
      setInstallError("");
    };

    const handleInstalled = async () => {
      localStorage.setItem(INSTALLED_KEY, "true");
      localStorage.setItem(SEEN_KEY, "true");

      setInstalled(true);
      setShowModal(false);
      setDeferredPrompt(null);

      try {
        let visitorId = localStorage.getItem(
          "heycham_visitor_id"
        );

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

        console.log(
          "HEYCHAM installation tracked successfully."
        );
      } catch (error) {
        console.error(
          "HEYCHAM installation tracking failed:",
          error.message
        );
      }
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstall
    );

    window.addEventListener(
      "appinstalled",
      handleInstalled
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleDisplayChange
      );

      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstall
      );

      window.removeEventListener(
        "appinstalled",
        handleInstalled
      );
    };
  }, []);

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
  }, [
    isAuthPage,
    installed,
    promptSeen,
  ]);

  const closeModal = useCallback(() => {
    setShowModal(false);

    setPromptSeen(true);

    localStorage.setItem(SEEN_KEY, "true");
  }, []);

  const installApp = useCallback(async () => {
    if (!deferredPrompt) {
      setInstallError(
        "Use your browser's installation menu to install HEYCHAM."
      );

      return;
    }

    try {
      setInstalling(true);

      setInstallError("");

      await deferredPrompt.prompt();

      const choice = await deferredPrompt.userChoice;

      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setShowModal(false);
      } else {
        setInstallError(
          "Installation was cancelled. You can try again."
        );
      }
    } catch (error) {
      console.error(
        "HEYCHAM installation error:",
        error
      );

      setInstallError(
        "Unable to start installation. Please use your browser's install menu."
      );
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  const openInstallModal = useCallback(() => {
    setInstallError("");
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
          device={device}
          installing={installing}
          installError={installError}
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
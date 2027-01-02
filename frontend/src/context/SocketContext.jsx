import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(
    /\/api\/?$/,
    ""
  );

export function SocketProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const socketRef = useRef(null);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      return;
    }

    const token = localStorage.getItem("heycham_token");

    if (!token) return;

    const connection = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    socketRef.current = connection;
    setSocket(connection);

    const handleTokenRefresh = () => {
      const updatedToken = localStorage.getItem("heycham_token");

      if (!updatedToken || !socketRef.current) return;

      socketRef.current.auth = {
        token: updatedToken,
      };

      socketRef.current.disconnect();
      socketRef.current.connect();
    };

    window.addEventListener(
      "heycham-token-refreshed",
      handleTokenRefresh
    );

    connection.on("connect", () => {
      console.log("HEYCHAM global socket connected");
    });

    connection.on("connect_error", (error) => {
      console.error("Socket connection failed:", error.message);
    });

    return () => {
      window.removeEventListener(
        "heycham-token-refreshed",
        handleTokenRefresh
      );

      connection.disconnect();

      socketRef.current = null;
      setSocket(null);
    };
  }, [isAuthenticated]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
});

// PREVENT MULTIPLE SIMULTANEOUS REFRESH REQUESTS
let refreshPromise = null;

// ATTACH ACCESS TOKEN
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("heycham_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// AUTOMATIC ACCESS TOKEN REFRESH
API.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.skipAuthRefresh ||
      originalRequest.url?.includes("/auth/login") ||
      originalRequest.url?.includes("/auth/register") ||
      originalRequest.url?.includes("/auth/refresh") ||
      originalRequest.url?.includes("/auth/logout")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = API.post(
          "/auth/refresh",
          {},
          { skipAuthRefresh: true }
        )
          .then((response) => {
            const newToken = response.data.token;
            localStorage.setItem("heycham_token", newToken);
           window.dispatchEvent(new Event("heycham-token-refreshed"));
           
            return newToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newToken = await refreshPromise;

      originalRequest.headers.Authorization = `Bearer ${newToken}`;

      return API(originalRequest);
    } catch (refreshError) {
      localStorage.removeItem("heycham_token");
      return Promise.reject(refreshError);
    }
  }
);

export default API;
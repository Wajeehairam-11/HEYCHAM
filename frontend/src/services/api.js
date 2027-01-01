import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

// Automatically attach JWT token to protected API requests
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("heycham_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Let the browser set the correct multipart boundary for FormData
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default API;
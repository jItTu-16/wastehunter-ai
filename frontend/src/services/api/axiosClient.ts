import axios from "axios";

export const TOKEN_KEY = "waste-hunter-token";

// Default to the local FastAPI server so the app works without any .env file.
// Override with VITE_API_BASE_URL in production.
const baseURL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export const API_BASE_URL = baseURL;

const axiosClient = axios.create({
  baseURL,
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      if (location.pathname !== "/login") location.assign("/login?expired=1");
    }
    return Promise.reject(error);
  },
);

export default axiosClient;

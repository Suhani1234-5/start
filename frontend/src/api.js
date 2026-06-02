import axios from "axios";
import { authStore } from "./store/authStore";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000/api",
  withCredentials: true
});

api.interceptors.request.use((config) => {
  const { token, workspaceId } = authStore.getState();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (workspaceId) config.headers["x-workspace-id"] = workspaceId;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const { data } = await api.post("/auth/refresh");
        authStore.getState().setAuth(data.data.user, data.data.accessToken);
        return api(original);
      } catch {
        authStore.getState().clearAuth();
      }
    }
    throw error;
  }
);

export default api;

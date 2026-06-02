import { create } from "zustand";

const stored = JSON.parse(localStorage.getItem("startupops-auth") || "{}");

export const authStore = create((set) => ({
  user: stored.user || null,
  token: stored.token || null,
  workspaceId: stored.workspaceId || null,
  setAuth: (user, token) =>
    set((state) => {
      const next = { ...state, user, token };
      localStorage.setItem("startupops-auth", JSON.stringify(next));
      return next;
    }),
  setWorkspace: (workspaceId) =>
    set((state) => {
      const next = { ...state, workspaceId };
      localStorage.setItem("startupops-auth", JSON.stringify(next));
      return next;
    }),
  clearAuth: () =>
    set(() => {
      localStorage.removeItem("startupops-auth");
      return { user: null, token: null, workspaceId: null };
    })
}));

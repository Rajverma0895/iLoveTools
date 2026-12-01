"use client";

import { create } from "zustand";
import {
  DEFAULT_PREFERENCES,
  addHistoryEntry,
  addRecentSearch,
  clearAllWorkspaceData,
  clearHistoryStore,
  clearRecentSearchesStore,
  getAllFavorites,
  getRecentHistory,
  getRecentSearches,
  loadPreferences,
  savePreferences,
  setFavoriteTool,
  type HistoryRecord,
  type UserPreferences,
} from "@/lib/storage/db";
import {
  computeNextQuickToggleTheme,
  getSystemTheme,
  readStoredTheme,
  setThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme/theme-controller";

export type ToastVariant = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface WorkspaceState {
  hydrated: boolean;
  themePreference: ThemePreference;
  systemTheme: ResolvedTheme;
  preferences: UserPreferences;
  favorites: string[];
  history: HistoryRecord[];
  recentSearches: string[];
  commandPaletteOpen: boolean;
  privacyModalOpen: boolean;
  mobileNavOpen: boolean;
  pendingFiles: File[];
  pendingText: string;
  politeAnnouncement: string;
  assertiveAnnouncement: string;
  toasts: ToastItem[];

  hydrate: () => Promise<void>;
  setTheme: (pref: ThemePreference) => void;
  toggleThemeQuick: () => void;
  syncSystemTheme: (system: ResolvedTheme) => void;
  syncStoredThemeFromEvent: () => void;

  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
  toggleSidebar: () => void;

  toggleFavorite: (toolId: string) => Promise<void>;
  recordToolUsage: (toolId: string, summary?: string, fileCount?: number) => Promise<void>;
  clearHistory: () => Promise<void>;

  saveSearchQuery: (query: string) => Promise<void>;
  clearRecentSearches: () => Promise<void>;

  clearAllLocalData: () => Promise<void>;

  setCommandPaletteOpen: (open: boolean) => void;
  setPrivacyModalOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;

  stageDropPayload: (files: File[], text?: string) => void;
  clearDropPayload: () => void;

  announce: (message: string, priority?: "polite" | "assertive") => void;
  notify: (message: string, variant?: ToastVariant) => void;
  dismissToast: (id: string) => void;
}

let toastCounter = 0;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  hydrated: false,
  themePreference: "system",
  systemTheme: "light",
  preferences: DEFAULT_PREFERENCES,
  favorites: [],
  history: [],
  recentSearches: [],
  commandPaletteOpen: false,
  privacyModalOpen: false,
  mobileNavOpen: false,
  pendingFiles: [],
  pendingText: "",
  politeAnnouncement: "",
  assertiveAnnouncement: "",
  toasts: [],

  hydrate: async () => {
    if (get().hydrated) return;
    const themePreference = readStoredTheme();
    const systemTheme = getSystemTheme();
    const preferences = loadPreferences();

    const [favorites, history, recentSearches] = await Promise.all([
      getAllFavorites().catch(() => []),
      getRecentHistory().catch(() => []),
      getRecentSearches().catch(() => []),
    ]);

    set({
      hydrated: true,
      themePreference,
      systemTheme,
      preferences,
      favorites,
      history,
      recentSearches,
    });
  },

  setTheme: (pref) => {
    const applied = setThemePreference(pref);
    set({ themePreference: applied });
  },

  toggleThemeQuick: () => {
    const { themePreference, systemTheme } = get();
    const next = computeNextQuickToggleTheme(themePreference, systemTheme);
    setThemePreference(next);
    set({ themePreference: next });
  },

  syncSystemTheme: (systemTheme) => {
    set({ systemTheme });
  },

  syncStoredThemeFromEvent: () => {
    const pref = readStoredTheme();
    setThemePreference(pref);
    set({ themePreference: pref });
  },

  updatePreferences: (patch) => {
    const next = { ...get().preferences, ...patch };
    savePreferences(next);
    set({ preferences: next });
  },

  resetPreferences: () => {
    savePreferences(DEFAULT_PREFERENCES);
    setThemePreference("system");
    set({
      preferences: DEFAULT_PREFERENCES,
      themePreference: "system",
    });
  },

  toggleSidebar: () => {
    const nextCollapsed = !get().preferences.sidebarCollapsed;
    const next = { ...get().preferences, sidebarCollapsed: nextCollapsed };
    savePreferences(next);
    set({ preferences: next });
  },

  toggleFavorite: async (toolId) => {
    const current = get().favorites;
    const exists = current.includes(toolId);
    const updated = exists ? current.filter((id) => id !== toolId) : [toolId, ...current];
    set({ favorites: updated });
    await setFavoriteTool(toolId, !exists);
    get().notify(exists ? "Removed from favorites" : "Added to favorites", "info");
  },

  recordToolUsage: async (toolId, summary, fileCount) => {
    if (!get().preferences.trackHistory) return;
    const entry = { toolId, usedAt: Date.now(), summary, fileCount };
    await addHistoryEntry(entry);
    const history = await getRecentHistory().catch(() => get().history);
    set({ history });
  },

  clearHistory: async () => {
    await clearHistoryStore();
    set({ history: [] });
    get().notify("Recent tool history cleared", "info");
  },

  saveSearchQuery: async (query) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    await addRecentSearch(trimmed);
    const recentSearches = await getRecentSearches().catch(() => get().recentSearches);
    set({ recentSearches });
  },

  clearRecentSearches: async () => {
    await clearRecentSearchesStore();
    set({ recentSearches: [] });
  },

  clearAllLocalData: async () => {
    await clearAllWorkspaceData();
    setThemePreference("system");
    set({
      favorites: [],
      history: [],
      recentSearches: [],
      preferences: DEFAULT_PREFERENCES,
      themePreference: "system",
      pendingFiles: [],
      pendingText: "",
    });
    get().notify("All local workspace data cleared", "success");
  },

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setPrivacyModalOpen: (open) => set({ privacyModalOpen: open }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

  stageDropPayload: (files, text = "") => set({ pendingFiles: files, pendingText: text }),
  clearDropPayload: () => set({ pendingFiles: [], pendingText: "" }),

  announce: (message, priority = "polite") => {
    if (priority === "assertive") {
      set({ assertiveAnnouncement: "" });
      queueMicrotask(() => set({ assertiveAnnouncement: message }));
    } else {
      set({ politeAnnouncement: "" });
      queueMicrotask(() => set({ politeAnnouncement: message }));
    }
  },

  notify: (message, variant = "info") => {
    toastCounter += 1;
    const id = `toast-${toastCounter}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, variant }],
    }));
    get().announce(message, variant === "error" ? "assertive" : "polite");
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, 3600);
    }
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

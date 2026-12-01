export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "nexus-color-scheme";

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function readStoredTheme(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
    return "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(pref: ThemePreference, systemTheme: ResolvedTheme): ResolvedTheme {
  return pref === "system" ? systemTheme : pref;
}

export function applyThemeMeta(pref: ThemePreference): void {
  if (typeof document === "undefined") return;
  const content = pref === "system" ? "light dark" : pref;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", content);
}

export function setThemePreference(pref: ThemePreference): ThemePreference {
  if (typeof window !== "undefined") {
    try {
      if (pref === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage access errors in restricted modes; still apply to current page.
    }
  }
  applyThemeMeta(pref);
  return pref;
}

/**
 * Two-state quick toggle behavior:
 * Picks the opposite of the currently rendered theme, and removes the stored override
 * whenever that target matches the OS preference so the user returns to "system".
 */
export function computeNextQuickToggleTheme(
  currentPreference: ThemePreference,
  systemTheme: ResolvedTheme,
): ThemePreference {
  const rendered = resolveTheme(currentPreference, systemTheme);
  const target: ResolvedTheme = rendered === "dark" ? "light" : "dark";
  return target === systemTheme ? "system" : target;
}

/**
 * Synchronous inline script injected in <head> to create/update a single
 * <meta name="color-scheme"> before first paint without React 19 head duplication.
 */
export const THEME_FOUC_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem("${THEME_STORAGE_KEY}");var c=(v==="light"||v==="dark")?v:"light dark";var m=document.querySelector('meta[name="color-scheme"]');if(!m){m=document.createElement("meta");m.name="color-scheme";document.head.appendChild(m);}m.setAttribute("content",c);}catch(e){}})();`;

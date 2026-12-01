"use client";

import * as React from "react";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { THEME_STORAGE_KEY } from "@/lib/theme/theme-controller";

export function WorkspaceHydrator() {
  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const syncSystemTheme = useWorkspaceStore((s) => s.syncSystemTheme);
  const syncStoredThemeFromEvent = useWorkspaceStore((s) => s.syncStoredThemeFromEvent);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);

  React.useEffect(() => {
    void hydrate();

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    syncSystemTheme(mql.matches ? "dark" : "light");

    const onMediaChange = (e: MediaQueryListEvent) => {
      syncSystemTheme(e.matches ? "dark" : "light");
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY || e.key === null) {
        syncStoredThemeFromEvent();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const isModK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (isModK) {
        e.preventDefault();
        const open = useWorkspaceStore.getState().commandPaletteOpen;
        setCommandPaletteOpen(!open);
        return;
      }

      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        const isEditable =
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          target?.isContentEditable ||
          Boolean(target?.closest(".cm-editor"));
        if (!isEditable) {
          e.preventDefault();
          setCommandPaletteOpen(true);
        }
      }
    };

    const onGlobalDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes("Files")) {
        e.preventDefault();
      }
    };

    const onGlobalDrop = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes("Files")) {
        e.preventDefault();
      }
    };

    mql.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("dragover", onGlobalDragOver);
    window.addEventListener("drop", onGlobalDrop);

    return () => {
      mql.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("dragover", onGlobalDragOver);
      window.removeEventListener("drop", onGlobalDrop);
    };
  }, [hydrate, setCommandPaletteOpen, syncStoredThemeFromEvent, syncSystemTheme]);

  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    const host = window.location.hostname;
    const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";

    // Prevent stale service worker caches across localhost dev/rebuild restarts
    if (process.env.NODE_ENV !== "production" || isLocalHost) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nexus-")).map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is progressive enhancement.
    });
  }, []);

  return null;
}

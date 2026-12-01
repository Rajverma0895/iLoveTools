"use client";

import Link from "next/link";
import { Menu, Moon, Search, Settings, ShieldCheck, Sun } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { resolveTheme } from "@/lib/theme/theme-controller";

export function Header() {
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const setPrivacyModalOpen = useWorkspaceStore((s) => s.setPrivacyModalOpen);
  const setMobileNavOpen = useWorkspaceStore((s) => s.setMobileNavOpen);
  const themePreference = useWorkspaceStore((s) => s.themePreference);
  const systemTheme = useWorkspaceStore((s) => s.systemTheme);
  const toggleThemeQuick = useWorkspaceStore((s) => s.toggleThemeQuick);

  const renderedTheme = resolveTheme(themePreference, systemTheme);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm md:px-6">
      {/* Left: Mobile Drawer Button & Brand on Mobile */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] md:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight text-[var(--text-primary)] md:hidden"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent)] text-[11px] font-bold text-[var(--accent-fg)]">
            N
          </span>
          <span className="text-sm">{siteConfig.name}</span>
        </Link>

        {/* Quick Search Bar on Desktop */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden min-w-72 items-center justify-between gap-4 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-control)] hover:text-[var(--text-primary)] md:inline-flex"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span>Search tools, formats, or actions…</span>
          </span>
          <kbd
            aria-hidden="true"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]"
          >
            {siteConfig.shortcuts.search}
          </kbd>
        </button>
      </div>

      {/* Right Utility Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Search tools and commands"
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] md:hidden"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setPrivacyModalOpen(true)}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--success)] transition-opacity hover:opacity-90"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Local</span>
        </button>

        <button
          type="button"
          onClick={toggleThemeQuick}
          aria-label={
            renderedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          {renderedTheme === "dark" ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <Link
          href="/settings"
          aria-label="Workspace settings"
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}

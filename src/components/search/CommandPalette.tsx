"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Command,
  Heart,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Workflow,
  X,
} from "lucide-react";
import { NativeDialog } from "@/components/ui/NativeDialog";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { CATEGORIES } from "@/config/categories";
import { searchTools, getCategoryName } from "@/features/search/search-tools";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { resolveTheme } from "@/lib/theme/theme-controller";
import type { ToolCategoryId } from "@/types/tools";

interface CommandAction {
  id: string;
  label: string;
  subtitle: string;
  run: () => void;
  icon: "theme" | "favorites" | "recent" | "workflows" | "settings" | "privacy";
}

export function CommandPalette() {
  const router = useRouter();
  const open = useWorkspaceStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const favorites = useWorkspaceStore((s) => s.favorites);
  const history = useWorkspaceStore((s) => s.history);
  const recentSearches = useWorkspaceStore((s) => s.recentSearches);
  const saveSearchQuery = useWorkspaceStore((s) => s.saveSearchQuery);
  const themePreference = useWorkspaceStore((s) => s.themePreference);
  const systemTheme = useWorkspaceStore((s) => s.systemTheme);
  const toggleThemeQuick = useWorkspaceStore((s) => s.toggleThemeQuick);
  const announce = useWorkspaceStore((s) => s.announce);

  const [query, setQuery] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState<ToolCategoryId | "all">("all");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const recentIds = React.useMemo(
    () => Array.from(new Set(history.map((h) => h.toolId))),
    [history],
  );

  const matchedTools = React.useMemo(
    () =>
      searchTools({
        query,
        category: selectedCategory,
        favorites,
        recentIds,
        limit: 18,
      }),
    [favorites, query, recentIds, selectedCategory],
  );

  const renderedTheme = resolveTheme(themePreference, systemTheme);

  const actions = React.useMemo<CommandAction[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandAction[] = [
      {
        id: "action-toggle-theme",
        label: renderedTheme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme",
        subtitle: "Workspace command · Updates theme immediately",
        icon: "theme",
        run: () => {
          toggleThemeQuick();
          setOpen(false);
        },
      },
      {
        id: "action-open-workflows",
        label: "Open Workflow Builder",
        subtitle: "Workspace · Chain multiple utilities",
        icon: "workflows",
        run: () => {
          setOpen(false);
          router.push("/workflows");
        },
      },
      {
        id: "action-open-favorites",
        label: "Open Favorites",
        subtitle: `${favorites.length} pinned tools`,
        icon: "favorites",
        run: () => {
          setOpen(false);
          router.push("/favorites");
        },
      },
      {
        id: "action-open-recent",
        label: "Open Recent Tools",
        subtitle: "Workspace history",
        icon: "recent",
        run: () => {
          setOpen(false);
          router.push("/recent");
        },
      },
      {
        id: "action-open-settings",
        label: "Open Settings",
        subtitle: "Preferences, theme & local storage",
        icon: "settings",
        run: () => {
          setOpen(false);
          router.push("/settings");
        },
      },
      {
        id: "action-open-privacy",
        label: "Open Privacy & Diagnostics",
        subtitle: "Local execution guarantees",
        icon: "privacy",
        run: () => {
          setOpen(false);
          router.push("/privacy");
        },
      },
    ];
    if (!q) return list.slice(0, 3);
    return list.filter(
      (a) =>
        a.label.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q),
    );
  }, [favorites.length, query, renderedTheme, router, setOpen, toggleThemeQuick]);

  const totalItems = matchedTools.length + actions.length;

  const closePalette = React.useCallback(() => {
    setOpen(false);
    setQuery("");
    setSelectedCategory("all");
    setActiveIndex(0);
  }, [setOpen]);

  React.useEffect(() => {
    if (open) {
      queueMicrotask(() => inputRef.current?.focus());
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    if (query.trim()) {
      announce(`${matchedTools.length} tools and ${actions.length} commands found`, "polite");
    }
  }, [actions.length, announce, matchedTools.length, open, query]);

  const openTool = (slug: string) => {
    if (query.trim()) {
      void saveSearchQuery(query.trim());
    }
    closePalette();
    router.push(`/tools/${slug}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (totalItems === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex < matchedTools.length) {
        const tool = matchedTools[activeIndex];
        if (tool) openTool(tool.slug);
      } else {
        const act = actions[activeIndex - matchedTools.length];
        if (act) act.run();
      }
    }
  };

  const renderActionIcon = (icon: CommandAction["icon"]) => {
    switch (icon) {
      case "theme":
        return renderedTheme === "dark" ? (
          <Sun className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
        );
      case "favorites":
        return <Heart className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />;
      case "recent":
        return <Clock className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />;
      case "workflows":
        return <Workflow className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />;
      case "settings":
        return <Settings className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />;
      case "privacy":
        return <ShieldCheck className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />;
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={closePalette}
      title="Search Tools and Commands"
      hideHeader
      ariaLabel="Search tools and commands"
      className="w-[min(95dvw,44rem)]"
    >
      <div className="flex flex-col" onKeyDown={handleKeyDown}>
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <label htmlFor="nexus-command-input" className="visually-hidden">
            Search tools, formats, or workspace actions
          </label>
          <input
            ref={inputRef}
            id="nexus-command-input"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search tools, formats, or tasks (e.g. 'make image smaller', 'json', 'pdf')…"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="inline-flex min-h-7 min-w-7 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={closePalette}
            className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] px-4 py-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setActiveIndex(0);
            }}
            className={`shrink-0 rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors ${
              selectedCategory === "all"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setActiveIndex(0);
              }}
              className={`shrink-0 rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedCategory === cat.id
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat.shortName}
            </button>
          ))}
        </div>

        {/* Recent Searches when empty */}
        {!query && recentSearches.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Recent:
            </span>
            {recentSearches.slice(0, 5).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {term}
              </button>
            ))}
          </div>
        ) : null}

        {/* Results */}
        <div className="max-h-[54dvh] overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {matchedTools.length === 0 && actions.length === 0 ? (
            <div role="status" className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]">
              No matching tools or commands for &ldquo;{query}&rdquo;. Try searching by format (`pdf`, `json`, `csv`, `png`) or action (`compress`, `merge`, `hash`).
            </div>
          ) : null}

          {matchedTools.length > 0 ? (
            <div role="group" aria-labelledby="cmd-tools-heading" className="mb-2">
              <div
                id="cmd-tools-heading"
                role="presentation"
                className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                {query ? `Tools (${matchedTools.length})` : "Suggested Tools"}
              </div>
              {matchedTools.map((tool, index) => {
                const selected = index === activeIndex;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => openTool(tool.slug)}
                    className={`flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors ${
                      selected
                        ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                        <CategoryIcon category={tool.category} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{tool.name}</div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {tool.shortDescription}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] sm:inline-block">
                        {getCategoryName(tool.category)}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {actions.length > 0 ? (
            <div role="group" aria-labelledby="cmd-actions-heading">
              <div
                id="cmd-actions-heading"
                role="presentation"
                className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Workspace Commands
              </div>
              {actions.map((act, idx) => {
                const globalIndex = matchedTools.length + idx;
                const selected = globalIndex === activeIndex;
                return (
                  <button
                    key={act.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setActiveIndex(globalIndex)}
                    onClick={act.run}
                    className={`flex w-full items-center justify-between gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors ${
                      selected
                        ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                        {renderActionIcon(act.icon)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{act.label}</div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {act.subtitle}
                        </div>
                      </div>
                    </div>
                    <Command className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>100% browser-local workspace</span>
        </div>
      </div>
    </NativeDialog>
  );
}

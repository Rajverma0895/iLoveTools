"use client";

import * as React from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES } from "@/config/categories";
import { ToolCard } from "@/components/shared/ToolCard";
import { searchTools } from "@/features/search/search-tools";
import { TOOL_REGISTRY } from "@/tools/registry";
import type { ToolCategoryId } from "@/types/tools";

export default function ExplorePage() {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<ToolCategoryId | "all">("all");
  const [onlyBatch, setOnlyBatch] = React.useState(false);
  const [onlyOffline, setOnlyOffline] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<"recommended" | "az" | "category">("recommended");

  const results = React.useMemo(() => {
    let list = searchTools({
      query,
      category,
      limit: TOOL_REGISTRY.length,
    });
    if (onlyBatch) list = list.filter((t) => t.capabilities.batch);
    if (onlyOffline) list = list.filter((t) => t.capabilities.offline);

    if (sortBy === "az") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "category") {
      list = [...list].sort(
        (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
      );
    }
    return list;
  }, [category, onlyBatch, onlyOffline, query, sortBy]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Explore All Tools
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Browse {TOOL_REGISTRY.length} locally-run utilities across {CATEGORIES.length} categories.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="explore-search" className="visually-hidden">
              Filter tools by name, format, or keyword
            </label>
            <input
              id="explore-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools by name, format, or task…"
              className="min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] py-2 pr-9 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="explore-sort" className="visually-hidden">
              Sort tools
            </label>
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <select
                id="explore-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="min-h-10 rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="recommended">Recommended</option>
                <option value="az">Name (A–Z)</option>
                <option value="category">Category</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills + Capability Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium ${
                category === "all"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              All ({TOOL_REGISTRY.length})
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={category === cat.id}
                className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium ${
                  category === cat.id
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat.shortName}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={onlyBatch}
                onChange={(e) => setOnlyBatch(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>Batch only</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={onlyOffline}
                onChange={(e) => setOnlyOffline(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>100% Offline</span>
            </label>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="text-xs font-medium text-[var(--text-muted)]" aria-live="polite">
        Showing {results.length} of {TOOL_REGISTRY.length} tools
      </div>

      {results.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">No matching tools found.</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Try clearing one or more filters or searching with broader keywords.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}

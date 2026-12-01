"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Heart, Search, ShieldCheck, Workflow } from "lucide-react";
import { CATEGORIES } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/Button";
import { UniversalDropzone } from "@/components/file-upload/UniversalDropzone";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { ToolCard } from "@/components/shared/ToolCard";
import {
  getCategoryCounts,
  getFeaturedTools,
  getPopularDefaultTools,
  getToolById,
  TOOL_REGISTRY,
} from "@/tools/registry";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export function HomeWorkspace() {
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const favorites = useWorkspaceStore((s) => s.favorites);
  const history = useWorkspaceStore((s) => s.history);
  const clearHistory = useWorkspaceStore((s) => s.clearHistory);

  const categoryCounts = React.useMemo(() => getCategoryCounts(), []);
  const defaultTools = React.useMemo(() => getPopularDefaultTools(8), []);
  const featuredTools = React.useMemo(() => getFeaturedTools().slice(0, 6), []);

  const recentTools = React.useMemo(() => {
    const seen = new Set<string>();
    const resolved = [];
    for (const entry of history) {
      if (seen.has(entry.toolId)) continue;
      const tool = getToolById(entry.toolId);
      if (tool) {
        seen.add(entry.toolId);
        resolved.push(tool);
      }
      if (resolved.length >= 6) break;
    }
    return resolved;
  }, [history]);

  const favoriteTools = React.useMemo(
    () =>
      favorites
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .slice(0, 6),
    [favorites],
  );

  return (
    <div className="space-y-12">
      {/* Hero + Universal Dropzone */}
      <section className="grid items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
            <span>{siteConfig.name} · Privacy-first local workspace</span>
          </div>

          <div className="space-y-2.5">
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Everything you need. One workspace.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              A powerful collection of {TOOL_REGISTRY.length} tools for your files, data, creativity, and everyday work—running cleanly inside your browser.
            </p>
          </div>

          {/* Search trigger */}
          <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-left text-sm text-[var(--text-secondary)] shadow-[var(--shadow-subtle)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] sm:flex-1"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="truncate">Search tools, formats, or tasks…</span>
              </span>
              <kbd
                aria-hidden="true"
                className="hidden shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs sm:inline-block"
              >
                ⌘K
              </kbd>
            </button>

            <Link href="/workflows">
              <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                <Workflow className="h-4 w-4" aria-hidden="true" />
                <span>Workflows</span>
              </Button>
            </Link>
          </div>

          {/* Honest factual workspace metrics */}
          <dl className="grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Working Tools</dt>
              <dd className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                {TOOL_REGISTRY.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Categories</dt>
              <dd className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                {CATEGORIES.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Silent Uploads</dt>
              <dd className="font-mono text-lg font-semibold text-[var(--success)]">0</dd>
            </div>
          </dl>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <UniversalDropzone />
        </div>
      </section>

      {/* Recently Used & Favorites (only shown when user has local activity, or clean compact prompts) */}
      {(recentTools.length > 0 || favoriteTools.length > 0) ? (
        <section aria-labelledby="workspace-personal-heading" className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                id="workspace-personal-heading"
                className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
              >
                <Clock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Recently Used</span>
              </h2>
              <div className="flex items-center gap-3">
                {recentTools.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void clearHistory()}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Clear
                  </button>
                ) : null}
                <Link href="/recent" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                  View all
                </Link>
              </div>
            </div>
            {recentTools.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {recentTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} compact showCategory={false} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Tools you use will appear here locally for quick return.
              </p>
            )}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Heart className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Pinned Favorites</span>
              </h2>
              <Link href="/favorites" className="text-xs font-medium text-[var(--accent-text)] hover:underline">
                Manage
              </Link>
            </div>
            {favoriteTools.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {favoriteTools.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} compact showCategory={false} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Star any tool card to pin it to your sidebar and workspace.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* Essential / Quick Start Tools */}
      <section aria-labelledby="essential-tools-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="essential-tools-heading" className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Essential Utilities
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Default quick-launch tools ready to run offline in your browser.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent-text)] hover:underline"
          >
            <span>Explore all {TOOL_REGISTRY.length} tools</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {defaultTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {/* Categories Grid */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div>
          <h2 id="categories-heading" className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Browse by Category
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Explore dedicated toolkits organized across {CATEGORIES.length} specialized workspaces.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors duration-150 hover:border-[var(--border-control)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] group-hover:text-[var(--accent-text)]">
                    <CategoryIcon category={cat.id} className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                    {cat.name}
                  </h3>
                </div>
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)]">
                  {categoryCounts[cat.id] ?? 0}
                </span>
              </div>
              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {cat.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Utilities */}
      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="featured-heading" className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Featured Workspaces
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Rich specialized workspaces across creative, security, PDF, and media operations.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>
    </div>
  );
}

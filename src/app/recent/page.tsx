"use client";

import Link from "next/link";
import { Clock, Compass, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { getToolById } from "@/tools/registry";
import { getCategoryName } from "@/features/search/search-tools";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export default function RecentPage() {
  const history = useWorkspaceStore((s) => s.history);
  const clearHistory = useWorkspaceStore((s) => s.clearHistory);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Recent Tool History
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Stored strictly locally in your browser without file contents.
          </p>
        </div>
        {history.length > 0 ? (
          <Button variant="secondary" size="sm" onClick={() => void clearHistory()}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear history</span>
          </Button>
        ) : null}
      </div>

      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center">
          <Clock className="mb-3 h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            No recent activity
          </h2>
          <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Tools you open or run will appear here chronologically.
          </p>
          <Link href="/explore" className="mt-4">
            <Button variant="primary">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Browse tools</span>
            </Button>
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {history.map((item, idx) => {
            const tool = getToolById(item.toolId);
            if (!tool) return null;
            return (
              <li key={`${item.id ?? idx}-${item.usedAt}`}>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                      <CategoryIcon category={tool.category} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {tool.name}
                      </div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {getCategoryName(tool.category)}
                        {item.summary ? ` · ${item.summary}` : ""}
                      </div>
                    </div>
                  </div>
                  <time
                    dateTime={new Date(item.usedAt).toISOString()}
                    className="font-mono text-xs text-[var(--text-muted)]"
                  >
                    {new Date(item.usedAt).toLocaleString()}
                  </time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

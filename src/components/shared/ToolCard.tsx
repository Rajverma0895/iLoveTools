"use client";

import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { Badge } from "@/components/ui/Badge";
import { getCategoryName } from "@/features/search/search-tools";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolMetadata } from "@/types/tools";
import { cn } from "@/lib/utils/cn";

export interface ToolCardProps {
  tool: ToolMetadata;
  showCategory?: boolean;
  compact?: boolean;
  className?: string;
}

export function ToolCard({
  tool,
  showCategory = true,
  compact = false,
  className,
}: ToolCardProps) {
  const favorites = useWorkspaceStore((s) => s.favorites);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleFavorite);
  const isFavorite = favorites.includes(tool.id);

  return (
    <article
      className={cn(
        "tool-card-item group relative flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors duration-150 hover:border-[var(--border-control)]",
        compact ? "p-3" : "p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/tools/${tool.slug}`}
          className="flex min-w-0 flex-1 items-start gap-3 focus:outline-none"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] group-hover:text-[var(--accent-text)]">
            <CategoryIcon category={tool.category} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1.5">
              <h3
                className={cn(
                  "text-sm font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-text)]",
                  compact ? "truncate" : "line-clamp-2",
                )}
              >
                {tool.name}
              </h3>
              <ArrowUpRight
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
            </div>
            <p className={cn("mt-1 text-xs leading-relaxed text-[var(--text-secondary)]", compact ? "line-clamp-1" : "line-clamp-2")}>
              {tool.shortDescription}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => void toggleFavorite(tool.id)}
          aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
          aria-pressed={isFavorite}
          className="relative z-10 inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <Star
            className={cn("h-3.5 w-3.5", isFavorite ? "fill-amber-500 text-amber-500" : "")}
            aria-hidden="true"
          />
        </button>
      </div>

      {!compact ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {showCategory ? (
            <Badge tone="neutral">{getCategoryName(tool.category)}</Badge>
          ) : null}
          {tool.capabilities.batch ? <Badge tone="accent">Batch</Badge> : null}
          {tool.privacy.processing === "hybrid" ? (
            <Badge tone="warning">Hybrid</Badge>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

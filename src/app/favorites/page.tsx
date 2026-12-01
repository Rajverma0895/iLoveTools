"use client";

import Link from "next/link";
import { Heart, Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ToolCard } from "@/components/shared/ToolCard";
import { getToolById } from "@/tools/registry";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export default function FavoritesPage() {
  const favorites = useWorkspaceStore((s) => s.favorites);
  const tools = favorites
    .map((id) => getToolById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Favorite Tools
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Pinned locally in your browser&apos;s IndexedDB for quick access from the sidebar and search.
        </p>
      </div>

      {tools.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center">
          <Heart className="mb-3 h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            No favorites pinned yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Click the star icon on any tool card or inside a tool workspace to pin it here.
          </p>
          <Link href="/explore" className="mt-4">
            <Button variant="primary">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Explore tools</span>
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}

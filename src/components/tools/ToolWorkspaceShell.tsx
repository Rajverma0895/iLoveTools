"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, ShieldAlert, ShieldCheck, Star, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ToolCard } from "@/components/shared/ToolCard";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { getCategoryName } from "@/features/search/search-tools";
import { LAZY_TOOL_COMPONENTS } from "@/tools/registry/loaders";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolMetadata } from "@/types/tools";

export interface ToolWorkspaceShellProps {
  tool: ToolMetadata;
  relatedTools: ToolMetadata[];
}

function ActiveToolRenderer({
  tool,
  initialFiles,
  initialText,
}: {
  tool: ToolMetadata;
  initialFiles: File[];
  initialText: string;
}) {
  const Component = LAZY_TOOL_COMPONENTS[tool.id];
  if (!Component) {
    return (
      <p role="alert" className="text-sm text-[var(--danger)]">
        Tool workspace component is not registered for {tool.id}.
      </p>
    );
  }
  return (
    <Component
      tool={tool}
      initialFiles={initialFiles}
      initialText={initialText}
    />
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WorkspaceErrorBoundary extends React.Component<
  { toolName: string; children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { toolName: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Unexpected workspace error.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] p-5 text-sm text-[var(--danger)]"
        >
          <p className="font-semibold">
            {this.props.toolName} hit an unexpected error: {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Reset Tool Workspace
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ToolWorkspaceShell({ tool, relatedTools }: ToolWorkspaceShellProps) {
  const favorites = useWorkspaceStore((s) => s.favorites);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleFavorite);
  const recordToolUsage = useWorkspaceStore((s) => s.recordToolUsage);
  const clearDropPayload = useWorkspaceStore((s) => s.clearDropPayload);
  const setPrivacyModalOpen = useWorkspaceStore((s) => s.setPrivacyModalOpen);

  const isFavorite = favorites.includes(tool.id);

  // Capture any files/text staged from the Homepage Universal Dropzone once on mount
  const [stagedPayload] = React.useState<{ files: File[]; text: string }>(() => {
    const state = useWorkspaceStore.getState();
    return {
      files: state.pendingFiles,
      text: state.pendingText,
    };
  });

  React.useEffect(() => {
    if (stagedPayload.files.length > 0 || stagedPayload.text) {
      clearDropPayload();
    }
  }, [clearDropPayload, stagedPayload.files.length, stagedPayload.text]);

  React.useEffect(() => {
    void recordToolUsage(tool.id);
  }, [recordToolUsage, tool.id]);

  return (
    <div className="space-y-10">
      {/* Breadcrumb + Header */}
      <div className="space-y-4 border-b border-[var(--border-subtle)] pb-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <Link href="/" className="hover:text-[var(--text-primary)]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link href={`/categories/${tool.category}`} className="hover:text-[var(--text-primary)]">
            {getCategoryName(tool.category)}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-medium text-[var(--text-primary)]">{tool.name}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)]">
              <CategoryIcon category={tool.category} className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                {tool.name}
              </h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                {tool.shortDescription}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="inline-flex items-center"
            >
              {tool.privacy.processing === "local" ? (
                <Badge tone="success">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Local Processing</span>
                </Badge>
              ) : (
                <Badge tone="warning">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hybrid Processing</span>
                </Badge>
              )}
            </button>

            {tool.capabilities.offline ? (
              <Badge tone="neutral">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                <span>Offline Ready</span>
              </Badge>
            ) : null}

            <button
              type="button"
              onClick={() => void toggleFavorite(tool.id)}
              aria-pressed={isFavorite}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <Star
                className={`h-3.5 w-3.5 ${isFavorite ? "fill-amber-500 text-amber-500" : "text-[var(--text-muted)]"}`}
                aria-hidden="true"
              />
              <span>{isFavorite ? "Favorited" : "Favorite"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Interactive Tool Workspace */}
      <section aria-label={`${tool.name} interactive workspace`}>
        <WorkspaceErrorBoundary toolName={tool.name}>
          <React.Suspense
            fallback={
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <div className="h-5 w-48 animate-pulse rounded bg-[var(--bg-subtle)]" />
                <div className="h-44 animate-pulse rounded bg-[var(--bg-subtle)]" />
              </div>
            }
          >
            <ActiveToolRenderer
              tool={tool}
              initialFiles={stagedPayload.files}
              initialText={stagedPayload.text}
            />
          </React.Suspense>
        </WorkspaceErrorBoundary>
      </section>

      {/* Honest Documentation, Privacy & Limitations */}
      <section
        aria-label="Tool documentation and frequently asked questions"
        className="grid gap-6 border-t border-[var(--border-subtle)] pt-8 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              How {tool.name} Works
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {tool.description}
            </p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              {tool.guide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Privacy &amp; Known Limitations
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {tool.privacy.description}
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              {tool.guide.limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {tool.guide.faqs.map((faq, i) => (
              <div key={i} className="p-4">
                <h3 className="text-sm font-medium text-[var(--text-primary)]">{faq.q}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Related Tools */}
      {relatedTools.length > 0 ? (
        <section aria-labelledby="related-tools-heading" className="space-y-4 border-t border-[var(--border-subtle)] pt-8">
          <h2 id="related-tools-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Related Tools
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {relatedTools.map((rel) => (
              <ToolCard key={rel.id} tool={rel} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

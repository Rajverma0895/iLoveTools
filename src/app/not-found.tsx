import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center py-20 text-center">
      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--text-muted)]">
        404 · Route Not Found
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
        This workspace route doesn&apos;t exist
      </h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        The tool or page may have moved, or the URL contains a typo. Try searching with Cmd/Ctrl+K or return to the dashboard.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button variant="primary">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Go Home</span>
          </Button>
        </Link>
        <Link href="/explore">
          <Button variant="secondary">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Explore Tools</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}

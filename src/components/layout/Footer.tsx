import Link from "next/link";
import { CATEGORIES } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { TOOL_REGISTRY } from "@/tools/registry";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-10 pb-24 md:px-8 md:pb-10">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
                N
              </span>
              <span>{siteConfig.name}</span>
            </Link>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {siteConfig.tagline} {TOOL_REGISTRY.length} locally-executed utilities across {CATEGORIES.length} categories.
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Zero telemetry scripts. Zero silent file uploads.
            </p>
          </div>

          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Workspace
            </h2>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/explore" className="hover:text-[var(--text-primary)]">All Tools</Link></li>
              <li><Link href="/workflows" className="hover:text-[var(--text-primary)]">Workflow Builder</Link></li>
              <li><Link href="/favorites" className="hover:text-[var(--text-primary)]">Favorites</Link></li>
              <li><Link href="/recent" className="hover:text-[var(--text-primary)]">Recent History</Link></li>
              <li><Link href="/settings" className="hover:text-[var(--text-primary)]">Settings</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Categories
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-[var(--text-secondary)] sm:grid-cols-3">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link href={`/categories/${cat.slug}`} className="hover:text-[var(--text-primary)]">
                    {cat.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)]">
          <p>{siteConfig.name} Workspace — Privacy-first browser utilities.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy &amp; Terms</Link>
            <Link href="/privacy#diagnostics" className="hover:text-[var(--text-primary)]">Browser Diagnostics</Link>
            <Link href="/sitemap.xml" className="hover:text-[var(--text-primary)]">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

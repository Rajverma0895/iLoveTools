"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock,
  Compass,
  Heart,
  Home,
  Search,
  Settings,
  ShieldCheck,
  Workflow,
  X,
} from "lucide-react";
import { CATEGORIES } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { getCategoryCounts } from "@/tools/registry";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { cn } from "@/lib/utils/cn";

export function MobileNav() {
  const pathname = usePathname();
  const open = useWorkspaceStore((s) => s.mobileNavOpen);
  const setOpen = useWorkspaceStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const favorites = useWorkspaceStore((s) => s.favorites);
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const categoryCounts = React.useMemo(() => getCategoryCounts(), []);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [open]);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Native Top-Layer Mobile Drawer */}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-label="Mobile navigation drawer"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setOpen(false);
        }}
        className="m-0 h-dvh max-h-none w-[min(82dvw,20rem)] max-w-none border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] open:flex open:flex-col"
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 font-semibold text-[var(--text-primary)]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
              N
            </span>
            <span>{siteConfig.name}</span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Drawer navigation" className="flex-1 space-y-5 overflow-y-auto p-3">
          <ul className="space-y-1">
            {[
              { href: "/", label: "Home", icon: Home },
              { href: "/explore", label: "Explore All Tools", icon: Compass },
              { href: "/recent", label: "Recent", icon: Clock },
              {
                href: "/favorites",
                label: `Favorites${favorites.length ? ` (${favorites.length})` : ""}`,
                icon: Heart,
              },
              { href: "/workflows", label: "Workflows", icon: Workflow },
              { href: "/privacy", label: "About & Privacy", icon: ShieldCheck },
              { href: "/settings", label: "Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-sm",
                      active
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div>
            <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Categories
            </div>
            <ul className="space-y-0.5">
              {CATEGORIES.map((cat) => {
                const href = `/categories/${cat.slug}`;
                const active = pathname === href;
                return (
                  <li key={cat.id}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-10 items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-sm",
                        active
                          ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <CategoryIcon category={cat.id} className="h-4 w-4 shrink-0" />
                        <span>{cat.shortName}</span>
                      </span>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {categoryCounts[cat.id] ?? 0}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </dialog>

      {/* Mobile Persistent Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm md:hidden"
      >
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
            pathname === "/" ? "font-semibold text-[var(--accent-text)]" : "text-[var(--text-secondary)]",
          )}
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Home</span>
        </Link>

        <Link
          href="/explore"
          aria-current={pathname.startsWith("/explore") ? "page" : undefined}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
            pathname.startsWith("/explore")
              ? "font-semibold text-[var(--accent-text)]"
              : "text-[var(--text-secondary)]",
          )}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>Explore</span>
        </Link>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Search tools"
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--accent-text)]"
        >
          <span className="flex h-7 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span>Search</span>
        </button>

        <Link
          href="/recent"
          aria-current={pathname.startsWith("/recent") ? "page" : undefined}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
            pathname.startsWith("/recent")
              ? "font-semibold text-[var(--accent-text)]"
              : "text-[var(--text-secondary)]",
          )}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span>Recent</span>
        </Link>

        <Link
          href="/workflows"
          aria-current={pathname.startsWith("/workflows") ? "page" : undefined}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]",
            pathname.startsWith("/workflows")
              ? "font-semibold text-[var(--accent-text)]"
              : "text-[var(--text-secondary)]",
          )}
        >
          <Workflow className="h-4 w-4" aria-hidden="true" />
          <span>Flows</span>
        </Link>
      </nav>
    </>
  );
}

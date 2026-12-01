"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock,
  Compass,
  Heart,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { CATEGORIES } from "@/config/categories";
import { siteConfig } from "@/config/site";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { getCategoryCounts, getToolById } from "@/tools/registry";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { cn } from "@/lib/utils/cn";

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useWorkspaceStore((s) => s.preferences.sidebarCollapsed);
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const favorites = useWorkspaceStore((s) => s.favorites);
  const categoryCounts = React.useMemo(() => getCategoryCounts(), []);

  const navLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/explore", label: "Explore Tools", icon: Compass },
    { href: "/recent", label: "Recent", icon: Clock },
    {
      href: "/favorites",
      label: "Favorites",
      icon: Heart,
      badge: favorites.length > 0 ? favorites.length : undefined,
    },
    { href: "/workflows", label: "Workflows", icon: Workflow },
  ];

  const isLinkActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside
      aria-label="Workspace sidebar"
      className={cn(
        "hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-150 md:sticky md:top-0 md:flex md:h-dvh",
        collapsed ? "w-16" : "w-64",
      )}
    >
      {/* Brand + Collapse */}
      <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-3">
        <Link
          href="/"
          className={cn(
            "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-1.5 py-1 font-semibold tracking-tight text-[var(--text-primary)]",
            collapsed && "justify-center px-0",
          )}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] text-xs font-bold text-[var(--accent-fg)]">
            N
          </span>
          {!collapsed ? <span className="text-sm">{siteConfig.name}</span> : null}
        </Link>

        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Search Trigger */}
      <div className="p-2.5">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label={collapsed ? "Search tools" : undefined}
          className={cn(
            "flex w-full items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-control)] hover:text-[var(--text-primary)]",
            collapsed && "justify-center px-0",
          )}
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!collapsed ? (
            <>
              <span className="flex-1 text-left">Search tools…</span>
              <kbd
                aria-hidden="true"
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]"
              >
                ⌘K
              </kbd>
            </>
          ) : null}
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav aria-label="Workspace navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4">
        <ul className="space-y-0.5">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = isLinkActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm transition-colors",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-[var(--accent)]"
                    />
                  ) : null}
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed ? (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge !== undefined ? (
                        <span className="rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {item.badge}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="visually-hidden">{item.label}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Pinned Favorites Quick List */}
        {!collapsed && favorites.length > 0 ? (
          <div>
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pinned
            </div>
            <ul className="space-y-0.5">
              {favorites.slice(0, 5).map((id) => {
                const tool = getToolById(id);
                if (!tool) return null;
                const active = pathname === `/tools/${tool.slug}`;
                return (
                  <li key={tool.id}>
                    <Link
                      href={`/tools/${tool.slug}`}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs transition-colors",
                        active
                          ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                      )}
                    >
                      <CategoryIcon category={tool.category} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{tool.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {/* Categories */}
        <div>
          {!collapsed ? (
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Categories
            </div>
          ) : null}
          <ul className="space-y-0.5">
            {CATEGORIES.map((cat) => {
              const href = `/categories/${cat.slug}`;
              const active = pathname === href;
              return (
                <li key={cat.id}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? cat.name : undefined}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm transition-colors",
                      collapsed && "justify-center px-0 py-2",
                      active
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-[var(--accent)]"
                      />
                    ) : null}
                    <CategoryIcon category={cat.id} className="h-4 w-4 shrink-0" />
                    {!collapsed ? (
                      <>
                        <span className="flex-1 truncate text-[13px]">{cat.shortName}</span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {categoryCounts[cat.id] ?? 0}
                        </span>
                      </>
                    ) : (
                      <span className="visually-hidden">{cat.name}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Bottom Settings & Privacy */}
      <div className="border-t border-[var(--border-subtle)] p-2.5">
        <ul className="space-y-0.5">
          {[
            { href: "/privacy", label: "About & Privacy", icon: ShieldCheck },
            { href: "/settings", label: "Settings", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = isLinkActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm transition-colors",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed ? (
                    <span>{item.label}</span>
                  ) : (
                    <span className="visually-hidden">{item.label}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}

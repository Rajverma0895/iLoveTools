import * as React from "react";
import { CommandPalette } from "@/components/search/CommandPalette";
import { PrivacyModal } from "@/components/shared/PrivacyModal";
import { LiveAnnouncer } from "@/components/ui/LiveAnnouncer";
import { ToastRegion } from "@/components/ui/ToastRegion";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
import { WorkspaceHydrator } from "./WorkspaceHydrator";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-2 text-sm font-medium text-[var(--accent-fg)] shadow"
      >
        Skip to main content
      </a>

      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
            {children}
          </div>
        </main>

        <Footer />
      </div>

      <MobileNav />
      <CommandPalette />
      <PrivacyModal />
      <LiveAnnouncer />
      <ToastRegion />
      <WorkspaceHydrator />
    </div>
  );
}

"use client";

import Link from "next/link";
import { ShieldCheck, Lock, HardDrive, WifiOff } from "lucide-react";
import { NativeDialog } from "@/components/ui/NativeDialog";
import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/config/site";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export function PrivacyModal() {
  const open = useWorkspaceStore((s) => s.privacyModalOpen);
  const setOpen = useWorkspaceStore((s) => s.setPrivacyModalOpen);

  return (
    <NativeDialog
      open={open}
      onClose={() => setOpen(false)}
      title="Local-First Privacy Architecture"
      description={`How ${siteConfig.name} processes your files and data.`}
    >
      <div className="space-y-4 p-5 text-sm leading-relaxed text-[var(--text-secondary)]">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Lock className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
              <span>Zero Silent Uploads</span>
            </div>
            <p className="text-xs">
              Files dropped into image, PDF, archive, data, developer, security, and media workspaces are read locally via browser APIs.
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <HardDrive className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Local IndexedDB State</span>
            </div>
            <p className="text-xs">
              Favorites, recent tool history, and saved workflows stay in your browser&apos;s IndexedDB and can be erased anytime in Settings.
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>No Third-Party Trackers</span>
            </div>
            <p className="text-xs">
              Zero advertising pixels, telemetry scripts, or behavioral analytics beacons are loaded anywhere in the workspace.
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <WifiOff className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
              <span>Honest Hybrid Disclosures</span>
            </div>
            <p className="text-xs">
              Any feature requiring network data (such as opt-in live ECB currency exchange rates) displays a Hybrid badge and triggers only when clicked.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <Link
            href="/privacy"
            onClick={() => setOpen(false)}
            className="text-sm font-medium text-[var(--accent-text)] hover:underline"
          >
            View full Privacy Policy &amp; Browser Diagnostics →
          </Link>
          <Button variant="primary" size="sm" onClick={() => setOpen(false)}>
            Got it
          </Button>
        </div>
      </div>
    </NativeDialog>
  );
}

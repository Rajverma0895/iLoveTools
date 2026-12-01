"use client";

import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export function LiveAnnouncer() {
  const polite = useWorkspaceStore((s) => s.politeAnnouncement);
  const assertive = useWorkspaceStore((s) => s.assertiveAnnouncement);

  return (
    <div className="visually-hidden">
      <div aria-live="polite" aria-atomic="true">
        {polite}
      </div>
      <div aria-live="assertive" aria-atomic="true">
        {assertive}
      </div>
    </div>
  );
}

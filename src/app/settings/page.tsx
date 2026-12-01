"use client";

import * as React from "react";
import { Monitor, Moon, RotateCcw, Sun, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { NativeDialog } from "@/components/ui/NativeDialog";
import { estimateWorkspaceUsageBytes } from "@/lib/storage/db";
import { formatBytes } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ThemePreference } from "@/lib/theme/theme-controller";

export default function SettingsPage() {
  const themePreference = useWorkspaceStore((s) => s.themePreference);
  const systemTheme = useWorkspaceStore((s) => s.systemTheme);
  const setTheme = useWorkspaceStore((s) => s.setTheme);
  const preferences = useWorkspaceStore((s) => s.preferences);
  const updatePreferences = useWorkspaceStore((s) => s.updatePreferences);
  const resetPreferences = useWorkspaceStore((s) => s.resetPreferences);
  const clearHistory = useWorkspaceStore((s) => s.clearHistory);
  const clearAllLocalData = useWorkspaceStore((s) => s.clearAllLocalData);
  const notify = useWorkspaceStore((s) => s.notify);

  const [usageBytes, setUsageBytes] = React.useState<number | null>(null);
  const [confirmEraseOpen, setConfirmEraseOpen] = React.useState(false);

  const refreshUsage = React.useCallback(async () => {
    const bytes = await estimateWorkspaceUsageBytes();
    setUsageBytes(bytes);
  }, []);

  React.useEffect(() => {
    let active = true;
    estimateWorkspaceUsageBytes()
      .then((bytes) => {
        if (active) setUsageBytes(bytes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    detail: string;
    icon: React.ReactNode;
  }> = [
    {
      value: "system",
      label: "System",
      detail: `Currently ${systemTheme}`,
      icon: <Monitor className="h-4 w-4" aria-hidden="true" />,
    },
    {
      value: "light",
      label: "Light",
      detail: "Clean bright surfaces",
      icon: <Sun className="h-4 w-4" aria-hidden="true" />,
    },
    {
      value: "dark",
      label: "Dark",
      detail: "Low-glare dark surfaces",
      icon: <Moon className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Workspace Settings
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Configure appearance, processing defaults, and local browser storage.
        </p>
      </div>

      {/* Theme */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Color theme">
            {themeOptions.map((opt) => {
              const selected = themePreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(opt.value)}
                  className={`flex items-center gap-3 rounded-[var(--radius-sm)] border p-3 text-left transition-colors ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-control)]"
                  }`}
                >
                  <span className={selected ? "text-[var(--accent-text)]" : ""}>{opt.icon}</span>
                  <span>
                    <span className="block text-sm font-medium text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                    <span className="block text-xs text-[var(--text-muted)]">{opt.detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Processing Defaults */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Processing Defaults
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="default-export-format"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Default Image Export Format
              </label>
              <select
                id="default-export-format"
                value={preferences.defaultExportFormat}
                onChange={(e) =>
                  updatePreferences({
                    defaultExportFormat: e.target.value as "png" | "jpg" | "webp",
                  })
                }
                className="mt-1.5 min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="webp">WebP (smallest balanced)</option>
                <option value="jpg">JPEG (universal photo)</option>
                <option value="png">PNG (lossless + alpha)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="default-pdf-size"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Default PDF Page Size
              </label>
              <select
                id="default-pdf-size"
                value={preferences.defaultPdfPageSize}
                onChange={(e) =>
                  updatePreferences({
                    defaultPdfPageSize: e.target.value as "a4" | "letter",
                  })
                }
                className="mt-1.5 min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">US Letter (8.5 × 11 in)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="default-quality"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Default Image Quality
              </label>
              <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
                {preferences.defaultImageQuality}%
              </span>
            </div>
            <input
              id="default-quality"
              type="range"
              min={10}
              max={100}
              step={1}
              value={preferences.defaultImageQuality}
              onChange={(e) =>
                updatePreferences({ defaultImageQuality: Number(e.target.value) })
              }
              className="mt-2 w-full"
            />
          </div>
        </CardContent>
      </Card>

      {/* Privacy & Local Storage */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Privacy &amp; Local Storage
          </h2>
          {usageBytes !== null ? (
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Estimated local usage: {formatBytes(usageBytes)}
            </span>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Record recent tool history
              </span>
              <span className="block text-xs text-[var(--text-secondary)]">
                Saves tool names and timestamps locally in IndexedDB. Uploaded file contents are never stored.
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.trackHistory}
              onChange={(e) => updatePreferences({ trackHistory: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await clearHistory();
                await refreshUsage();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Recent History</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                resetPreferences();
                notify("Preferences reset to defaults", "info");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Preferences</span>
            </Button>

            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmEraseOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Erase All Local Data</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts Reference */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Keyboard Shortcuts
          </h2>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {[
              { keys: "⌘K / Ctrl+K / /", desc: "Open universal search & command palette" },
              { keys: "⌘O / Ctrl+O", desc: "Open file picker from homepage dropzone" },
              { keys: "⌘V / Ctrl+V", desc: "Paste files or text into dropzone" },
              { keys: "Esc", desc: "Close open dialogs and command palette" },
            ].map((item) => (
              <li
                key={item.keys}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
              >
                <span className="text-xs text-[var(--text-secondary)]">{item.desc}</span>
                <kbd className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                  {item.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <NativeDialog
        open={confirmEraseOpen}
        onClose={() => setConfirmEraseOpen(false)}
        title="Erase all local workspace data?"
        description="This permanently removes your pinned favorites, recent tool history, recent searches, saved workflows, and stored preferences in this browser."
      >
        <div className="flex justify-end gap-2 p-5">
          <Button
            variant="secondary"
            autoFocus
            onClick={() => setConfirmEraseOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await clearAllLocalData();
              await refreshUsage();
              setConfirmEraseOpen(false);
            }}
          >
            Erase Everything
          </Button>
        </div>
      </NativeDialog>
    </div>
  );
}

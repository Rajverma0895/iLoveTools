"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ClipboardPaste,
  FileCheck2,
  FolderOpen,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import {
  inspectFile,
  recommendToolsForPastedText,
} from "@/features/file-detection/detect-file";
import { getToolById } from "@/tools/registry";
import { formatBytes } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { DetectedFileInfo } from "@/types/processing";
import { cn } from "@/lib/utils/cn";

export function UniversalDropzone() {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const stageDropPayload = useWorkspaceStore((s) => s.stageDropPayload);
  const notify = useWorkspaceStore((s) => s.notify);

  const [dragging, setDragging] = React.useState(false);
  const [inspecting, setInspecting] = React.useState(false);
  const [detectedFiles, setDetectedFiles] = React.useState<DetectedFileInfo[]>([]);
  const [pastedState, setPastedState] = React.useState<{
    text: string;
    label: string;
    toolIds: string[];
  } | null>(null);

  const handleFiles = React.useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setInspecting(true);
      setPastedState(null);
      try {
        const infos = await Promise.all(files.map((f) => inspectFile(f)));
        setDetectedFiles(infos);
      } catch {
        notify("Could not inspect one or more files.", "error");
      } finally {
        setInspecting(false);
      }
    },
    [notify],
  );

  const handlePasteAction = React.useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        notify("Clipboard is empty or contains non-text data.", "info");
        return;
      }
      const rec = recommendToolsForPastedText(text);
      setDetectedFiles([]);
      setPastedState({
        text,
        label: rec.detectedLabel,
        toolIds: rec.toolIds,
      });
    } catch {
      notify("Clipboard read permission denied. Paste with Cmd/Ctrl+V into any tool.", "info");
    }
  }, [notify]);

  React.useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (
        activeTag === "input" ||
        activeTag === "textarea" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        e.preventDefault();
        void handleFiles(files);
        return;
      }
      const text = e.clipboardData?.getData("text/plain");
      if (text && text.trim()) {
        const rec = recommendToolsForPastedText(text);
        setDetectedFiles([]);
        setPastedState({ text, label: rec.detectedLabel, toolIds: rec.toolIds });
      }
    };

    const onKeyOpen = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        inputRef.current?.click();
      }
    };

    window.addEventListener("paste", onGlobalPaste);
    window.addEventListener("keydown", onKeyOpen);
    return () => {
      window.removeEventListener("paste", onGlobalPaste);
      window.removeEventListener("keydown", onKeyOpen);
    };
  }, [handleFiles]);

  const launchToolWithPayload = (toolSlug: string) => {
    if (detectedFiles.length > 0) {
      stageDropPayload(
        detectedFiles.map((d) => d.file),
        "",
      );
    } else if (pastedState) {
      stageDropPayload([], pastedState.text);
    }
    router.push(`/tools/${toolSlug}`);
  };

  const primaryInfo = detectedFiles[0];
  const recommendedToolIds = React.useMemo(() => {
    if (primaryInfo) return primaryInfo.recommendedToolIds;
    if (pastedState) return pastedState.toolIds;
    return [];
  }, [pastedState, primaryInfo]);

  const recommendedTools = recommendedToolIds
    .map((id) => getToolById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <section
      aria-label="Universal dropzone and contextual file intelligence"
      className={cn(
        "rounded-[var(--radius-lg)] border transition-colors duration-150",
        dragging
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length > 0) {
          void handleFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        aria-label="Choose files to inspect locally"
        className="visually-hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {detectedFiles.length === 0 && !pastedState ? (
        <div className="flex flex-col items-center justify-center px-5 py-7 text-center sm:px-8 sm:py-9">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent-text)]">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {inspecting ? "Inspecting file signature locally…" : "Drop any file or paste content"}
          </h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            NEXUS inspects file magic bytes or syntax locally in your browser and immediately recommends the right tools—zero uploads.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => inputRef.current?.click()}
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              <span>Choose file(s)</span>
            </Button>
            <Button variant="secondary" size="md" onClick={() => void handlePasteAction()}>
              <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
              <span>Paste</span>
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            {["Images", "PDF", "JSON", "CSV", "ZIP", "SVG", "Audio", "Video"].map((kind) => (
              <span
                key={kind}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5"
              >
                {kind}
              </span>
            ))}
          </div>

          <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[var(--success)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inspected locally · nothing leaves your device</span>
          </div>
        </div>
      ) : (
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">
                  <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {primaryInfo
                      ? detectedFiles.length > 1
                        ? `${detectedFiles.length} files identified`
                        : primaryInfo.summary
                      : `Detected: ${pastedState?.label}`}
                  </span>
                </Badge>
                {primaryInfo?.dimensions ? (
                  <Badge tone="neutral">
                    {primaryInfo.dimensions.width} × {primaryInfo.dimensions.height} px
                  </Badge>
                ) : null}
              </div>

              {primaryInfo ? (
                <p className="mt-2 truncate text-sm font-medium text-[var(--text-primary)]">
                  {primaryInfo.name}{" "}
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    ({formatBytes(primaryInfo.size)} · {primaryInfo.detectedMime})
                  </span>
                </p>
              ) : (
                <p className="mt-2 line-clamp-1 font-mono text-xs text-[var(--text-secondary)]">
                  {pastedState?.text.slice(0, 120)}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setDetectedFiles([]);
                setPastedState(null);
              }}
              aria-label="Clear inspected payload"
              className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Recommended Actions</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {recommendedTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => launchToolWithPayload(tool.slug)}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryIcon category={tool.category} className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {tool.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-secondary)]">
                        {tool.shortDescription}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

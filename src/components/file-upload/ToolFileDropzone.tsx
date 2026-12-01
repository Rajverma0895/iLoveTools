"use client";

import * as React from "react";
import { FolderOpen, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

export interface ToolFileDropzoneProps {
  accept?: string;
  multiple?: boolean;
  label?: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  compact?: boolean;
  className?: string;
}

export function ToolFileDropzone({
  accept,
  multiple = false,
  label = "Drop file here or browse from device",
  hint = "Processed locally in your browser.",
  onFiles,
  compact = false,
  className,
}: ToolFileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const acceptFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    onFiles(multiple ? files : files.slice(0, 1));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        acceptFiles(e.dataTransfer.files);
      }}
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed text-center transition-colors duration-150",
        dragging
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border-control)] bg-[var(--bg-canvas)]",
        compact ? "px-4 py-4" : "px-6 py-8",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        aria-label={label}
        className="visually-hidden"
        onChange={(e) => {
          acceptFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <Upload className="mb-2 h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
      <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{hint}</p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={() => inputRef.current?.click()}
      >
        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{multiple ? "Choose files" : "Choose file"}</span>
      </Button>
    </div>
  );
}

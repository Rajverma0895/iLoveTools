import * as React from "react";
import { cn } from "@/lib/utils/cn";

type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  accent:
    "bg-[var(--accent-soft)] text-[var(--accent-text)] border-transparent",
  success:
    "bg-[var(--success-soft)] text-[var(--success)] border-transparent",
  warning:
    "bg-[var(--warning-soft)] text-[var(--warning)] border-transparent",
  danger:
    "bg-[var(--danger-soft)] text-[var(--danger)] border-transparent",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    />
  );
}

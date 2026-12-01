"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { Button, type ButtonProps } from "./Button";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";

export interface CopyButtonProps extends Omit<ButtonProps, "onClick"> {
  text: string;
  label?: string;
  copiedLabel?: string;
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  disabled,
  size = "sm",
  variant = "secondary",
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const notify = useWorkspaceStore((s) => s.notify);

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify("Copied to clipboard", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("Clipboard copy failed. Select and copy manually.", "error");
    }
  };

  return (
    <Button
      size={size}
      variant={variant}
      disabled={disabled || !text}
      onClick={handleCopy}
      {...props}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}

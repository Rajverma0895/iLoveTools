"use client";

import * as React from "react";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import { resolveTheme } from "@/lib/theme/theme-controller";

export type EditorLanguage = "json" | "xml" | "html" | "css" | "javascript" | "sql" | "markdown" | "plain";

export interface CodeEditorProps {
  value: string;
  onChange?: (val: string) => void;
  language?: EditorLanguage;
  readOnly?: boolean;
  height?: string;
  ariaLabel?: string;
  placeholder?: string;
}

type CodeMirrorModule = typeof import("@uiw/react-codemirror");
type Extension = import("@codemirror/state").Extension;

export function CodeEditor({
  value,
  onChange,
  language = "plain",
  readOnly = false,
  height = "340px",
  ariaLabel = "Code editor",
  placeholder,
}: CodeEditorProps) {
  const themePreference = useWorkspaceStore((s) => s.themePreference);
  const systemTheme = useWorkspaceStore((s) => s.systemTheme);
  const renderedTheme = resolveTheme(themePreference, systemTheme);

  const [cm, setCm] = React.useState<{
    Component: CodeMirrorModule["default"];
    extensions: Extension[];
    darkTheme?: Extension;
  } | null>(null);

  React.useEffect(() => {
    let active = true;
    async function load() {
      const [cmMod, darkMod] = await Promise.all([
        import("@uiw/react-codemirror"),
        import("@codemirror/theme-one-dark"),
      ]);
      const exts: Extension[] = [
        cmMod.EditorView.contentAttributes.of({
          "aria-label": ariaLabel,
        }),
      ];
      if (language === "json") {
        const { json } = await import("@codemirror/lang-json");
        exts.push(json());
      } else if (language === "xml") {
        const { xml } = await import("@codemirror/lang-xml");
        exts.push(xml());
      } else if (language === "html") {
        const { html } = await import("@codemirror/lang-html");
        exts.push(html());
      } else if (language === "css") {
        const { css } = await import("@codemirror/lang-css");
        exts.push(css());
      } else if (language === "javascript") {
        const { javascript } = await import("@codemirror/lang-javascript");
        exts.push(javascript());
      } else if (language === "sql") {
        const { sql } = await import("@codemirror/lang-sql");
        exts.push(sql());
      } else if (language === "markdown") {
        const { markdown } = await import("@codemirror/lang-markdown");
        exts.push(markdown());
      }

      if (active) {
        setCm({
          Component: cmMod.default,
          extensions: exts,
          darkTheme: darkMod.oneDark,
        });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ariaLabel, language]);

  if (!cm) {
    return (
      <textarea
        aria-label={ariaLabel}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
        style={{ minHeight: height }}
        className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
      />
    );
  }

  const Editor = cm.Component;

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)]"
    >
      <Editor
        value={value}
        height={height}
        readOnly={readOnly}
        placeholder={placeholder}
        theme={renderedTheme === "dark" ? cm.darkTheme : "light"}
        extensions={cm.extensions}
        onChange={(val) => onChange?.(val)}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: !readOnly,
        }}
      />
    </div>
  );
}

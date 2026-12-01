"use client";

import * as React from "react";
import { Download, RefreshCw, ShieldAlert } from "lucide-react";
import { CodeEditor } from "@/components/shared/CodeEditor";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  base64ToUtf8,
  computeDiff,
  convertNumberBase,
  decodeJwtToken,
  evaluateRegex,
  formatCodeSnippet,
  formatSqlString,
  formatXmlString,
  generateBatchIds,
  jsonToYaml,
  minifySqlString,
  minifyXmlString,
  parseAndFormatJson,
  parseCronExpression,
  slugifyText,
  utf8ToBase64,
  verifyJwtHmacSignature,
  yamlToJson,
  type SqlDialect,
} from "@/tools/developer/dev-engine";
import { downloadText } from "@/lib/processing/file-io";
import type { ToolWorkspaceProps } from "@/types/tools";

const SAMPLE_JSON = `{\n  "workspace": "NEXUS",\n  "privacy": "local",\n  "features": ["compress", "merge", "format"]\n}`;

export default function DeveloperWorkspace({ tool, initialText, initialFiles }: ToolWorkspaceProps) {
  const [input, setInput] = React.useState<string>(() => {
    if (initialText) return initialText;
    if (tool.id === "json-formatter") return SAMPLE_JSON;
    if (tool.id === "json-yaml-converter") return SAMPLE_JSON;
    if (tool.id === "xml-formatter") return "<workspace><name>NEXUS</name><local>true</local></workspace>";
    if (tool.id === "sql-formatter") return "select id, email, created_at from users where active = 1 order by created_at desc";
    if (tool.id === "code-formatter") return '<div class="card"><h1>Hello NEXUS</h1><p>Local formatter</p></div>';
    if (tool.id === "regex-tester") return "Order #1042 confirmed for alice@example.com on 2026-11-30";
    return "";
  });
  const [secondaryInput, setSecondaryInput] = React.useState<string>(
    tool.id === "json-compare" ? '{\n  "workspace": "NEXUS",\n  "privacy": "browser-only",\n  "features": ["compress", "format"]\n}' : "",
  );
  const [output, setOutput] = React.useState<string>("");
  const [errorMsg, setErrorMsg] = React.useState<string>("");

  // JSON Formatter controls
  const [indent, setIndent] = React.useState<2 | 4 | "tab">(2);
  const [sortKeys, setSortKeys] = React.useState(false);

  // Diff controls
  const [normalizeJsonDiff, setNormalizeJsonDiff] = React.useState(true);

  // YAML direction
  const [yamlDirection, setYamlDirection] = React.useState<"json-to-yaml" | "yaml-to-json">("json-to-yaml");

  // Code formatter lang
  const [codeLang, setCodeLang] = React.useState<"html" | "css" | "javascript">("html");

  // SQL dialect
  const [sqlDialect, setSqlDialect] = React.useState<SqlDialect>("sql");
  const [sqlUppercase, setSqlUppercase] = React.useState(true);

  // Regex
  const [regexPattern, setRegexPattern] = React.useState("([a-z0-9._%+-]+)@([a-z0-9.-]+\\.[a-z]{2,})");
  const [regexFlags, setRegexFlags] = React.useState("gi");

  // JWT
  const [jwtSecret, setJwtSecret] = React.useState("");
  const [jwtVerifyStatus, setJwtVerifyStatus] = React.useState<{ verified: boolean; detail: string } | null>(null);

  // UUID / ULID
  const [idKind, setIdKind] = React.useState<"uuid" | "ulid">("uuid");
  const [idCount, setIdCount] = React.useState(5);
  const [idUpper, setIdUpper] = React.useState(false);
  const [idNoHyphens, setIdNoHyphens] = React.useState(false);
  const [generatedIds, setGeneratedIds] = React.useState<string[]>([]);

  // Timestamp
  const [nowMs, setNowMs] = React.useState<number>(1_700_000_000_000);
  const [epochInput, setEpochInput] = React.useState<string>("1700000000");
  const [tz, setTz] = React.useState("UTC");

  // Cron
  const [cronExpr, setCronExpr] = React.useState("*/15 9-17 * * 1-5");

  // Number base & Encoding Lab
  const [labMode, setLabMode] = React.useState<"base64" | "url" | "html" | "bases" | "slug">("base64");
  const [baseFrom, setBaseFrom] = React.useState<2 | 8 | 10 | 16>(10);
  const [baseValue, setBaseValue] = React.useState("255");

  // Load file if staged
  React.useEffect(() => {
    const file = initialFiles?.[0];
    if (!file) return;
    file.text().then((txt) => setInput(txt)).catch(() => {});
  }, [initialFiles]);

  // Live clock, initial UUID batch, & Cron reference time (client-only after hydration)
  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const now = Date.now();
      setNowMs(now);
      if (tool.id === "timestamp-converter") {
        setEpochInput(String(Math.floor(now / 1000)));
      }
      if (tool.id === "uuid-ulid-generator") {
        setGeneratedIds(generateBatchIds("uuid", 5));
      }
    });
    if (tool.id !== "timestamp-converter") {
      return () => {
        active = false;
      };
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [tool.id]);

  // Live JSON validation
  const jsonResult = React.useMemo(() => {
    if (tool.id !== "json-formatter") return null;
    if (!input.trim()) return { valid: true, formatted: "", minified: "" };
    return parseAndFormatJson(input, indent, sortKeys);
  }, [indent, input, sortKeys, tool.id]);

  // Live Diff
  const diffResult = React.useMemo(() => {
    if (tool.id !== "json-compare") return null;
    return computeDiff(input, secondaryInput, normalizeJsonDiff);
  }, [input, normalizeJsonDiff, secondaryInput, tool.id]);

  // Live Regex
  const regexResult = React.useMemo(() => {
    if (tool.id !== "regex-tester") return null;
    return evaluateRegex(regexPattern, regexFlags, input);
  }, [input, regexFlags, regexPattern, tool.id]);

  // Live Cron
  const cronResult = React.useMemo(() => {
    if (tool.id !== "cron-expression-builder") return null;
    return parseCronExpression(cronExpr, new Date(nowMs), 8);
  }, [cronExpr, nowMs, tool.id]);

  // Live JWT decode
  const jwtDecoded = React.useMemo(() => {
    if (tool.id !== "jwt-decoder" || !input.trim()) return null;
    try {
      return { ok: true as const, data: decodeJwtToken(input) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Invalid JWT" };
    }
  }, [input, tool.id]);

  const handleOpenTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setInput(text);
    e.target.value = "";
  };

  if (tool.id === "json-formatter") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]">
              Open File
              <input type="file" accept=".json,.txt" className="visually-hidden" onChange={handleOpenTextFile} />
            </label>

            <label htmlFor="json-indent" className="visually-hidden">Indentation</label>
            <select
              id="json-indent"
              value={String(indent)}
              onChange={(e) => {
                const v = e.target.value;
                setIndent(v === "tab" ? "tab" : (Number(v) as 2 | 4));
              }}
              className="min-h-8 rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs"
            >
              <option value="2">2 spaces</option>
              <option value="4">4 spaces</option>
              <option value="tab">Tabs</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
              <span>Sort keys</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={!jsonResult?.valid || !input.trim()}
              onClick={() => {
                if (jsonResult?.formatted !== undefined) setInput(jsonResult.formatted);
              }}
            >
              Format JSON
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!jsonResult?.valid || !input.trim()}
              onClick={() => {
                if (jsonResult?.minified !== undefined) setInput(jsonResult.minified);
              }}
            >
              Minify
            </Button>
            <CopyButton text={jsonResult?.formatted ?? input} />
            <Button
              size="sm"
              variant="secondary"
              disabled={!input.trim()}
              onClick={() => downloadText(jsonResult?.formatted ?? input, "formatted.json", "application/json")}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </Button>
          </div>
        </div>

        <CodeEditor
          value={input}
          onChange={setInput}
          language="json"
          height="420px"
          ariaLabel="JSON input editor"
          placeholder="Paste or drop JSON here…"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs">
          {!input.trim() ? (
            <span className="text-[var(--text-muted)]">Enter JSON to validate and format.</span>
          ) : jsonResult?.valid ? (
            <Badge tone="success">Valid JSON · {input.length.toLocaleString()} chars</Badge>
          ) : (
            <span role="alert" className="font-mono text-[var(--danger)]">
              Invalid JSON (line {jsonResult?.line ?? 1}, col {jsonResult?.column ?? 1}): {jsonResult?.error}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (tool.id === "json-compare") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={normalizeJsonDiff}
              onChange={(e) => setNormalizeJsonDiff(e.target.checked)}
            />
            <span>Normalize &amp; Sort JSON Keys before comparing</span>
          </label>
          <div className="flex items-center gap-2">
            <Badge tone="success">+{diffResult?.addedLines ?? 0} added</Badge>
            <Badge tone="danger">-{diffResult?.removedLines ?? 0} removed</Badge>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="diff-left" className="text-xs font-medium text-[var(--text-secondary)]">Original (Left)</label>
            <CodeEditor value={input} onChange={setInput} language="json" height="240px" ariaLabel="Original input" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="diff-right" className="text-xs font-medium text-[var(--text-secondary)]">Modified (Right)</label>
            <CodeEditor value={secondaryInput} onChange={setSecondaryInput} language="json" height="240px" ariaLabel="Modified input" />
          </div>
        </div>

        {diffResult?.error ? (
          <p role="alert" className="rounded border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            {diffResult.error}
          </p>
        ) : (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Line Diff Output</h2>
            </CardHeader>
            <CardContent className="max-h-80 overflow-auto p-0 font-mono text-xs">
              {diffResult?.changes.map((part, idx) => (
                <pre
                  key={idx}
                  className={`whitespace-pre-wrap px-4 py-1 ${
                    part.added
                      ? "bg-[var(--success-soft)] text-[var(--success)]"
                      : part.removed
                        ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                        : "text-[var(--text-secondary)]"
                  }`}
                >
                  {part.added ? "+ " : part.removed ? "- " : "  "}
                  {part.value.replace(/\n$/, "")}
                </pre>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  if (tool.id === "json-yaml-converter") {
    const convertYaml = (dir: "json-to-yaml" | "yaml-to-json") => {
      setErrorMsg("");
      try {
        setOutput(dir === "json-to-yaml" ? jsonToYaml(input, 2) : yamlToJson(input, 2));
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Conversion failed.");
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={yamlDirection === "json-to-yaml" ? "primary" : "secondary"}
            onClick={() => {
              setYamlDirection("json-to-yaml");
              convertYaml("json-to-yaml");
            }}
          >
            JSON → YAML
          </Button>
          <Button
            size="sm"
            variant={yamlDirection === "yaml-to-json" ? "primary" : "secondary"}
            onClick={() => {
              setYamlDirection("yaml-to-json");
              convertYaml("yaml-to-json");
            }}
          >
            YAML → JSON
          </Button>
          <Button size="sm" variant="primary" onClick={() => convertYaml(yamlDirection)}>
            Convert
          </Button>
          <CopyButton text={output} />
        </div>

        {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <CodeEditor value={input} onChange={setInput} language="json" height="360px" ariaLabel="Source payload" />
          <CodeEditor value={output} readOnly language="plain" height="360px" ariaLabel="Converted output" />
        </div>
      </div>
    );
  }

  if (tool.id === "xml-formatter" || tool.id === "code-formatter" || tool.id === "sql-formatter") {
    const runFormat = (mode: "beautify" | "minify") => {
      setErrorMsg("");
      try {
        if (tool.id === "xml-formatter") {
          const res = mode === "beautify" ? formatXmlString(input, 2) : minifyXmlString(input);
          if (!res.valid) setErrorMsg(res.error ?? "Invalid XML");
          setOutput(res.output);
        } else if (tool.id === "sql-formatter") {
          setOutput(
            mode === "beautify"
              ? formatSqlString(input, sqlDialect, sqlUppercase)
              : minifySqlString(input),
          );
        } else {
          setOutput(formatCodeSnippet(input, codeLang, mode));
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Formatting error.");
      }
    };

    const editorLang =
      tool.id === "xml-formatter" ? "xml" : tool.id === "sql-formatter" ? "sql" : codeLang;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <div className="flex flex-wrap items-center gap-2">
            {tool.id === "code-formatter" ? (
              <select
                aria-label="Language"
                value={codeLang}
                onChange={(e) => setCodeLang(e.target.value as typeof codeLang)}
                className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs"
              >
                <option value="html">HTML</option>
                <option value="css">CSS</option>
                <option value="javascript">JavaScript</option>
              </select>
            ) : null}
            {tool.id === "sql-formatter" ? (
              <>
                <select
                  aria-label="SQL dialect"
                  value={sqlDialect}
                  onChange={(e) => setSqlDialect(e.target.value as SqlDialect)}
                  className="min-h-8 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs"
                >
                  <option value="sql">Standard SQL</option>
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                  <option value="bigquery">BigQuery</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={sqlUppercase} onChange={(e) => setSqlUppercase(e.target.checked)} />
                  <span>UPPERCASE keywords</span>
                </label>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => runFormat("beautify")}>
              Format
            </Button>
            <Button size="sm" variant="secondary" onClick={() => runFormat("minify")}>
              Minify
            </Button>
            <CopyButton text={output || input} />
          </div>
        </div>

        {errorMsg ? (
          <p role="alert" className="rounded border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            {errorMsg}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <CodeEditor value={input} onChange={setInput} language={editorLang} height="340px" ariaLabel="Code input" />
          <CodeEditor value={output} readOnly language={editorLang} height="340px" ariaLabel="Formatted output" />
        </div>
      </div>
    );
  }

  if (tool.id === "regex-tester") {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <label htmlFor="regex-pat" className="block text-xs font-medium text-[var(--text-secondary)]">
              Regular Expression Pattern
            </label>
            <input
              id="regex-pat"
              type="text"
              value={regexPattern}
              onChange={(e) => setRegexPattern(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="regex-flags" className="block text-xs font-medium text-[var(--text-secondary)]">
              Flags (e.g. `gim`)
            </label>
            <input
              id="regex-flags"
              type="text"
              value={regexFlags}
              onChange={(e) => setRegexFlags(e.target.value.replace(/[^gimsuyd]/g, ""))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="regex-text" className="block text-xs font-medium text-[var(--text-secondary)]">
            Test String
          </label>
          <textarea
            id="regex-text"
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-sm"
          />
        </div>

        {regexResult && !regexResult.valid ? (
          <p role="alert" className="rounded border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            {regexResult.error}
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold">Matches ({regexResult?.matches.length ?? 0})</h2>
              </CardHeader>
              <CardContent className="max-h-64 space-y-2 overflow-y-auto text-xs">
                {regexResult?.matches.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No matches found.</p>
                ) : (
                  regexResult?.matches.map((m, idx) => (
                    <div key={idx} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                      <div className="font-mono font-semibold text-[var(--accent-text)]">
                        Match #{idx + 1} @ index {m.index}: &ldquo;{m.value}&rdquo;
                      </div>
                      {m.groups.length > 0 ? (
                        <div className="mt-1 font-mono text-[var(--text-secondary)]">
                          Groups: {m.groups.map((g, gi) => `$${gi + 1}="${g}"`).join(" · ")}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold">Pattern Breakdown</h2>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                {regexResult?.explanation.map((note, idx) => (
                  <p key={idx} className="font-mono">{note}</p>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  if (tool.id === "jwt-decoder") {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--warning)] bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Decoding a JWT only inspects Base64URL contents—it does <strong>not</strong> verify authenticity or signature trust unless you verify against the signing key below.
          </span>
        </div>

        <div>
          <label htmlFor="jwt-input" className="block text-xs font-medium text-[var(--text-secondary)]">
            JWT Token (`header.payload.signature`)
          </label>
          <textarea
            id="jwt-input"
            rows={4}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setJwtVerifyStatus(null);
            }}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
            className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs"
          />
        </div>

        {jwtDecoded && !jwtDecoded.ok ? (
          <p role="alert" className="text-xs text-[var(--danger)]">{jwtDecoded.error}</p>
        ) : jwtDecoded?.ok ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="accent">Algorithm: {jwtDecoded.data.algorithm}</Badge>
              {jwtDecoded.data.expirySummary ? (
                <Badge tone={jwtDecoded.data.expirySummary.startsWith("Expired") ? "danger" : "success"}>
                  {jwtDecoded.data.expirySummary}
                </Badge>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold">Header</h2>
                  <CopyButton text={JSON.stringify(jwtDecoded.data.header, null, 2)} />
                </CardHeader>
                <CardContent>
                  <pre className="overflow-auto font-mono text-xs">{JSON.stringify(jwtDecoded.data.header, null, 2)}</pre>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold">Payload Claims</h2>
                  <CopyButton text={JSON.stringify(jwtDecoded.data.payload, null, 2)} />
                </CardHeader>
                <CardContent>
                  <pre className="overflow-auto font-mono text-xs">{JSON.stringify(jwtDecoded.data.payload, null, 2)}</pre>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold">Optional Local HMAC Signature Check</h2>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    aria-label="HMAC secret key"
                    value={jwtSecret}
                    onChange={(e) => setJwtSecret(e.target.value)}
                    placeholder="Enter HS256/HS384/HS512 secret (stays in browser)…"
                    className="min-h-9 flex-1 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      const res = await verifyJwtHmacSignature(jwtDecoded.data, jwtSecret);
                      setJwtVerifyStatus(res);
                    }}
                  >
                    Verify HMAC
                  </Button>
                </div>
                {jwtVerifyStatus ? (
                  <Badge tone={jwtVerifyStatus.verified ? "success" : "danger"}>
                    {jwtVerifyStatus.detail}
                  </Badge>
                ) : null}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    );
  }

  if (tool.id === "uuid-ulid-generator") {
    const refreshIds = () => setGeneratedIds(generateBatchIds(idKind, idCount, { uppercase: idUpper, noHyphens: idNoHyphens }));
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <select aria-label="ID Type" value={idKind} onChange={(e) => setIdKind(e.target.value as "uuid" | "ulid")} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
            <option value="uuid">UUID v4 (Random)</option>
            <option value="ulid">ULID (Timestamp-Sortable)</option>
          </select>
          <input aria-label="Count" type="number" min={1} max={100} value={idCount} onChange={(e) => setIdCount(Number(e.target.value))} className="min-h-9 w-20 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
          <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={idUpper} onChange={(e) => setIdUpper(e.target.checked)} /> Uppercase</label>
          {idKind === "uuid" ? (
            <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={idNoHyphens} onChange={(e) => setIdNoHyphens(e.target.checked)} /> No hyphens</label>
          ) : null}
          <Button variant="primary" size="sm" onClick={refreshIds}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate</span>
          </Button>
          <CopyButton text={generatedIds.join("\n")} label="Copy All" />
        </div>

        <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {generatedIds.map((id, i) => (
            <li key={`${id}-${i}`} className="flex items-center justify-between gap-2 px-4 py-2 font-mono text-sm">
              <span>{id}</span>
              <CopyButton text={id} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (tool.id === "timestamp-converter") {
    const parsedNum = Number(epochInput.trim());
    const isValidNum = epochInput.trim() !== "" && Number.isFinite(parsedNum);
    const ms = isValidNum ? (Math.abs(parsedNum) >= 1e12 ? parsedNum : parsedNum * 1000) : nowMs;
    const dateObj = new Date(ms);
    const validDate = !Number.isNaN(dateObj.getTime());

    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <div className="text-xs text-[var(--text-muted)]">Current Unix Timestamp</div>
              <div className="font-mono text-2xl font-semibold text-[var(--text-primary)]">
                {Math.floor(nowMs / 1000)}
              </div>
            </div>
            <CopyButton text={String(Math.floor(nowMs / 1000))} label="Copy Current Epoch" />
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="epoch-in" className="block text-xs font-medium text-[var(--text-secondary)]">
              Unix Epoch (seconds or ms)
            </label>
            <input
              id="epoch-in"
              type="text"
              value={epochInput}
              onChange={(e) => setEpochInput(e.target.value)}
              className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="tz-select" className="block text-xs font-medium text-[var(--text-secondary)]">
              Display Timezone
            </label>
            <select id="tz-select" value={tz} onChange={(e) => setTz(e.target.value)} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm">
              {["UTC", "Asia/Kolkata", "America/New_York", "America/Los_Angeles", "Europe/London", "Asia/Tokyo"].map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>
        </div>

        {validDate ? (
          <Card>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">ISO 8601 (UTC)</span><span className="font-mono">{dateObj.toISOString()}</span></div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--text-muted)]">Selected ({tz})</span>
                <span className="font-mono">
                  {new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "full", timeStyle: "long" }).format(dateObj)}
                </span>
              </div>
              <div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Milliseconds</span><span className="font-mono">{dateObj.getTime()}</span></div>
            </CardContent>
          </Card>
        ) : (
          <p role="alert" className="text-xs text-[var(--danger)]">Invalid timestamp value.</p>
        )}
      </div>
    );
  }

  if (tool.id === "cron-expression-builder") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Every 15 min", expr: "*/15 * * * *" },
            { label: "Weekdays 9:00 AM", expr: "0 9 * * 1-5" },
            { label: "Daily Midnight", expr: "0 0 * * *" },
            { label: "Sundays 2:30 AM", expr: "30 2 * * 0" },
          ].map((preset) => (
            <Button key={preset.label} size="sm" variant="subtle" onClick={() => setCronExpr(preset.expr)}>
              {preset.label}
            </Button>
          ))}
        </div>

        <div>
          <label htmlFor="cron-in" className="block text-xs font-medium text-[var(--text-secondary)]">
            5-Field Cron Expression (`minute hour day-of-month month day-of-week`)
          </label>
          <input
            id="cron-in"
            type="text"
            value={cronExpr}
            onChange={(e) => setCronExpr(e.target.value)}
            className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-base"
          />
        </div>

        {cronResult && !cronResult.valid ? (
          <p role="alert" className="text-xs text-[var(--danger)]">{cronResult.error}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Field Breakdown</h2></CardHeader>
              <CardContent className="text-sm text-[var(--text-secondary)]">{cronResult?.summary}</CardContent>
            </Card>
            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Next 8 Scheduled Runs (Local)</h2></CardHeader>
              <CardContent>
                <ul className="space-y-1 font-mono text-xs text-[var(--text-primary)]">
                  {cronResult?.nextRuns.map((d, i) => (
                    <li key={i}>{d.toLocaleString()}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  // Number Base, Base64, URL, HTML Entity & Slug Lab
  let baseConversions: { bin: string; oct: string; dec: string; hex: string } | null = null;
  let baseErr = "";
  if (labMode === "bases") {
    try {
      baseConversions = convertNumberBase(baseValue, baseFrom);
    } catch (e) {
      baseErr = e instanceof Error ? e.message : "Invalid integer";
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Encoding modes">
        {(
          [
            ["base64", "Base64"],
            ["url", "URL Encode/Decode"],
            ["html", "HTML Entities"],
            ["bases", "Number Bases (2/8/10/16)"],
            ["slug", "Slug Generator"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={labMode === id ? "primary" : "secondary"}
            onClick={() => {
              setLabMode(id);
              setErrorMsg("");
              setOutput("");
            }}
          >
            {label}
          </Button>
        ))}
      </div>

      {labMode === "bases" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <select aria-label="Input radix" value={baseFrom} onChange={(e) => setBaseFrom(Number(e.target.value) as 2 | 8 | 10 | 16)} className="min-h-10 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm">
              <option value={2}>Binary (Base 2)</option>
              <option value={8}>Octal (Base 8)</option>
              <option value={10}>Decimal (Base 10)</option>
              <option value={16}>Hexadecimal (Base 16)</option>
            </select>
            <input aria-label="Integer input" type="text" value={baseValue} onChange={(e) => setBaseValue(e.target.value)} className="min-h-10 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-sm sm:col-span-2" />
          </div>
          {baseErr ? <p role="alert" className="text-xs text-[var(--danger)]">{baseErr}</p> : null}
          {baseConversions ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(baseConversions).map(([label, val]) => (
                <div key={label} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div>
                    <div className="text-[11px] uppercase text-[var(--text-muted)]">{label}</div>
                    <div className="break-all font-mono text-sm font-medium">{val}</div>
                  </div>
                  <CopyButton text={val} />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            aria-label="Encoding input"
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Enter text to encode, decode, or slugify…"
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setErrorMsg("");
                try {
                  if (labMode === "base64") setOutput(utf8ToBase64(input));
                  else if (labMode === "url") setOutput(encodeURIComponent(input));
                  else if (labMode === "html")
                    setOutput(
                      input
                        .replace(/&/g, "&amp;")
                        .replace(/</g, "&lt;")
                        .replace(/>/g, "&gt;")
                        .replace(/"/g, "&quot;")
                        .replace(/'/g, "&#39;"),
                    );
                  else setOutput(slugifyText(input));
                } catch (e) {
                  setErrorMsg(e instanceof Error ? e.message : "Encoding error");
                }
              }}
            >
              {labMode === "slug" ? "Generate Slug" : "Encode"}
            </Button>

            {labMode !== "slug" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setErrorMsg("");
                  try {
                    if (labMode === "base64") setOutput(base64ToUtf8(input));
                    else if (labMode === "url") setOutput(decodeURIComponent(input));
                    else if (labMode === "html") {
                      const doc = new DOMParser().parseFromString(input, "text/html");
                      setOutput(doc.documentElement.textContent ?? "");
                    }
                  } catch (e) {
                    setErrorMsg(e instanceof Error ? e.message : "Invalid encoded input");
                  }
                }}
              >
                Decode
              </Button>
            ) : null}
            <CopyButton text={output} />
          </div>
          {errorMsg ? <p role="alert" className="text-xs text-[var(--danger)]">{errorMsg}</p> : null}
          <textarea
            readOnly
            aria-label="Encoding output"
            rows={5}
            value={output}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-sm"
          />
        </div>
      )}
    </div>
  );
}

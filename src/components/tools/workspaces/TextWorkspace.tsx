"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { CodeEditor } from "@/components/shared/CodeEditor";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  analyzeTextStats,
  cleanText,
  convertCaseText,
  convertPlainTextToHtml,
  extractTextFromHtml,
  findAndReplaceText,
  generateLoremIpsum,
  inspectUnicodePoints,
  processLines,
  renderSanitizedMarkdown,
  type CaseStyle,
  type TextCleanOptions,
} from "@/tools/text/text-engine";
import { organizeHashtags, SOCIAL_CHARACTER_LIMITS, toUnicodeBold } from "@/tools/social/social-engine";
import { safelyInjectHtml } from "@/lib/security/sanitize";
import { downloadText } from "@/lib/processing/file-io";
import { formatMediaTime } from "@/lib/utils/format";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function TextWorkspace({ tool, initialText, initialFiles }: ToolWorkspaceProps) {
  const [text, setText] = React.useState<string>(() => {
    if (initialText) return initialText;
    if (tool.id === "markdown-preview") {
      return "# NEXUS Workspace\n\nWrite **Markdown** locally with sanitized live preview.\n\n- Zero uploads\n- Safe HTML output\n\n```ts\nconst local = true;\n```";
    }
    if (tool.id === "html-to-text") return "<article><h2>Hello</h2><p>First paragraph.<br>Second line.</p></article>";
    if (tool.id === "hashtag-organizer") return "nextjs, #NextJS, typescript webdev #Productivity";
    return "";
  });

  const [wpm, setWpm] = React.useState(238);
  const [caseStyle, setCaseStyle] = React.useState<CaseStyle>("title");
  const [perLineCase, setPerLineCase] = React.useState(true);

  const [cleanOpts, setCleanOpts] = React.useState<TextCleanOptions>({
    trimLines: true,
    collapseSpaces: true,
    removeBlankLines: false,
    collapseBlankLines: true,
    normalizeQuotes: true,
    stripAccents: false,
  });

  const [lineOp, setLineOp] = React.useState<
    "dedupe" | "sort-az" | "sort-za" | "sort-num" | "sort-len" | "reverse-lines" | "reverse-text"
  >("dedupe");
  const [caseSensitiveLines, setCaseSensitiveLines] = React.useState(true);

  const [findStr, setFindStr] = React.useState("");
  const [replaceStr, setReplaceStr] = React.useState("");
  const [useRegex, setUseRegex] = React.useState(false);
  const [findCaseSensitive, setFindCaseSensitive] = React.useState(false);
  const [wholeWord, setWholeWord] = React.useState(false);

  const [htmlMode, setHtmlMode] = React.useState<"html-to-text" | "text-to-html">("html-to-text");

  const [loremUnit, setLoremUnit] = React.useState<"paragraphs" | "sentences" | "words">("paragraphs");
  const [loremCount, setLoremCount] = React.useState(3);

  const [tagCasing, setTagCasing] = React.useState<"lower" | "pascal" | "keep">("lower");
  const [tagSort, setTagSort] = React.useState(true);

  const mdPreviewRef = React.useRef<HTMLDivElement>(null);
  const [sanitizedHtmlString, setSanitizedHtmlString] = React.useState("");

  React.useEffect(() => {
    const file = initialFiles?.[0];
    if (!file) return;
    file.text().then((t) => setText(t)).catch(() => {});
  }, [initialFiles]);

  React.useEffect(() => {
    if (tool.id !== "markdown-preview") return;
    let active = true;
    renderSanitizedMarkdown(text)
      .then(async (clean) => {
        if (!active) return;
        setSanitizedHtmlString(clean);
        if (mdPreviewRef.current) {
          await safelyInjectHtml(mdPreviewRef.current, clean);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [text, tool.id]);

  const openFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setText(await file.text());
    e.target.value = "";
  };

  if (tool.id === "word-counter") {
    const stats = analyzeTextStats(text, wpm);
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="wc-textarea" className="text-xs font-medium text-[var(--text-secondary)]">
              Text to analyze
            </label>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-subtle)]">
                Open file
                <input type="file" accept=".txt,.md,.csv" className="visually-hidden" onChange={openFile} />
              </label>
              <Button size="sm" variant="ghost" onClick={() => setText("")}>Clear</Button>
              <CopyButton text={text} />
            </div>
          </div>
          <textarea
            id="wc-textarea"
            rows={14}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Start typing or paste text here…"
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-4 text-sm leading-relaxed"
          />
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Counts</h2>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Words", stats.words],
                ["Characters", stats.characters],
                ["Chars (no spaces)", stats.charactersNoSpaces],
                ["Sentences", stats.sentences],
                ["Paragraphs", stats.paragraphs],
                ["Lines", stats.lines],
                ["Unique words", stats.uniqueWords],
                ["UTF-8 bytes", stats.utf8Bytes],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">{label}</div>
                  <div className="font-mono text-base font-semibold">{Number(val).toLocaleString()}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Readability</h2>
              <div className="flex items-center gap-1.5 text-xs">
                <label htmlFor="wpm-in" className="text-[var(--text-muted)]">WPM:</label>
                <input
                  id="wpm-in"
                  type="number"
                  min={50}
                  max={800}
                  value={wpm}
                  onChange={(e) => setWpm(Number(e.target.value))}
                  className="w-16 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Reading time</span><span className="font-mono font-medium">{formatMediaTime(stats.readingTimeSec)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Speaking time (~140 WPM)</span><span className="font-mono font-medium">{formatMediaTime(stats.speakingTimeSec)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Avg word length</span><span className="font-mono font-medium">{stats.avgWordLength} chars</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-secondary)]">Avg sentence length</span><span className="font-mono font-medium">{stats.avgSentenceWords} words</span></div>
              {stats.longestWord ? (
                <div className="flex justify-between gap-2"><span className="text-[var(--text-secondary)]">Longest word</span><span className="truncate font-mono font-medium">{stats.longestWord}</span></div>
              ) : null}
            </CardContent>
          </Card>

          {stats.topWords.length > 0 ? (
            <Card>
              <CardHeader><h2 className="text-sm font-semibold">Top Frequent Words</h2></CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                {stats.topWords.map((w) => (
                  <div key={w.word} className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono">{w.word}</span>
                    <Badge tone="neutral">{w.count}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    );
  }

  if (tool.id === "markdown-preview") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--text-secondary)]">
            HTML output is automatically sanitized against scripts and unsafe attributes.
          </span>
          <div className="flex gap-2">
            <CopyButton text={sanitizedHtmlString} label="Copy HTML" />
            <Button size="sm" variant="secondary" onClick={() => downloadText(text, "document.md", "text/markdown")}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save .md</span>
            </Button>
            <Button size="sm" variant="secondary" onClick={() => downloadText(sanitizedHtmlString, "document.html", "text/html")}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save .html</span>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <CodeEditor value={text} onChange={setText} language="markdown" height="440px" ariaLabel="Markdown source" />
          <div
            ref={mdPreviewRef}
            aria-label="Sanitized Markdown preview"
            className="prose prose-sm max-h-[440px] max-w-none overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm leading-relaxed text-[var(--text-primary)] [&_a]:text-[var(--accent-text)] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--border-control)] [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-[var(--bg-subtle)] [&_code]:px-1 [&_code]:font-mono [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_pre]:mb-3 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-[var(--bg-subtle)] [&_pre]:p-3"
          />
        </div>
      </div>
    );
  }

  if (tool.id === "unicode-inspector") {
    const points = inspectUnicodePoints(text);
    const lorem = generateLoremIpsum(loremUnit, loremCount);
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Unicode Codepoint &amp; UTF-8 Inspector</h2></CardHeader>
          <CardContent className="space-y-3">
            <textarea
              aria-label="Text to inspect codepoints"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste suspicious text containing zero-width characters, smart quotes, or emojis…"
              className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-sm"
            />
            {points.length > 0 ? (
              <div className="max-h-60 overflow-auto rounded border border-[var(--border-subtle)]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[var(--bg-subtle)]">
                    <tr>
                      <th scope="col" className="px-3 py-1.5">Glyph</th>
                      <th scope="col" className="px-3 py-1.5">Codepoint</th>
                      <th scope="col" className="px-3 py-1.5">UTF-8 Hex</th>
                      <th scope="col" className="px-3 py-1.5">Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                    {points.map((p, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1">{p.char}</td>
                        <td className="px-3 py-1 text-[var(--accent-text)]">{p.codePoint}</td>
                        <td className="px-3 py-1">{p.utf8Hex}</td>
                        <td className="px-3 py-1 font-sans text-[var(--text-secondary)]">{p.categoryHint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Lorem Ipsum Generator</h2>
            <CopyButton text={lorem} />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <select aria-label="Unit" value={loremUnit} onChange={(e) => setLoremUnit(e.target.value as typeof loremUnit)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                <option value="paragraphs">Paragraphs</option>
                <option value="sentences">Sentences</option>
                <option value="words">Words</option>
              </select>
              <input aria-label="Count" type="number" min={1} max={50} value={loremCount} onChange={(e) => setLoremCount(Number(e.target.value))} className="min-h-9 w-20 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
            </div>
            <p className="whitespace-pre-wrap rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {lorem}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "social-post-formatter") {
    const charLen = Array.from(text).length;
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <label htmlFor="social-draft" className="text-xs font-medium text-[var(--text-secondary)]">Post Draft</label>
            <div className="flex gap-2">
              <Button size="sm" variant="subtle" onClick={() => setText((t) => toUnicodeBold(t))}>
                Unicode Bold
              </Button>
              <CopyButton text={text} />
            </div>
          </div>
          <textarea
            id="social-draft"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Draft your social post and watch character limits across platforms…"
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-4 text-sm leading-relaxed"
          />
        </div>

        <div className="space-y-3 lg:col-span-5">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Platform Character Meters ({charLen} chars)</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              {SOCIAL_CHARACTER_LIMITS.map((spec) => {
                const pct = Math.min(100, Math.round((charLen / spec.limit) * 100));
                const over = charLen > spec.limit;
                return (
                  <div key={spec.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--text-primary)]">{spec.label}</span>
                      <span className={`font-mono ${over ? "font-semibold text-[var(--danger)]" : "text-[var(--text-secondary)]"}`}>
                        {charLen} / {spec.limit}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={`h-full transition-all ${over ? "bg-[var(--danger)]" : "bg-[var(--accent)]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (tool.id === "hashtag-organizer") {
    const organized = organizeHashtags(text, { casing: tagCasing, sort: tagSort });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Hashtag casing" value={tagCasing} onChange={(e) => setTagCasing(e.target.value as typeof tagCasing)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
            <option value="lower">#lowercase</option>
            <option value="pascal">#PascalCase</option>
            <option value="keep">Keep Original Case</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs">
            <input type="checkbox" checked={tagSort} onChange={(e) => setTagSort(e.target.checked)} />
            <span>Sort alphabetically</span>
          </label>
          <Badge tone="neutral">{organized.tags.length} unique</Badge>
          {organized.duplicateCount > 0 ? (
            <Badge tone="warning">{organized.duplicateCount} duplicates removed</Badge>
          ) : null}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <textarea aria-label="Raw keywords or hashtags" rows={6} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 text-sm" />
          <div className="space-y-2">
            <textarea readOnly aria-label="Formatted hashtags" rows={6} value={organized.formatted} className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-sm" />
            <CopyButton text={organized.formatted} label="Copy Formatted Tags" />
          </div>
        </div>
      </div>
    );
  }

  // Case Converter, Text Cleaner, Line Tools, Find & Replace, HTML <-> Text
  let transformed = "";
  let statusBadge = "";

  if (tool.id === "case-converter") {
    transformed = convertCaseText(text, caseStyle, perLineCase);
  } else if (tool.id === "text-cleaner") {
    transformed = cleanText(text, cleanOpts);
  } else if (tool.id === "line-tools") {
    const res = processLines(text, lineOp, caseSensitiveLines);
    transformed = res.output;
    statusBadge = `${res.inputCount} → ${res.outputCount} lines`;
  } else if (tool.id === "find-and-replace") {
    const res = findAndReplaceText(text, findStr, replaceStr, {
      useRegex,
      caseSensitive: findCaseSensitive,
      wholeWord,
    });
    transformed = res.output;
    statusBadge = res.error ? res.error : `${res.count} replacements`;
  } else if (tool.id === "html-to-text") {
    transformed =
      htmlMode === "html-to-text"
        ? typeof window !== "undefined"
          ? extractTextFromHtml(text)
          : ""
        : convertPlainTextToHtml(text);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 py-3">
          {tool.id === "case-converter" ? (
            <>
              <select aria-label="Target case" value={caseStyle} onChange={(e) => setCaseStyle(e.target.value as CaseStyle)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                <option value="title">Title Case</option>
                <option value="sentence">Sentence case</option>
                <option value="upper">UPPERCASE</option>
                <option value="lower">lowercase</option>
                <option value="camel">camelCase</option>
                <option value="pascal">PascalCase</option>
                <option value="snake">snake_case</option>
                <option value="kebab">kebab-case</option>
                <option value="constant">CONSTANT_CASE</option>
                <option value="alternating">aLtErNaTiNg</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={perLineCase} onChange={(e) => setPerLineCase(e.target.checked)} />
                <span>Convert each line independently</span>
              </label>
            </>
          ) : null}

          {tool.id === "text-cleaner" ? (
            <div className="flex flex-wrap gap-3 text-xs">
              {(
                [
                  ["trimLines", "Trim lines"],
                  ["collapseSpaces", "Collapse spaces"],
                  ["collapseBlankLines", "Collapse blank lines"],
                  ["removeBlankLines", "Remove all blank lines"],
                  ["normalizeQuotes", "Normalize smart quotes"],
                  ["stripAccents", "Strip accents"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cleanOpts[key]}
                    onChange={(e) => setCleanOpts((o) => ({ ...o, [key]: e.target.checked }))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          ) : null}

          {tool.id === "line-tools" ? (
            <>
              <select aria-label="Line operation" value={lineOp} onChange={(e) => setLineOp(e.target.value as typeof lineOp)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                <option value="dedupe">Remove Duplicate Lines</option>
                <option value="sort-az">Sort A → Z</option>
                <option value="sort-za">Sort Z → A</option>
                <option value="sort-num">Sort Numeric</option>
                <option value="sort-len">Sort by Length</option>
                <option value="reverse-lines">Reverse Line Order</option>
                <option value="reverse-text">Reverse Characters</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={caseSensitiveLines} onChange={(e) => setCaseSensitiveLines(e.target.checked)} />
                <span>Case sensitive</span>
              </label>
            </>
          ) : null}

          {tool.id === "find-and-replace" ? (
            <div className="grid w-full gap-3 sm:grid-cols-2">
              <input aria-label="Find" type="text" value={findStr} onChange={(e) => setFindStr(e.target.value)} placeholder="Find text or regex…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <input aria-label="Replace with" type="text" value={replaceStr} onChange={(e) => setReplaceStr(e.target.value)} placeholder="Replace with…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <div className="flex flex-wrap gap-3 text-xs sm:col-span-2">
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} /> Regex</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={findCaseSensitive} onChange={(e) => setFindCaseSensitive(e.target.checked)} /> Case sensitive</label>
                <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={wholeWord} onChange={(e) => setWholeWord(e.target.checked)} /> Whole word</label>
              </div>
            </div>
          ) : null}

          {tool.id === "html-to-text" ? (
            <div className="flex gap-2">
              <Button size="sm" variant={htmlMode === "html-to-text" ? "primary" : "secondary"} onClick={() => setHtmlMode("html-to-text")}>HTML → Plain Text</Button>
              <Button size="sm" variant={htmlMode === "text-to-html" ? "primary" : "secondary"} onClick={() => setHtmlMode("text-to-html")}>Plain Text → HTML</Button>
            </div>
          ) : null}

          {statusBadge ? <Badge tone="accent">{statusBadge}</Badge> : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="txt-in" className="text-xs font-medium text-[var(--text-secondary)]">Input</label>
            <Button size="sm" variant="ghost" onClick={() => setText("")}>Clear</Button>
          </div>
          <textarea
            id="txt-in"
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste or type input text…"
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 font-mono text-xs leading-relaxed"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="txt-out" className="text-xs font-medium text-[var(--text-secondary)]">Output</label>
            <div className="flex gap-2">
              <CopyButton text={transformed} />
              <Button size="sm" variant="secondary" disabled={!transformed} onClick={() => downloadText(transformed, "output.txt")}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <textarea
            id="txt-out"
            readOnly
            rows={12}
            value={transformed}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
}

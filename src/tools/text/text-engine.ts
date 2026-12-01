import { marked } from "marked";
import { sanitizeHtmlToString } from "@/lib/security/sanitize";

export interface TextStatistics {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  uniqueWords: number;
  utf8Bytes: number;
  readingTimeSec: number;
  speakingTimeSec: number;
  avgWordLength: number;
  avgSentenceWords: number;
  longestWord: string;
  topWords: Array<{ word: string; count: number }>;
}

export function analyzeTextStats(text: string, wordsPerMinute = 238): TextStatistics {
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, "").length;
  const utf8Bytes = new TextEncoder().encode(text).length;
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;
  const paragraphs =
    text.trim().length === 0
      ? 0
      : text
          .trim()
          .split(/\r?\n\s*\r?\n/)
          .filter((p) => p.trim().length > 0).length;

  const wordTokens = text.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const words = wordTokens.length;

  const sentences =
    text.trim().length === 0
      ? 0
      : text
          .split(/[.!?]+(?:\s+|$)/)
          .filter((s) => s.trim().length > 0).length;

  const freq = new Map<string, number>();
  let totalWordChars = 0;
  let longestWord = "";

  for (const token of wordTokens) {
    totalWordChars += token.length;
    if (token.length > longestWord.length) longestWord = token;
    const norm = token.toLowerCase();
    freq.set(norm, (freq.get(norm) ?? 0) + 1);
  }

  const topWords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  const safeWpm = Math.max(40, Math.min(1000, wordsPerMinute || 238));
  const readingTimeSec = words === 0 ? 0 : Math.ceil((words / safeWpm) * 60);
  const speakingTimeSec = words === 0 ? 0 : Math.ceil((words / 140) * 60);

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    lines,
    uniqueWords: freq.size,
    utf8Bytes,
    readingTimeSec,
    speakingTimeSec,
    avgWordLength: words > 0 ? Math.round((totalWordChars / words) * 10) / 10 : 0,
    avgSentenceWords: sentences > 0 ? Math.round((words / sentences) * 10) / 10 : 0,
    longestWord,
    topWords,
  };
}

export type CaseStyle =
  | "upper"
  | "lower"
  | "title"
  | "sentence"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant"
  | "alternating";

const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on", "or", "per", "the", "to", "vs"]);

function tokenizeWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCaseText(input: string, style: CaseStyle, perLine = true): string {
  const transformSegment = (seg: string): string => {
    if (!seg.trim()) return seg;
    if (style === "upper") return seg.toUpperCase();
    if (style === "lower") return seg.toLowerCase();
    if (style === "sentence") {
      return seg
        .toLowerCase()
        .replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, (m) => m.toUpperCase());
    }
    if (style === "alternating") {
      let toggle = true;
      return Array.from(seg)
        .map((ch) => {
          if (!/[a-zA-Z]/.test(ch)) return ch;
          const out = toggle ? ch.toLowerCase() : ch.toUpperCase();
          toggle = !toggle;
          return out;
        })
        .join("");
    }
    const words = tokenizeWords(seg);
    if (style === "title") {
      return words
        .map((w, i) => {
          const low = w.toLowerCase();
          if (i > 0 && i < words.length - 1 && MINOR_WORDS.has(low)) return low;
          return low.charAt(0).toUpperCase() + low.slice(1);
        })
        .join(" ");
    }
    if (style === "camel") {
      return words
        .map((w, i) => {
          const low = w.toLowerCase();
          return i === 0 ? low : low.charAt(0).toUpperCase() + low.slice(1);
        })
        .join("");
    }
    if (style === "pascal") {
      return words
        .map((w) => {
          const low = w.toLowerCase();
          return low.charAt(0).toUpperCase() + low.slice(1);
        })
        .join("");
    }
    if (style === "snake") return words.map((w) => w.toLowerCase()).join("_");
    if (style === "kebab") return words.map((w) => w.toLowerCase()).join("-");
    if (style === "constant") return words.map((w) => w.toUpperCase()).join("_");
    return seg;
  };

  if (!perLine) return transformSegment(input);
  return input.split(/\r?\n/).map(transformSegment).join("\n");
}

export interface TextCleanOptions {
  trimLines: boolean;
  collapseSpaces: boolean;
  removeBlankLines: boolean;
  collapseBlankLines: boolean;
  normalizeQuotes: boolean;
  stripAccents: boolean;
}

export function cleanText(input: string, opts: TextCleanOptions): string {
  let out = input.replace(/\r\n/g, "\n");
  if (opts.normalizeQuotes) {
    out = out.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-");
  }
  if (opts.stripAccents) {
    out = out.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  }
  let lines = out.split("\n");
  if (opts.trimLines) lines = lines.map((l) => l.trim());
  if (opts.collapseSpaces) lines = lines.map((l) => l.replace(/[ \t]{2,}/g, " "));
  if (opts.removeBlankLines) lines = lines.filter((l) => l.trim().length > 0);
  out = lines.join("\n");
  if (opts.collapseBlankLines && !opts.removeBlankLines) {
    out = out.replace(/\n{3,}/g, "\n\n");
  }
  return out;
}

export function processLines(
  input: string,
  op: "dedupe" | "sort-az" | "sort-za" | "sort-num" | "sort-len" | "reverse-lines" | "reverse-text",
  caseSensitive = true,
): { output: string; inputCount: number; outputCount: number } {
  if (op === "reverse-text") {
    return {
      output: Array.from(input).reverse().join(""),
      inputCount: input.split(/\r?\n/).length,
      outputCount: input.split(/\r?\n/).length,
    };
  }
  const lines = input.split(/\r?\n/);
  let result = [...lines];

  if (op === "dedupe") {
    const seen = new Set<string>();
    result = [];
    for (const line of lines) {
      const key = caseSensitive ? line : line.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(line);
      }
    }
  } else if (op === "sort-az") {
    result.sort((a, b) => (caseSensitive ? a.localeCompare(b) : a.toLowerCase().localeCompare(b.toLowerCase())));
  } else if (op === "sort-za") {
    result.sort((a, b) => (caseSensitive ? b.localeCompare(a) : b.toLowerCase().localeCompare(a.toLowerCase())));
  } else if (op === "sort-num") {
    result.sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0));
  } else if (op === "sort-len") {
    result.sort((a, b) => a.length - b.length);
  } else if (op === "reverse-lines") {
    result.reverse();
  }

  return {
    output: result.join("\n"),
    inputCount: lines.length,
    outputCount: result.length,
  };
}

export function findAndReplaceText(
  source: string,
  find: string,
  replace: string,
  options: { useRegex: boolean; caseSensitive: boolean; wholeWord: boolean },
): { output: string; count: number; error?: string } {
  if (!find) return { output: source, count: 0 };

  let patternStr = options.useRegex
    ? find
    : find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  if (options.wholeWord) {
    patternStr = `\\b(?:${patternStr})\\b`;
  }

  try {
    const flags = options.caseSensitive ? "g" : "gi";
    const regex = new RegExp(patternStr, flags);
    let count = 0;
    const output = source.replace(regex, (...args) => {
      count += 1;
      if (!options.useRegex) return replace;
      const fullMatch = String(args[0] ?? "");
      return replace.replace(/\$(\d+|&)/g, (_, ref: string) => {
        if (ref === "&") return fullMatch;
        const idx = Number(ref);
        return typeof args[idx] === "string" ? args[idx] : "";
      });
    });
    return { output, count };
  } catch (err) {
    return {
      output: source,
      count: 0,
      error: err instanceof Error ? err.message : "Invalid search expression.",
    };
  }
}

export async function renderSanitizedMarkdown(md: string): Promise<string> {
  const rawHtml = await marked.parse(md, { gfm: true, breaks: true });
  return sanitizeHtmlToString(rawHtml);
}

export function extractTextFromHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, noscript").forEach((el) => el.remove());
  return (doc.body?.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

export function convertPlainTextToHtml(text: string): string {
  const escape = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const paragraphs = text
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .filter((p) => p.trim().length > 0);
  return paragraphs
    .map((p) => `<p>${escape(p).replace(/\r?\n/g, "<br />\n")}</p>`)
    .join("\n\n");
}

export interface UnicodePointInfo {
  char: string;
  codePoint: string;
  decimal: number;
  utf8Hex: string;
  categoryHint: string;
}

export function inspectUnicodePoints(input: string, maxChars = 250): UnicodePointInfo[] {
  const encoder = new TextEncoder();
  const points = Array.from(input).slice(0, maxChars);
  return points.map((ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    const hex = cp.toString(16).toUpperCase().padStart(4, "0");
    const utf8 = Array.from(encoder.encode(ch))
      .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
      .join(" ");
    let categoryHint = "Printable";
    if (cp === 0x20) categoryHint = "ASCII Space";
    else if (cp === 0x0a || cp === 0x0d) categoryHint = "Line Break";
    else if (cp === 0x09) categoryHint = "Tab";
    else if (cp === 0x00a0) categoryHint = "Non-Breaking Space";
    else if (cp >= 0x200b && cp <= 0x200f) categoryHint = "Zero-Width / Directional Mark";
    else if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) categoryHint = "Control Character";
    else if (cp > 0xffff) categoryHint = "Astral / Emoji";

    return {
      char: cp < 0x20 || (cp >= 0x200b && cp <= 0x200f) ? "◌" : ch,
      codePoint: `U+${hex}`,
      decimal: cp,
      utf8Hex: utf8,
      categoryHint,
    };
  });
}

const LOREM_SENTENCES = [
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit.",
  "Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  "Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  "Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  "Curabitur pretium tincidunt lacus, nulla gravida orci a odio.",
  "Nullam varius, turpis et commodo pharetra, est eros bibendum elit, nec luctus magna felis sollicitudin mauris.",
  "Integer in mauris eu nibh euismod gravida, duis ac tellus et risus vulputate vehicula.",
];

export function generateLoremIpsum(
  unit: "paragraphs" | "sentences" | "words",
  count: number,
): string {
  const n = Math.max(1, Math.min(100, Math.floor(count)));
  if (unit === "sentences") {
    return Array.from({ length: n }, (_, i) => LOREM_SENTENCES[i % LOREM_SENTENCES.length]).join(" ");
  }
  if (unit === "words") {
    const words = LOREM_SENTENCES.join(" ").split(/\s+/);
    return Array.from({ length: n }, (_, i) => words[i % words.length]).join(" ");
  }
  return Array.from({ length: n }, (_, p) => {
    const start = (p * 3) % LOREM_SENTENCES.length;
    return [0, 1, 2, 3]
      .map((offset) => LOREM_SENTENCES[(start + offset) % LOREM_SENTENCES.length])
      .join(" ");
  }).join("\n\n");
}

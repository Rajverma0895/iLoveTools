import { diffLines, type Change } from "diff";
import { dump as yamlDump, load as yamlLoad } from "js-yaml";
import { format as formatSqlQuery } from "sql-formatter";
import { ulid } from "ulid";

export interface JsonValidationResult {
  valid: boolean;
  formatted?: string;
  minified?: string;
  error?: string;
  line?: number;
  column?: number;
}

export function sortObjectKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeysRecursively);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortObjectKeysRecursively(record[key]);
    }
    return sorted;
  }
  return value;
}

function getLineColFromPos(text: string, pos: number): { line: number; column: number } {
  const clipped = text.slice(0, Math.max(0, pos));
  const lines = clipped.split("\n");
  return {
    line: lines.length,
    column: (lines[lines.length - 1]?.length ?? 0) + 1,
  };
}

export function parseAndFormatJson(
  input: string,
  indent: 2 | 4 | "tab" = 2,
  sortKeys = false,
): JsonValidationResult {
  try {
    const parsed: unknown = JSON.parse(input);
    const normalized = sortKeys ? sortObjectKeysRecursively(parsed) : parsed;
    const spacer = indent === "tab" ? "\t" : indent;
    return {
      valid: true,
      formatted: JSON.stringify(normalized, null, spacer),
      minified: JSON.stringify(normalized),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid JSON";
    const posMatch = /position\s+(\d+)/i.exec(message);
    const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);

    if (lineColMatch) {
      return {
        valid: false,
        error: message,
        line: Number(lineColMatch[1]),
        column: Number(lineColMatch[2]),
      };
    }
    if (posMatch) {
      const coords = getLineColFromPos(input, Number(posMatch[1]));
      return {
        valid: false,
        error: `${message} (Line ${coords.line}, column ${coords.column})`,
        line: coords.line,
        column: coords.column,
      };
    }
    return { valid: false, error: message, line: 1, column: 1 };
  }
}

export function computeDiff(
  left: string,
  right: string,
  normalizeJson = false,
): { changes: Change[]; addedLines: number; removedLines: number; error?: string } {
  let leftText = left;
  let rightText = right;

  if (normalizeJson) {
    const l = parseAndFormatJson(left, 2, true);
    const r = parseAndFormatJson(right, 2, true);
    if (!l.valid || !r.valid) {
      return {
        changes: [],
        addedLines: 0,
        removedLines: 0,
        error: !l.valid
          ? `Left JSON error: ${l.error}`
          : `Right JSON error: ${r.error}`,
      };
    }
    leftText = l.formatted ?? left;
    rightText = r.formatted ?? right;
  }

  const changes = diffLines(leftText, rightText);
  let addedLines = 0;
  let removedLines = 0;
  for (const part of changes) {
    const count = part.count ?? 0;
    if (part.added) addedLines += count;
    if (part.removed) removedLines += count;
  }
  return { changes, addedLines, removedLines };
}

export function jsonToYaml(jsonText: string, indent = 2): string {
  const parsed: unknown = JSON.parse(jsonText);
  return yamlDump(parsed, { indent, noRefs: true, lineWidth: 100 });
}

export function yamlToJson(yamlText: string, indent = 2): string {
  const parsed: unknown = yamlLoad(yamlText);
  return JSON.stringify(parsed, null, indent);
}

export function formatXmlString(xmlText: string, indentSize = 2): { valid: boolean; output: string; error?: string } {
  const trimmed = xmlText.trim();
  if (!trimmed) return { valid: true, output: "" };

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, "application/xml");
  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    return {
      valid: false,
      output: xmlText,
      error: parserError.textContent?.trim() || "XML syntax error.",
    };
  }

  const serialized = new XMLSerializer().serializeToString(doc);
  const tokens = serialized.replace(/>\s*</g, "><").split(/(<[^>]+>)/g).filter(Boolean);
  let depth = 0;
  const pad = " ".repeat(indentSize);
  const lines: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i] ?? "";
    const next = tokens[i + 1];
    const afterNext = tokens[i + 2];

    if (token.startsWith("</")) {
      depth = Math.max(0, depth - 1);
      lines.push(`${pad.repeat(depth)}${token}`);
    } else if (token.startsWith("<?") || token.startsWith("<!")) {
      lines.push(`${pad.repeat(depth)}${token}`);
    } else if (token.startsWith("<") && token.endsWith("/>")) {
      lines.push(`${pad.repeat(depth)}${token}`);
    } else if (
      token.startsWith("<") &&
      next &&
      !next.startsWith("<") &&
      afterNext === `</${token.slice(1).split(/[\s>]/)[0]}>`
    ) {
      lines.push(`${pad.repeat(depth)}${token}${next}${afterNext}`);
      i += 2;
    } else if (token.startsWith("<")) {
      lines.push(`${pad.repeat(depth)}${token}`);
      depth += 1;
    } else {
      const clean = token.trim();
      if (clean) lines.push(`${pad.repeat(depth)}${clean}`);
    }
  }

  return { valid: true, output: lines.join("\n") };
}

export function minifyXmlString(xmlText: string): { valid: boolean; output: string; error?: string } {
  const formatted = formatXmlString(xmlText, 2);
  if (!formatted.valid) return formatted;
  return {
    valid: true,
    output: formatted.output
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/>\s+</g, "><")
      .trim(),
  };
}

export function formatCodeSnippet(
  code: string,
  lang: "html" | "css" | "javascript",
  mode: "beautify" | "minify",
): string {
  if (mode === "minify") {
    if (lang === "css") {
      return code
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\s+/g, " ")
        .replace(/\s*([{}:;,])\s*/g, "$1")
        .replace(/;}/g, "}")
        .trim();
    }
    if (lang === "html") {
      return code
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/>\s+</g, "><")
        .replace(/\s{2,}/g, " ")
        .trim();
    }
    return code
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/\s*\n\s*/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  if (lang === "css") {
    const clean = code
      .replace(/\s*\{\s*/g, " {\n  ")
      .replace(/;\s*/g, ";\n  ")
      .replace(/\s*\}\s*/g, "\n}\n\n")
      .replace(/\n\s+\n}/g, "\n}");
    return clean.trim();
  }

  if (lang === "html") {
    const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
    const tokens = code.replace(/>\s+</g, "><").split(/(<[^>]+>)/g).filter(Boolean);
    let depth = 0;
    const out: string[] = [];
    for (const tok of tokens) {
      if (tok.startsWith("</")) {
        depth = Math.max(0, depth - 1);
        out.push(`${"  ".repeat(depth)}${tok}`);
      } else if (tok.startsWith("<")) {
        const tagMatch = /^<([a-zA-Z0-9-]+)/.exec(tok);
        const tagName = (tagMatch?.[1] ?? "").toLowerCase();
        out.push(`${"  ".repeat(depth)}${tok}`);
        if (!tok.endsWith("/>") && !tok.startsWith("<!") && !voidTags.has(tagName)) {
          depth += 1;
        }
      } else if (tok.trim()) {
        out.push(`${"  ".repeat(depth)}${tok.trim()}`);
      }
    }
    return out.join("\n");
  }

  // Lightweight JS indentation formatter
  const lines = code
    .replace(/\{/g, "{\n")
    .replace(/\}/g, "\n}\n")
    .replace(/;\s*/g, ";\n")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let depth = 0;
  return lines
    .map((line) => {
      if (line.startsWith("}")) depth = Math.max(0, depth - 1);
      const formatted = `${"  ".repeat(depth)}${line}`;
      if (line.endsWith("{")) depth += 1;
      return formatted;
    })
    .join("\n");
}

export type SqlDialect = "sql" | "postgresql" | "mysql" | "sqlite" | "tsql" | "bigquery";

export function formatSqlString(
  query: string,
  dialect: SqlDialect = "sql",
  uppercase = true,
): string {
  return formatSqlQuery(query, {
    language: dialect,
    keywordCase: uppercase ? "upper" : "preserve",
    tabWidth: 2,
  });
}

export function minifySqlString(query: string): string {
  return query
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface RegexMatchDetail {
  index: number;
  value: string;
  groups: string[];
}

export function evaluateRegex(
  pattern: string,
  flags: string,
  text: string,
): { valid: boolean; error?: string; matches: RegexMatchDetail[]; explanation: string[] } {
  if (!pattern) {
    return { valid: true, matches: [], explanation: [] };
  }

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid regular expression.",
      matches: [],
      explanation: [],
    };
  }

  const matches: RegexMatchDetail[] = [];
  if (regex.global) {
    let m: RegExpExecArray | null;
    let safety = 0;
    while ((m = regex.exec(text)) !== null && safety < 1000) {
      matches.push({
        index: m.index,
        value: m[0] ?? "",
        groups: m.slice(1).map((g) => g ?? ""),
      });
      if ((m[0]?.length ?? 0) === 0) {
        regex.lastIndex += 1;
      }
      safety += 1;
    }
  } else {
    const m = regex.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        value: m[0] ?? "",
        groups: m.slice(1).map((g) => g ?? ""),
      });
    }
  }

  const explanation = explainRegexTokens(pattern);
  return { valid: true, matches, explanation };
}

export function explainRegexTokens(pattern: string): string[] {
  const notes: string[] = [];
  if (pattern.includes("^")) notes.push("`^` — Anchors match at the start of text/line.");
  if (pattern.includes("$")) notes.push("`$` — Anchors match at the end of text/line.");
  if (pattern.includes("\\d")) notes.push("`\\d` — Matches any ASCII digit `[0-9]`.");
  if (pattern.includes("\\w")) notes.push("`\\w` — Matches word characters `[A-Za-z0-9_]`.");
  if (pattern.includes("\\s")) notes.push("`\\s` — Matches whitespace (space, tab, newline).");
  if (pattern.includes("\\b")) notes.push("`\\b` — Matches a word boundary.");
  if (pattern.includes("+")) notes.push("`+` — Quantifier: 1 or more times.");
  if (pattern.includes("*")) notes.push("`*` — Quantifier: 0 or more times.");
  if (pattern.includes("?")) notes.push("`?` — Optional (0 or 1) or lazy quantifier.");
  if (/\([^?]/.test(pattern)) notes.push("`(...)` — Capturing group.");
  if (/\(\?:/.test(pattern)) notes.push("`(?:...)` — Non-capturing group.");
  if (/\[[^\]]+\]/.test(pattern)) notes.push("`[...]` — Character class matching one character from set.");
  if (/\{\d+(,\d*)?\}/.test(pattern)) notes.push("`{m,n}` — Bounded repetition range.");
  if (pattern.includes("|")) notes.push("`|` — Alternation (logical OR).");
  if (notes.length === 0) notes.push("Matches literal character sequence.");
  return notes;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signatureB64: string;
  signingInput: string;
  algorithm: string;
  expirySummary?: string;
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  const norm = b64Url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? "" : "=".repeat(4 - (norm.length % 4));
  const binary = atob(norm + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function decodeJwtToken(token: string): DecodedJwt {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("JWT must contain 3 dot-separated segments (header.payload.signature).");
  }
  const [hStr, pStr, sigStr] = parts as [string, string, string];
  const decoder = new TextDecoder();
  const header = JSON.parse(decoder.decode(base64UrlToBytes(hStr))) as Record<string, unknown>;
  const payload = JSON.parse(decoder.decode(base64UrlToBytes(pStr))) as Record<string, unknown>;

  let expirySummary: string | undefined;
  if (typeof payload.exp === "number") {
    const expMs = payload.exp * 1000;
    const expired = Date.now() > expMs;
    expirySummary = `${expired ? "Expired" : "Expires"} at ${new Date(expMs).toISOString()}`;
  }

  return {
    header,
    payload,
    signatureB64: sigStr,
    signingInput: `${hStr}.${pStr}`,
    algorithm: typeof header.alg === "string" ? header.alg : "unknown",
    expirySummary,
  };
}

export async function verifyJwtHmacSignature(
  decoded: DecodedJwt,
  secret: string,
): Promise<{ verified: boolean; detail: string }> {
  const algMap: Record<string, string> = {
    HS256: "SHA-256",
    HS384: "SHA-384",
    HS512: "SHA-512",
  };
  const hashName = algMap[decoded.algorithm];
  if (!hashName) {
    return {
      verified: false,
      detail: `Only HS256/HS384/HS512 secrets can be verified locally here (token uses ${decoded.algorithm}).`,
    };
  }
  if (!secret) {
    return { verified: false, detail: "Provide a shared HMAC secret to verify." };
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: hashName },
    false,
    ["verify"],
  );
  const sigBytes = base64UrlToBytes(decoded.signatureB64);
  const verified = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes.buffer as ArrayBuffer,
    enc.encode(decoded.signingInput),
  );
  return {
    verified,
    detail: verified
      ? `HMAC-${decoded.algorithm} signature matches provided secret.`
      : `Signature mismatch for provided secret.`,
  };
}

export function generateBatchIds(
  kind: "uuid" | "ulid",
  count: number,
  options: { uppercase?: boolean; noHyphens?: boolean } = {},
): string[] {
  const safeCount = Math.max(1, Math.min(200, Math.floor(count)));
  const out: string[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    let val = kind === "uuid" ? crypto.randomUUID() : ulid();
    if (options.noHyphens) val = val.replace(/-/g, "");
    if (options.uppercase) val = val.toUpperCase();
    out.push(val);
  }
  return out;
}

function expandCronField(field: string, min: number, max: number): Set<number> {
  const values = new Set<number>();
  const parts = field.split(",");
  for (const part of parts) {
    const stepSplit = part.split("/");
    if (stepSplit.length > 2) throw new Error(`Invalid cron step "${part}"`);
    const rangeExpr = stepSplit[0] ?? "*";
    const step = stepSplit[1] ? Number(stepSplit[1]) : 1;
    if (!Number.isInteger(step) || step < 1) throw new Error(`Invalid cron step "${part}"`);

    let start = min;
    let end = max;
    if (rangeExpr !== "*") {
      if (rangeExpr.includes("-")) {
        const [a, b] = rangeExpr.split("-").map(Number);
        if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b) || a < min || b > max || a > b) {
          throw new Error(`Invalid cron range "${part}"`);
        }
        start = a;
        end = b;
      } else {
        const single = Number(rangeExpr);
        if (Number.isNaN(single) || single < min || single > max) {
          throw new Error(`Value "${part}" out of bounds [${min}-${max}]`);
        }
        start = single;
        end = stepSplit[1] ? max : single;
      }
    }
    for (let v = start; v <= end; v += step) {
      values.add(v);
    }
  }
  return values;
}

export function parseCronExpression(expr: string, fromDate = new Date(), nextCount = 8): {
  valid: boolean;
  summary: string;
  nextRuns: Date[];
  error?: string;
} {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) {
    return {
      valid: false,
      summary: "",
      nextRuns: [],
      error: "Expected 5 fields: minute hour day-of-month month day-of-week.",
    };
  }
  const [fMin, fHour, fDom, fMon, fDow] = fields as [string, string, string, string, string];
  try {
    const mins = expandCronField(fMin, 0, 59);
    const hours = expandCronField(fHour, 0, 23);
    const doms = expandCronField(fDom, 1, 31);
    const months = expandCronField(fMon, 1, 12);
    const dows = expandCronField(fDow.replace(/\b7\b/g, "0"), 0, 6);

    const domWild = fDom === "*";
    const dowWild = fDow === "*";

    const nextRuns: Date[] = [];
    const cursor = new Date(fromDate.getTime());
    cursor.setSeconds(0, 0);
    cursor.setMinutes(cursor.getMinutes() + 1);

    // Search up to 366 days ahead (max ~527,040 minutes, fast stepped search)
    let iterations = 0;
    while (nextRuns.length < nextCount && iterations < 530_000) {
      const m = cursor.getMonth() + 1;
      if (!months.has(m)) {
        cursor.setMonth(cursor.getMonth() + 1, 1);
        cursor.setHours(0, 0, 0, 0);
        iterations += 1440;
        continue;
      }
      const domMatch = doms.has(cursor.getDate());
      const dowMatch = dows.has(cursor.getDay());
      const dayMatches = domWild && dowWild ? true : domWild ? dowMatch : dowWild ? domMatch : domMatch || dowMatch;

      if (!dayMatches) {
        cursor.setDate(cursor.getDate() + 1);
        cursor.setHours(0, 0, 0, 0);
        iterations += 1440;
        continue;
      }

      if (!hours.has(cursor.getHours())) {
        cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
        iterations += 60;
        continue;
      }

      if (mins.has(cursor.getMinutes())) {
        nextRuns.push(new Date(cursor.getTime()));
      }
      cursor.setMinutes(cursor.getMinutes() + 1);
      iterations += 1;
    }

    const summary = `Minute [${fMin}], Hour [${fHour}], Day of Month [${fDom}], Month [${fMon}], Weekday [${fDow}]`;
    return { valid: true, summary, nextRuns };
  } catch (err) {
    return {
      valid: false,
      summary: "",
      nextRuns: [],
      error: err instanceof Error ? err.message : "Invalid cron expression.",
    };
  }
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function base64ToUtf8(b64: string): string {
  const clean = b64.trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function convertNumberBase(value: string, fromBase: 2 | 8 | 10 | 16): {
  bin: string;
  oct: string;
  dec: string;
  hex: string;
} {
  const clean = value.trim().replace(/^0[bxo]/i, "");
  if (!clean) throw new Error("Enter an integer value.");
  const validRegex: Record<number, RegExp> = {
    2: /^-?[01]+$/,
    8: /^-?[0-7]+$/,
    10: /^-?[0-9]+$/,
    16: /^-?[0-9a-fA-F]+$/,
  };
  if (!validRegex[fromBase]?.test(clean)) {
    throw new Error(`Invalid base-${fromBase} integer.`);
  }
  const neg = clean.startsWith("-");
  const absStr = neg ? clean.slice(1) : clean;
  let big = 0n;
  const radix = BigInt(fromBase);
  for (const ch of absStr) {
    big = big * radix + BigInt(parseInt(ch, fromBase));
  }
  if (neg) big = -big;
  return {
    bin: big.toString(2),
    oct: big.toString(8),
    dec: big.toString(10),
    hex: big.toString(16).toUpperCase(),
  };
}

export function slugifyText(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

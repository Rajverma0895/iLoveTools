import type { DetectedFileInfo } from "@/types/processing";
import type { FileKind } from "@/types/tools";

export const RECOMMENDATIONS_BY_KIND: Record<FileKind, string[]> = {
  image: [
    "image-compressor",
    "image-resizer",
    "image-converter",
    "image-cropper",
    "image-metadata-remover",
    "image-palette-extractor",
  ],
  pdf: [
    "pdf-compressor",
    "pdf-merge",
    "pdf-split",
    "pdf-to-text",
    "pdf-to-images",
    "pdf-page-organizer",
  ],
  json: [
    "json-formatter",
    "json-compare",
    "json-yaml-converter",
    "csv-json-converter",
    "json-tree-viewer",
  ],
  csv: [
    "csv-viewer",
    "csv-json-converter",
    "dataset-statistics",
    "data-cleaner",
    "data-chart-generator",
    "spreadsheet-preview",
  ],
  xml: ["xml-formatter", "json-compare", "file-checksum"],
  svg: ["svg-optimizer", "favicon-generator", "image-converter"],
  zip: ["zip-extractor", "file-checksum", "file-type-detector"],
  markdown: ["markdown-preview", "word-counter", "html-to-text", "json-compare"],
  html: ["code-formatter", "html-to-text", "json-compare", "file-checksum"],
  text: [
    "word-counter",
    "text-cleaner",
    "line-tools",
    "find-and-replace",
    "json-compare",
  ],
  audio: [
    "audio-inspector-waveform",
    "audio-trimmer-normalizer",
    "gif-inspector",
  ],
  video: [
    "video-metadata-inspector",
    "video-to-gif",
    "gif-inspector",
  ],
  binary: ["file-type-detector", "file-checksum", "binary-hex-viewer", "zip-creator"],
  unknown: ["file-type-detector", "file-checksum", "binary-hex-viewer", "random-generator"],
};

function matchesBytes(bytes: Uint8Array, offset: number, pattern: number[]): boolean {
  if (bytes.length < offset + pattern.length) return false;
  for (let i = 0; i < pattern.length; i += 1) {
    if (bytes[offset + i] !== pattern[i]) return false;
  }
  return true;
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  const slice = bytes.subarray(start, Math.min(bytes.length, start + length));
  return String.fromCharCode(...slice);
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

function looksLikeText(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return true;
  let suspiciousControl = 0;
  const checkLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < checkLen; i += 1) {
    const b = bytes[i] ?? 0;
    if (b === 0) return false;
    if (b < 0x09 || (b > 0x0d && b < 0x20)) {
      suspiciousControl += 1;
    }
  }
  return suspiciousControl / checkLen < 0.02;
}

function sniffTextKind(text: string, ext: string): { kind: FileKind; mime: string } {
  const trimmed = text.trimStart();
  const lower = trimmed.slice(0, 512).toLowerCase();

  if (lower.startsWith("<svg") || (lower.startsWith("<?xml") && lower.includes("<svg"))) {
    return { kind: "svg", mime: "image/svg+xml" };
  }
  if (lower.startsWith("<!doctype html") || lower.startsWith("<html")) {
    return { kind: "html", mime: "text/html" };
  }
  if (lower.startsWith("<?xml") || (ext === "xml" && trimmed.startsWith("<"))) {
    return { kind: "xml", mime: "application/xml" };
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(text);
      return { kind: "json", mime: "application/json" };
    } catch {
      if (ext === "json") return { kind: "json", mime: "application/json" };
    }
  }
  if (ext === "csv" || ext === "tsv") {
    return { kind: "csv", mime: ext === "tsv" ? "text/tab-separated-values" : "text/csv" };
  }
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2) {
    const firstCommas = (lines[0]?.match(/,/g) ?? []).length;
    const secondCommas = (lines[1]?.match(/,/g) ?? []).length;
    if (firstCommas >= 1 && firstCommas === secondCommas) {
      return { kind: "csv", mime: "text/csv" };
    }
  }
  if (ext === "md" || ext === "markdown" || /^#{1,6}\s+\S/m.test(trimmed)) {
    return { kind: "markdown", mime: "text/markdown" };
  }
  return { kind: "text", mime: "text/plain" };
}

export function detectSignatureFromBytes(
  bytes: Uint8Array,
  filename = "",
  declaredMime = "",
): {
  kind: FileKind;
  detectedMime: string;
  confidence: "signature" | "content" | "extension" | "fallback";
  summary: string;
} {
  const ext = getExtension(filename);

  // PNG
  if (matchesBytes(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { kind: "image", detectedMime: "image/png", confidence: "signature", summary: "PNG image (magic signature verified)" };
  }
  // JPEG
  if (matchesBytes(bytes, 0, [0xff, 0xd8, 0xff])) {
    return { kind: "image", detectedMime: "image/jpeg", confidence: "signature", summary: "JPEG image (magic signature verified)" };
  }
  // GIF
  if (matchesBytes(bytes, 0, [0x47, 0x49, 0x46, 0x38])) {
    return { kind: "image", detectedMime: "image/gif", confidence: "signature", summary: "GIF image (magic signature verified)" };
  }
  // BMP
  if (matchesBytes(bytes, 0, [0x42, 0x4d])) {
    return { kind: "image", detectedMime: "image/bmp", confidence: "signature", summary: "BMP bitmap image" };
  }
  // ICO
  if (matchesBytes(bytes, 0, [0x00, 0x00, 0x01, 0x00])) {
    return { kind: "image", detectedMime: "image/x-icon", confidence: "signature", summary: "ICO icon image" };
  }
  // RIFF container (WebP or WAV)
  if (readAscii(bytes, 0, 4) === "RIFF") {
    const sub = readAscii(bytes, 8, 4);
    if (sub === "WEBP") {
      return { kind: "image", detectedMime: "image/webp", confidence: "signature", summary: "WebP image (RIFF/WEBP verified)" };
    }
    if (sub === "WAVE") {
      return { kind: "audio", detectedMime: "audio/wav", confidence: "signature", summary: "WAV audio (RIFF/WAVE verified)" };
    }
  }
  // PDF
  if (readAscii(bytes, 0, 5) === "%PDF-") {
    return { kind: "pdf", detectedMime: "application/pdf", confidence: "signature", summary: "PDF document (%PDF- verified)" };
  }
  // ZIP / OOXML
  if (
    matchesBytes(bytes, 0, [0x50, 0x4b, 0x03, 0x04]) ||
    matchesBytes(bytes, 0, [0x50, 0x4b, 0x05, 0x06])
  ) {
    if (ext === "xlsx") {
      return {
        kind: "csv",
        detectedMime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        confidence: "signature",
        summary: "Excel XLSX spreadsheet (OOXML container)",
      };
    }
    return { kind: "zip", detectedMime: "application/zip", confidence: "signature", summary: "ZIP archive (PK signature verified)" };
  }
  // OGG / FLAC / MP3
  if (readAscii(bytes, 0, 4) === "OggS") {
    return { kind: "audio", detectedMime: "audio/ogg", confidence: "signature", summary: "OGG audio stream" };
  }
  if (readAscii(bytes, 0, 4) === "fLaC") {
    return { kind: "audio", detectedMime: "audio/flac", confidence: "signature", summary: "FLAC lossless audio" };
  }
  if (
    readAscii(bytes, 0, 3) === "ID3" ||
    matchesBytes(bytes, 0, [0xff, 0xfb]) ||
    matchesBytes(bytes, 0, [0xff, 0xf3]) ||
    matchesBytes(bytes, 0, [0xff, 0xf2])
  ) {
    return { kind: "audio", detectedMime: "audio/mpeg", confidence: "signature", summary: "MP3 audio stream" };
  }
  // WebM / Matroska
  if (matchesBytes(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { kind: "video", detectedMime: "video/webm", confidence: "signature", summary: "WebM / Matroska video" };
  }
  // ISO BMFF (AVIF / MP4 / M4A)
  if (readAscii(bytes, 4, 4) === "ftyp") {
    const brand = readAscii(bytes, 8, 4).toLowerCase();
    if (brand === "avif" || brand === "avis") {
      return { kind: "image", detectedMime: "image/avif", confidence: "signature", summary: "AVIF image (ISO BMFF verified)" };
    }
    if (brand === "m4a ") {
      return { kind: "audio", detectedMime: "audio/mp4", confidence: "signature", summary: "M4A audio" };
    }
    return { kind: "video", detectedMime: "video/mp4", confidence: "signature", summary: "MP4 video container" };
  }

  // Text / structured text sniffing
  if (looksLikeText(bytes)) {
    const sample = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const sniffed = sniffTextKind(sample, ext);
    return {
      kind: sniffed.kind,
      detectedMime: sniffed.mime,
      confidence: "content",
      summary: `UTF-8 ${sniffed.kind.toUpperCase()} content`,
    };
  }

  if (declaredMime.startsWith("audio/")) {
    return { kind: "audio", detectedMime: declaredMime, confidence: "extension", summary: "Audio file (declared MIME)" };
  }
  if (declaredMime.startsWith("video/")) {
    return { kind: "video", detectedMime: declaredMime, confidence: "extension", summary: "Video file (declared MIME)" };
  }

  return {
    kind: "binary",
    detectedMime: declaredMime || "application/octet-stream",
    confidence: "fallback",
    summary: "Binary file",
  };
}

export async function inspectFile(file: File): Promise<DetectedFileInfo> {
  const slice = file.slice(0, 8192);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const detected = detectSignatureFromBytes(bytes, file.name, file.type);

  let textSample: string | undefined;
  if (
    detected.kind === "json" ||
    detected.kind === "csv" ||
    detected.kind === "xml" ||
    detected.kind === "svg" ||
    detected.kind === "html" ||
    detected.kind === "markdown" ||
    detected.kind === "text"
  ) {
    textSample = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }

  let dimensions: { width: number; height: number } | undefined;
  if (detected.kind === "image" && typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      dimensions = { width: bmp.width, height: bmp.height };
      bmp.close();
    } catch {
      // Malformed image or unsupported browser codec
    }
  }

  const baseRecommended = RECOMMENDATIONS_BY_KIND[detected.kind] ?? RECOMMENDATIONS_BY_KIND.unknown;

  return {
    file,
    name: file.name,
    size: file.size,
    declaredMime: file.type || "unknown",
    detectedMime: detected.detectedMime,
    extension: getExtension(file.name),
    kind: detected.kind,
    confidence: detected.confidence,
    summary: detected.summary,
    recommendedToolIds: baseRecommended,
    dimensions,
    textSample,
  };
}

export function recommendToolsForPastedText(text: string): {
  detectedLabel: string;
  toolIds: string[];
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { detectedLabel: "Empty text", toolIds: ["word-counter", "text-cleaner"] };
  }
  // JWT check: 3 base64url segments separated by dots
  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
    return {
      detectedLabel: "JWT Token",
      toolIds: ["jwt-decoder", "number-base-slug", "hash-hmac-generator"],
    };
  }
  // Hex color check
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return {
      detectedLabel: "HEX Color",
      toolIds: ["color-picker", "contrast-checker", "design-token-generator"],
    };
  }
  // URL check
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return {
      detectedLabel: "URL",
      toolIds: ["qr-code-generator", "utm-builder", "number-base-slug"],
    };
  }
  // JSON check
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(trimmed);
      return {
        detectedLabel: "Valid JSON",
        toolIds: ["json-formatter", "csv-json-converter", "json-yaml-converter", "json-tree-viewer"],
      };
    } catch {
      return {
        detectedLabel: "JSON-like text (contains syntax errors)",
        toolIds: ["json-formatter", "json-compare"],
      };
    }
  }
  // SVG / XML / HTML
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("<svg")) {
    return {
      detectedLabel: "SVG Markup",
      toolIds: ["svg-optimizer", "favicon-generator", "random-generator"],
    };
  }
  if (lower.startsWith("<?xml") || (trimmed.startsWith("<") && trimmed.endsWith(">"))) {
    return {
      detectedLabel: "XML / HTML Markup",
      toolIds: ["xml-formatter", "code-formatter", "html-to-text"],
    };
  }
  // CSV check
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2 && (lines[0]?.includes(",") || lines[0]?.includes("\t"))) {
    return {
      detectedLabel: "Tabular CSV / TSV",
      toolIds: ["csv-viewer", "csv-json-converter", "dataset-statistics", "data-cleaner"],
    };
  }
  // Markdown check
  if (/^#{1,6}\s+|\*\*[^*]+\*\*|```/m.test(trimmed)) {
    return {
      detectedLabel: "Markdown",
      toolIds: ["markdown-preview", "word-counter", "text-cleaner"],
    };
  }

  return {
    detectedLabel: "Plain Text",
    toolIds: [
      "word-counter",
      "case-converter",
      "text-cleaner",
      "line-tools",
      "hash-hmac-generator",
      "number-base-slug",
    ],
  };
}

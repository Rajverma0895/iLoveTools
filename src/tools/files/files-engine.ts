import { siteConfig } from "@/config/site";

// Standard IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32Hex(bytes: Uint8Array): string {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const idx = (crc ^ (bytes[i] ?? 0)) & 0xff;
    crc = (CRC32_TABLE[idx] ?? 0) ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeFileChecksums(buffer: ArrayBuffer): Promise<{
  sha256: string;
  sha384: string;
  sha512: string;
  sha1: string;
  crc32: string;
}> {
  const [d256, d384, d512, d1] = await Promise.all([
    crypto.subtle.digest("SHA-256", buffer),
    crypto.subtle.digest("SHA-384", buffer),
    crypto.subtle.digest("SHA-512", buffer),
    crypto.subtle.digest("SHA-1", buffer),
  ]);

  return {
    sha256: bytesToHex(new Uint8Array(d256)),
    sha384: bytesToHex(new Uint8Array(d384)),
    sha512: bytesToHex(new Uint8Array(d512)),
    sha1: bytesToHex(new Uint8Array(d1)),
    crc32: computeCrc32Hex(new Uint8Array(buffer)),
  };
}

export async function createZipArchive(
  entries: Array<{ path: string; data: Blob | ArrayBuffer | Uint8Array | string }>,
  compressionLevel: 0 | 1 | 6 | 9 = 6,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  for (const entry of entries) {
    const safePath = entry.path.replace(/^\/+/, "").replace(/\.\.\//g, "");
    if (!safePath) continue;
    zip.file(safePath, entry.data);
  }

  return zip.generateAsync(
    {
      type: "blob",
      compression: compressionLevel === 0 ? "STORE" : "DEFLATE",
      compressionOptions: compressionLevel === 0 ? undefined : { level: compressionLevel },
    },
    (meta) => {
      onProgress?.(Math.round(meta.percent));
    },
  );
}

export interface ZipEntryInfo {
  name: string;
  dir: boolean;
  date: Date;
  uncompressedSize: number;
  compressedSize: number;
}

export async function inspectZipArchive(buffer: ArrayBuffer): Promise<{
  entries: ZipEntryInfo[];
  totalUncompressed: number;
  exceedsSafetyLimits: boolean;
  limitReason?: string;
}> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);
  const entries: ZipEntryInfo[] = [];
  let totalUncompressed = 0;

  zip.forEach((relativePath, file) => {
    const internalData = file as unknown as {
      _data?: { uncompressedSize?: number; compressedSize?: number };
    };
    const uncompressedSize = internalData._data?.uncompressedSize ?? 0;
    const compressedSize = internalData._data?.compressedSize ?? 0;
    totalUncompressed += uncompressedSize;
    entries.push({
      name: relativePath,
      dir: file.dir,
      date: file.date,
      uncompressedSize,
      compressedSize,
    });
  });

  const maxEntries = siteConfig.limits.maxZipExtractEntries;
  const maxBytes = siteConfig.limits.maxZipExtractMb * 1024 * 1024;
  let exceedsSafetyLimits = false;
  let limitReason: string | undefined;

  if (entries.length > maxEntries) {
    exceedsSafetyLimits = true;
    limitReason = `Archive contains ${entries.length} entries, exceeding the ${maxEntries}-entry safety limit.`;
  } else if (totalUncompressed > maxBytes) {
    exceedsSafetyLimits = true;
    limitReason = `Uncompressed size exceeds the ${siteConfig.limits.maxZipExtractMb} MB decompression safety limit.`;
  }

  return { entries, totalUncompressed, exceedsSafetyLimits, limitReason };
}

export async function extractZipEntryBlob(buffer: ArrayBuffer, entryName: string): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);
  const file = zip.file(entryName);
  if (!file) throw new Error(`Entry "${entryName}" not found in archive.`);
  const maxBytes = siteConfig.limits.maxZipExtractMb * 1024 * 1024;
  const bytes = await file.async("uint8array");
  if (bytes.byteLength > maxBytes) {
    throw new Error("Entry exceeds safe decompression memory limit.");
  }
  return new Blob([bytes.buffer as ArrayBuffer]);
}

export function formatHexDumpLines(bytes: Uint8Array, baseOffset = 0): Array<{
  offset: string;
  hex: string;
  ascii: string;
}> {
  const rows: Array<{ offset: string; hex: string; ascii: string }> = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + 16));
    const offset = (baseOffset + i).toString(16).toUpperCase().padStart(8, "0");
    const hexParts: string[] = [];
    let ascii = "";
    for (let j = 0; j < 16; j += 1) {
      if (j < slice.length) {
        const b = slice[j] ?? 0;
        hexParts.push(b.toString(16).toUpperCase().padStart(2, "0"));
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".";
      } else {
        hexParts.push("  ");
        ascii += " ";
      }
    }
    rows.push({
      offset,
      hex: `${hexParts.slice(0, 8).join(" ")}  ${hexParts.slice(8).join(" ")}`,
      ascii,
    });
  }
  return rows;
}

export function applyBatchRenameRules(
  filenames: string[],
  rules: {
    find: string;
    replace: string;
    prefix: string;
    suffix: string;
    numbering: boolean;
    startIndex: number;
    caseTransform: "keep" | "lower" | "slug";
  },
): string[] {
  return filenames.map((original, idx) => {
    const dotIdx = original.lastIndexOf(".");
    const hasExt = dotIdx > 0;
    let stem = hasExt ? original.slice(0, dotIdx) : original;
    const ext = hasExt ? original.slice(dotIdx) : "";

    if (rules.find) {
      stem = stem.split(rules.find).join(rules.replace);
    }
    if (rules.caseTransform === "lower") {
      stem = stem.toLowerCase();
    } else if (rules.caseTransform === "slug") {
      stem = stem
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }
    const indexPart = rules.numbering
      ? `-${String(rules.startIndex + idx).padStart(3, "0")}`
      : "";
    return `${rules.prefix}${stem || "file"}${rules.suffix}${indexPart}${ext}`;
  });
}

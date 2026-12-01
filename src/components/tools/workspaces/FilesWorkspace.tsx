"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, Download, FileCheck2, Trash2 } from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { inspectFile } from "@/features/file-detection/detect-file";
import {
  applyBatchRenameRules,
  computeFileChecksums,
  createZipArchive,
  extractZipEntryBlob,
  formatHexDumpLines,
  inspectZipArchive,
  type ZipEntryInfo,
} from "@/tools/files/files-engine";
import { getToolById } from "@/tools/registry";
import { downloadBlob } from "@/lib/processing/file-io";
import { formatBytes } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { DetectedFileInfo } from "@/types/processing";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function FilesWorkspace({ tool, initialFiles }: ToolWorkspaceProps) {
  const notify = useWorkspaceStore((s) => s.notify);

  const [files, setFiles] = React.useState<File[]>([]);
  const [detectedInfos, setDetectedInfos] = React.useState<DetectedFileInfo[]>([]);
  const [checksumResults, setChecksumResults] = React.useState<
    Array<{ name: string; size: number; sha256: string; sha384: string; sha512: string; sha1: string; crc32: string }>
  >([]);
  const [expectedHash, setExpectedHash] = React.useState("");

  // ZIP creator
  const [archiveName, setArchiveName] = React.useState("nexus-archive.zip");
  const [compressionLevel, setCompressionLevel] = React.useState<0 | 1 | 6 | 9>(6);
  const [zipProgress, setZipProgress] = React.useState(0);

  // ZIP extractor
  const [zipBuffer, setZipBuffer] = React.useState<ArrayBuffer | null>(null);
  const [zipEntries, setZipEntries] = React.useState<ZipEntryInfo[]>([]);
  const [zipSafetyError, setZipSafetyError] = React.useState("");

  // Binary hex viewer
  const [hexPage, setHexPage] = React.useState(0);
  const [hexRows, setHexRows] = React.useState<Array<{ offset: string; hex: string; ascii: string }>>([]);

  // Batch renamer
  const [renameFind, setRenameFind] = React.useState("");
  const [renameReplace, setRenameReplace] = React.useState("");
  const [renamePrefix, setRenamePrefix] = React.useState("");
  const [renameSuffix, setRenameSuffix] = React.useState("");
  const [renameNumbering, setRenameNumbering] = React.useState(false);
  const [renameStart, setRenameStart] = React.useState(1);
  const [renameCase, setRenameCase] = React.useState<"keep" | "lower" | "slug">("keep");

  const loadFiles = React.useCallback(
    async (incoming: File[]) => {
      if (incoming.length === 0) return;
      const singleMode =
        tool.id === "zip-extractor" || tool.id === "binary-hex-viewer";
      const nextFiles = singleMode ? [incoming[0]!] : incoming;
      setFiles((prev) => (singleMode ? nextFiles : [...prev, ...nextFiles]));

      if (tool.id === "file-type-detector") {
        const infos = await Promise.all(nextFiles.map((f) => inspectFile(f)));
        setDetectedInfos((prev) => [...prev, ...infos]);
      } else if (tool.id === "file-checksum") {
        const results = await Promise.all(
          nextFiles.map(async (f) => {
            const hashes = await computeFileChecksums(await f.arrayBuffer());
            return { name: f.name, size: f.size, ...hashes };
          }),
        );
        setChecksumResults((prev) => [...prev, ...results]);
      } else if (tool.id === "zip-extractor" && nextFiles[0]) {
        try {
          setZipSafetyError("");
          const buf = await nextFiles[0].arrayBuffer();
          const info = await inspectZipArchive(buf);
          setZipBuffer(buf);
          setZipEntries(info.entries);
          if (info.exceedsSafetyLimits) {
            setZipSafetyError(info.limitReason ?? "Archive exceeds safety bounds.");
          }
        } catch {
          setZipSafetyError("Could not open archive (file may be corrupted or unsupported).");
          setZipEntries([]);
        }
      } else if (tool.id === "binary-hex-viewer" && nextFiles[0]) {
        setHexPage(0);
      }
    },
    [tool.id],
  );

  React.useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadFiles(initialFiles);
    });
    return () => {
      active = false;
    };
  }, [initialFiles, loadFiles]);

  // Load 512-byte slice for binary hex viewer
  React.useEffect(() => {
    if (tool.id !== "binary-hex-viewer") return;
    const f = files[0];
    if (!f) return;
    let active = true;
    const start = hexPage * 512;
    f.slice(start, start + 512)
      .arrayBuffer()
      .then((buf) => {
        if (active) setHexRows(formatHexDumpLines(new Uint8Array(buf), start));
      })
      .catch(() => {
        if (active) setHexRows([]);
      });
    return () => {
      active = false;
    };
  }, [files, hexPage, tool.id]);

  return (
    <div className="space-y-6">
      <ToolFileDropzone
        accept={tool.id === "zip-extractor" ? ".zip,application/zip" : undefined}
        multiple={tool.id !== "zip-extractor" && tool.id !== "binary-hex-viewer"}
        label={
          tool.id === "zip-extractor"
            ? "Drop a .zip archive to inspect and extract safely"
            : "Drop file(s) to inspect or process locally"
        }
        onFiles={(f) => void loadFiles(f)}
        compact={files.length > 0}
      />

      {tool.id === "file-type-detector" && detectedInfos.length > 0 ? (
        <div className="space-y-4">
          {detectedInfos.map((info, idx) => (
            <Card key={`${info.name}-${idx}`}>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
                  <span className="font-medium text-sm">{info.name}</span>
                  <Badge tone="neutral">{formatBytes(info.size)}</Badge>
                  <Badge tone="success">{info.summary}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div><span className="text-[var(--text-muted)]">Detected MIME:</span> <span className="font-mono">{info.detectedMime}</span></div>
                  <div><span className="text-[var(--text-muted)]">Browser MIME:</span> <span className="font-mono">{info.declaredMime}</span></div>
                  <div><span className="text-[var(--text-muted)]">Confidence:</span> <span className="font-mono">{info.confidence}</span></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {info.recommendedToolIds.map((id) => {
                    const t = getToolById(id);
                    if (!t) return null;
                    return (
                      <Link
                        key={id}
                        href={`/tools/${t.slug}`}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 font-medium text-[var(--accent-text)] hover:border-[var(--accent)]"
                      >
                        Open {t.name} →
                      </Link>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tool.id === "zip-creator" && files.length > 0 ? (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Archive Contents ({files.length} files · {formatBytes(files.reduce((a, b) => a + b.size, 0))})</h2>
            <Button size="sm" variant="ghost" onClick={() => setFiles([])}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="zip-name" className="block text-xs text-[var(--text-secondary)]">Archive Name</label>
                <input id="zip-name" type="text" value={archiveName} onChange={(e) => setArchiveName(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              </div>
              <div>
                <label htmlFor="zip-level" className="block text-xs text-[var(--text-secondary)]">Compression Preset</label>
                <select id="zip-level" value={compressionLevel} onChange={(e) => setCompressionLevel(Number(e.target.value) as 0 | 1 | 6 | 9)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                  <option value={0}>Store (0 · Fastest)</option>
                  <option value={1}>Fast (1)</option>
                  <option value={6}>Balanced (6 · Default)</option>
                  <option value={9}>Smallest (9)</option>
                </select>
              </div>
            </div>
            <ul className="max-h-48 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded border border-[var(--border-subtle)] text-xs">
              {files.map((f, idx) => (
                <li key={`${f.name}-${idx}`} className="flex items-center justify-between px-3 py-1.5">
                  <span className="truncate font-mono">{f.webkitRelativePath || f.name}</span>
                  <span className="text-[var(--text-muted)]">{formatBytes(f.size)}</span>
                </li>
              ))}
            </ul>
            <Button
              variant="primary"
              onClick={async () => {
                const entries = files.map((f) => ({ path: f.webkitRelativePath || f.name, data: f }));
                const blob = await createZipArchive(entries, compressionLevel, setZipProgress);
                downloadBlob(blob, archiveName.endsWith(".zip") ? archiveName : `${archiveName}.zip`);
                notify("Created ZIP archive", "success");
              }}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Create &amp; Download ZIP {zipProgress > 0 && zipProgress < 100 ? `(${zipProgress}%)` : ""}</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {tool.id === "zip-extractor" && (zipEntries.length > 0 || zipSafetyError) ? (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Archive Entries ({zipEntries.filter((e) => !e.dir).length})</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {zipSafetyError ? (
              <p role="alert" className="rounded bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">{zipSafetyError}</p>
            ) : (
              <ul className="max-h-80 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded border border-[var(--border-subtle)] text-xs">
                {zipEntries.filter((e) => !e.dir).map((entry) => (
                  <li key={entry.name} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate font-mono font-medium">{entry.name}</div>
                      <div className="text-[var(--text-muted)]">
                        {formatBytes(entry.uncompressedSize)} (compressed {formatBytes(entry.compressedSize)})
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        if (!zipBuffer) return;
                        const blob = await extractZipEntryBlob(zipBuffer, entry.name);
                        const base = entry.name.split("/").pop() || "extracted-file";
                        downloadBlob(blob, base);
                      }}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Extract</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {tool.id === "file-checksum" && checksumResults.length > 0 ? (
        <div className="space-y-4">
          <div>
            <label htmlFor="expected-hash" className="block text-xs font-medium text-[var(--text-secondary)]">
              Compare against expected checksum (SHA-256 / SHA-512 / SHA-1 / CRC32)
            </label>
            <input
              id="expected-hash"
              type="text"
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value.trim().toLowerCase())}
              placeholder="Paste expected hex digest to verify…"
              className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
            />
          </div>

          {checksumResults.map((res, idx) => {
            const matches =
              expectedHash.length >= 8 &&
              [res.sha256, res.sha384, res.sha512, res.sha1, res.crc32].some((h) => h.toLowerCase() === expectedHash);
            return (
              <Card key={`${res.name}-${idx}`}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{res.name}</span>
                    <Badge tone="neutral">{formatBytes(res.size)}</Badge>
                    {expectedHash ? (
                      <Badge tone={matches ? "success" : "danger"}>{matches ? "MATCH" : "NO MATCH"}</Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {(
                    [
                      ["SHA-256", res.sha256],
                      ["SHA-384", res.sha384],
                      ["SHA-512", res.sha512],
                      ["SHA-1 (legacy)", res.sha1],
                      ["CRC32", res.crc32],
                    ] as const
                  ).map(([alg, hash]) => (
                    <div key={alg} className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5">
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--text-muted)]">{alg}: </span>
                        <span className="break-all font-mono">{hash}</span>
                      </div>
                      <CopyButton text={hash} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tool.id === "binary-hex-viewer" && files[0] ? (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">{files[0].name} ({formatBytes(files[0].size)})</h2>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={hexPage === 0} onClick={() => setHexPage((p) => p - 1)}>Prev 512B</Button>
              <span className="font-mono text-xs">Page {hexPage + 1}</span>
              <Button size="sm" variant="secondary" disabled={(hexPage + 1) * 512 >= files[0].size} onClick={() => setHexPage((p) => p + 1)}>Next 512B</Button>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto font-mono text-xs">
            <table className="w-full text-left">
              <tbody>
                {hexRows.map((row) => (
                  <tr key={row.offset}>
                    <td className="pr-4 text-[var(--accent-text)]">{row.offset}</td>
                    <td className="pr-4 whitespace-pre">{row.hex}</td>
                    <td className="whitespace-pre text-[var(--text-secondary)]">{row.ascii}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}

      {tool.id === "batch-renamer" && files.length > 0 ? (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Batch Rename Preview ({files.length} files)</h2>
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                const newNames = applyBatchRenameRules(
                  files.map((f) => f.name),
                  {
                    find: renameFind,
                    replace: renameReplace,
                    prefix: renamePrefix,
                    suffix: renameSuffix,
                    numbering: renameNumbering,
                    startIndex: renameStart,
                    caseTransform: renameCase,
                  },
                );
                const zip = await createZipArchive(
                  files.map((f, i) => ({ path: newNames[i] ?? f.name, data: f })),
                );
                downloadBlob(zip, "renamed-files.zip");
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Renamed ZIP</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <input aria-label="Find substring" type="text" value={renameFind} onChange={(e) => setRenameFind(e.target.value)} placeholder="Find…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <input aria-label="Replace with" type="text" value={renameReplace} onChange={(e) => setRenameReplace(e.target.value)} placeholder="Replace…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <select aria-label="Name case" value={renameCase} onChange={(e) => setRenameCase(e.target.value as typeof renameCase)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                <option value="keep">Keep case</option>
                <option value="lower">lowercase</option>
                <option value="slug">slug-case</option>
              </select>
              <input aria-label="Prefix" type="text" value={renamePrefix} onChange={(e) => setRenamePrefix(e.target.value)} placeholder="Prefix…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <input aria-label="Suffix" type="text" value={renameSuffix} onChange={(e) => setRenameSuffix(e.target.value)} placeholder="Suffix…" className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
              <label className="inline-flex items-center gap-2 text-xs">
                <input type="checkbox" checked={renameNumbering} onChange={(e) => setRenameNumbering(e.target.checked)} />
                <span>Append sequential index starting at</span>
                <input type="number" min={0} value={renameStart} onChange={(e) => setRenameStart(Number(e.target.value))} className="w-16 rounded border border-[var(--border-control)] px-2 py-1" />
              </label>
            </div>

            <div className="max-h-60 overflow-y-auto rounded border border-[var(--border-subtle)] text-xs">
              <table className="w-full text-left">
                <thead className="bg-[var(--bg-subtle)]">
                  <tr>
                    <th scope="col" className="px-3 py-1.5">Original</th>
                    <th scope="col" className="px-3 py-1.5">Renamed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                  {applyBatchRenameRules(
                    files.map((f) => f.name),
                    {
                      find: renameFind,
                      replace: renameReplace,
                      prefix: renamePrefix,
                      suffix: renameSuffix,
                      numbering: renameNumbering,
                      startIndex: renameStart,
                      caseTransform: renameCase,
                    },
                  ).map((newName, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-1.5 text-[var(--text-muted)]">{files[idx]?.name}</td>
                      <td className="px-3 py-1.5 font-semibold text-[var(--accent-text)]">{newName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

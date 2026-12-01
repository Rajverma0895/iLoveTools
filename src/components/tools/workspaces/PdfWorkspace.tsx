"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  addPdfPageNumbers,
  extractPdfTextPages,
  getPdfPageCount,
  imagesToPdfBuffers,
  mergePdfBuffers,
  optimizePdfLossless,
  readPdfMetadata,
  renderPdfPagesToImages,
  renderPdfPageThumbnails,
  reorganizePdfBuffer,
  splitPdfBuffer,
  updatePdfMetadata,
  watermarkPdfBuffer,
  type PdfMetadataValues,
  type PdfPagePlanItem,
} from "@/tools/pdf/pdf-engine";
import { createZipArchive } from "@/tools/files/files-engine";
import { downloadBlob, downloadText } from "@/lib/processing/file-io";
import { appendFilenameSuffix, formatBytes, replaceFileExtension } from "@/lib/utils/format";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolWorkspaceProps } from "@/types/tools";

interface PdfQueueEntry {
  id: string;
  file: File;
  pageCount: number | null;
}

interface PageThumbnailEntry extends PdfPagePlanItem {
  id: string;
  dataUrl: string;
}

export default function PdfWorkspace({ tool, initialFiles }: ToolWorkspaceProps) {
  const defaultPageSize = useWorkspaceStore((s) => s.preferences.defaultPdfPageSize);
  const notify = useWorkspaceStore((s) => s.notify);

  const [files, setFiles] = React.useState<PdfQueueEntry[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [progressText, setProgressText] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");
  const [resultBlob, setResultBlob] = React.useState<{ blob: Blob; filename: string } | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  // Split state
  const [splitMode, setSplitMode] = React.useState<"range" | "every-page" | "every-n">("range");
  const [rangeExpr, setRangeExpr] = React.useState("1-2");
  const [chunkSize, setChunkSize] = React.useState(2);

  // Organizer thumbnails
  const [thumbs, setThumbs] = React.useState<PageThumbnailEntry[]>([]);

  // PDF to Images
  const [renderScale, setRenderScale] = React.useState(1.5);
  const [imgMime, setImgMime] = React.useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [renderedImages, setRenderedImages] = React.useState<
    Array<{ page: number; blob: Blob; url: string; width: number; height: number }>
  >([]);

  // Images to PDF
  const [imagePageSize, setImagePageSize] = React.useState<"a4" | "letter" | "fit">(defaultPageSize);
  const [imageMargin, setImageMargin] = React.useState(24);

  // PDF to Text
  const [extractedPages, setExtractedPages] = React.useState<Array<{ page: number; text: string }>>([]);

  // Metadata
  const [metadata, setMetadata] = React.useState<PdfMetadataValues>({
    title: "",
    author: "",
    subject: "",
    keywords: "",
    creator: "",
    producer: "",
    pageCount: 0,
  });

  // Watermark
  const [wmText, setWmText] = React.useState("CONFIDENTIAL");
  const [wmOpacity, setWmOpacity] = React.useState(0.28);
  const [wmFontSize, setWmFontSize] = React.useState(44);
  const [wmAngle, setWmAngle] = React.useState(45);
  const [wmColor, setWmColor] = React.useState("#1d4ed8");
  const [wmRange, setWmRange] = React.useState("");

  // Page numbers
  const [numPos, setNumPos] = React.useState<"bottom-center" | "bottom-right" | "bottom-left" | "top-right">("bottom-center");
  const [numTemplate, setNumTemplate] = React.useState("Page {n} of {total}");
  const [numFontSize, setNumFontSize] = React.useState(11);
  const [numSkipFirst, setNumSkipFirst] = React.useState(false);
  const [numStart, setNumStart] = React.useState(1);

  // Compressor
  const [compressMode, setCompressMode] = React.useState<"lossless" | "raster">("lossless");
  const [rasterQuality, setRasterQuality] = React.useState(70);
  const [rasterScale, setRasterScale] = React.useState(1.2);

  const renderedImagesRef = React.useRef(renderedImages);

  React.useEffect(() => {
    renderedImagesRef.current = renderedImages;
  }, [renderedImages]);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
      renderedImagesRef.current.forEach((img) => URL.revokeObjectURL(img.url));
    };
  }, []);

  const acceptMulti = tool.id === "pdf-merge" || tool.id === "images-to-pdf";
  const isImageInput = tool.id === "images-to-pdf";

  const handleLoadFiles = React.useCallback(
    async (incoming: File[]) => {
      setErrorMsg("");
      setResultBlob(null);
      setExtractedPages([]);
      renderedImagesRef.current.forEach((img) => URL.revokeObjectURL(img.url));
      setRenderedImages([]);

      if (isImageInput) {
        const imgs = incoming.filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(f.name));
        if (imgs.length === 0) {
          setErrorMsg("Please choose PNG, JPEG, or WebP images.");
          return;
        }
        const newEntries: PdfQueueEntry[] = imgs.map((file) => ({
          id: `${file.name}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          pageCount: 1,
        }));
        setFiles((prev) => [...prev, ...newEntries]);
        return;
      }

      const pdfs = incoming.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
      if (pdfs.length === 0) {
        setErrorMsg("Please select valid PDF files.");
        return;
      }

      const newEntries: PdfQueueEntry[] = [];
      for (const file of pdfs) {
        let count: number | null = null;
        try {
          const buf = await file.arrayBuffer();
          count = await getPdfPageCount(buf);
        } catch {
          count = null;
        }
        newEntries.push({
          id: `${file.name}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          pageCount: count,
        });
      }

      if (acceptMulti) {
        setFiles((prev) => [...prev, ...newEntries]);
      } else {
        const first = newEntries[0];
        setFiles(first ? [first] : []);
        if (first) {
          const buf = await first.file.arrayBuffer();
          if (tool.id === "pdf-metadata-editor") {
            try {
              const meta = await readPdfMetadata(buf);
              setMetadata(meta);
            } catch {
              setErrorMsg("Could not read metadata (PDF may be encrypted or malformed).");
            }
          }
          if (tool.id === "pdf-page-organizer") {
            setBusy(true);
            setProgressText("Rendering page thumbnails locally…");
            try {
              const rendered = await renderPdfPageThumbnails(buf, 0.4, 60);
              setThumbs(
                rendered.map((r) => ({
                  id: `page-${r.page}`,
                  originalIndex: r.page - 1,
                  rotationDeg: 0,
                  dataUrl: r.dataUrl,
                })),
              );
            } catch {
              setErrorMsg("Could not render PDF pages. File may be encrypted or invalid.");
            } finally {
              setBusy(false);
              setProgressText("");
            }
          }
        }
      }
    },
    [acceptMulti, isImageInput, tool.id],
  );

  React.useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void handleLoadFiles(initialFiles);
    });
    return () => {
      active = false;
    };
  }, [handleLoadFiles, initialFiles]);

  const moveQueueItem = (idx: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      if (item) copy.splice(target, 0, item);
      return copy;
    });
  };

  const moveThumb = (idx: number, delta: -1 | 1) => {
    setThumbs((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      if (item) copy.splice(target, 0, item);
      return copy;
    });
  };

  const executePdfAction = async () => {
    if (files.length === 0) return;
    setErrorMsg("");
    setBusy(true);
    setResultBlob(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const primary = files[0]!;

      if (tool.id === "pdf-merge") {
        setProgressText("Merging PDF documents…");
        const bufs = await Promise.all(files.map((f) => f.file.arrayBuffer()));
        const out = await mergePdfBuffers(bufs);
        const blob = new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" });
        setResultBlob({ blob, filename: "merged-document.pdf" });
      } else if (tool.id === "pdf-split") {
        setProgressText("Splitting PDF pages…");
        const buf = await primary.file.arrayBuffer();
        const parts = await splitPdfBuffer(buf, splitMode, rangeExpr, chunkSize);
        if (parts.length === 1 && parts[0]) {
          const blob = new Blob([parts[0].bytes.buffer as ArrayBuffer], { type: "application/pdf" });
          setResultBlob({ blob, filename: appendFilenameSuffix(primary.file.name, "-extracted", ".pdf") });
        } else {
          const zip = await createZipArchive(
            parts.map((p) => ({ path: p.filename, data: p.bytes })),
          );
          setResultBlob({ blob: zip, filename: appendFilenameSuffix(primary.file.name, "-split", ".zip") });
        }
      } else if (tool.id === "pdf-page-organizer") {
        setProgressText("Rebuilding PDF page order…");
        const buf = await primary.file.arrayBuffer();
        const out = await reorganizePdfBuffer(buf, thumbs);
        const blob = new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" });
        setResultBlob({ blob, filename: appendFilenameSuffix(primary.file.name, "-organized", ".pdf") });
      } else if (tool.id === "pdf-to-images") {
        const buf = await primary.file.arrayBuffer();
        const imgs = await renderPdfPagesToImages(buf, {
          scale: renderScale,
          mimeType: imgMime,
          quality: 90,
          pageRange: rangeExpr,
          signal: controller.signal,
          onProgress: (done, total) => setProgressText(`Rendering page ${done} of ${total}…`),
        });
        renderedImagesRef.current.forEach((r) => URL.revokeObjectURL(r.url));
        setRenderedImages(
          imgs.map((img) => ({
            ...img,
            url: URL.createObjectURL(img.blob),
          })),
        );
      } else if (tool.id === "images-to-pdf") {
        setProgressText("Embedding images into PDF…");
        const normalized: Array<{ bytes: Uint8Array; mimeType: string; name: string }> = [];
        for (const entry of files) {
          if (entry.file.type === "image/png" || entry.file.type === "image/jpeg") {
            normalized.push({
              bytes: new Uint8Array(await entry.file.arrayBuffer()),
              mimeType: entry.file.type,
              name: entry.file.name,
            });
          } else {
            // Convert WebP/other images cleanly to PNG bytes via Canvas before embedding
            const bmp = await createImageBitmap(entry.file);
            const canvas = document.createElement("canvas");
            canvas.width = bmp.width;
            canvas.height = bmp.height;
            const ctx = canvas.getContext("2d");
            ctx?.drawImage(bmp, 0, 0);
            bmp.close();
            const pngBlob = await new Promise<Blob>((resolve, reject) =>
              canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image conversion failed"))), "image/png"),
            );
            normalized.push({
              bytes: new Uint8Array(await pngBlob.arrayBuffer()),
              mimeType: "image/png",
              name: entry.file.name,
            });
          }
        }
        const out = await imagesToPdfBuffers(normalized, imagePageSize, imageMargin);
        setResultBlob({
          blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
          filename: "images-compiled.pdf",
        });
      } else if (tool.id === "pdf-to-text") {
        const buf = await primary.file.arrayBuffer();
        const pages = await extractPdfTextPages(buf, (p, total) =>
          setProgressText(`Extracting text from page ${p} of ${total}…`),
        );
        setExtractedPages(pages);
      } else if (tool.id === "pdf-metadata-editor") {
        setProgressText("Saving updated PDF metadata…");
        const buf = await primary.file.arrayBuffer();
        const out = await updatePdfMetadata(buf, metadata);
        setResultBlob({
          blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
          filename: appendFilenameSuffix(primary.file.name, "-metadata", ".pdf"),
        });
      } else if (tool.id === "pdf-watermark") {
        setProgressText("Applying text watermark…");
        const buf = await primary.file.arrayBuffer();
        const out = await watermarkPdfBuffer(buf, wmText, {
          opacity: wmOpacity,
          fontSize: wmFontSize,
          angleDeg: wmAngle,
          colorHex: wmColor,
          pageRange: wmRange,
        });
        setResultBlob({
          blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
          filename: appendFilenameSuffix(primary.file.name, "-watermarked", ".pdf"),
        });
      } else if (tool.id === "pdf-page-numbers") {
        setProgressText("Stamping page numbers…");
        const buf = await primary.file.arrayBuffer();
        const out = await addPdfPageNumbers(buf, {
          position: numPos,
          template: numTemplate,
          fontSize: numFontSize,
          skipFirstPage: numSkipFirst,
          startNumber: numStart,
        });
        setResultBlob({
          blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
          filename: appendFilenameSuffix(primary.file.name, "-numbered", ".pdf"),
        });
      } else if (tool.id === "pdf-compressor") {
        const buf = await primary.file.arrayBuffer();
        if (compressMode === "lossless") {
          setProgressText("Rebuilding PDF object streams…");
          const out = await optimizePdfLossless(buf);
          setResultBlob({
            blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
            filename: appendFilenameSuffix(primary.file.name, "-optimized", ".pdf"),
          });
        } else {
          const imgs = await renderPdfPagesToImages(buf, {
            scale: rasterScale,
            mimeType: "image/jpeg",
            quality: rasterQuality,
            signal: controller.signal,
            onProgress: (done, total) => setProgressText(`Compressing page ${done} of ${total}…`),
          });
          const imgInputs = await Promise.all(
            imgs.map(async (img) => ({
              bytes: new Uint8Array(await img.blob.arrayBuffer()),
              mimeType: "image/jpeg",
              name: `p-${img.page}.jpg`,
            })),
          );
          const out = await imagesToPdfBuffers(imgInputs, "fit", 0);
          setResultBlob({
            blob: new Blob([out.buffer as ArrayBuffer], { type: "application/pdf" }),
            filename: appendFilenameSuffix(primary.file.name, "-compressed", ".pdf"),
          });
        }
      }

      notify("PDF operation complete", "success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
      setProgressText("");
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-6">
      <ToolFileDropzone
        accept={isImageInput ? "image/png,image/jpeg,image/webp" : "application/pdf,.pdf"}
        multiple={acceptMulti}
        label={
          isImageInput
            ? "Drop PNG, JPEG, or WebP images to compile into PDF"
            : acceptMulti
              ? "Drop PDF documents to merge or add more files"
              : "Drop a PDF document here"
        }
        hint="Processed locally using PDF.js & pdf-lib."
        onFiles={(f) => void handleLoadFiles(f)}
        compact={files.length > 0}
      />

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          {errorMsg}
        </div>
      ) : null}

      {files.length > 0 ? (
        <div className="space-y-6">
          {/* File Queue (for Merge / Images-to-PDF / Single summary) */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {acceptMulti ? `Document Queue (${files.length})` : "Selected Document"}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFiles([]);
                  setThumbs([]);
                  setResultBlob(null);
                  setExtractedPages([]);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </Button>
            </CardHeader>
            <ul className="divide-y divide-[var(--border-subtle)]">
              {files.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                    <span className="truncate font-medium text-[var(--text-primary)]">{item.file.name}</span>
                    <Badge tone="neutral">{formatBytes(item.file.size)}</Badge>
                    {item.pageCount !== null && !isImageInput ? (
                      <Badge tone="accent">{item.pageCount} pages</Badge>
                    ) : null}
                  </div>
                  {acceptMulti ? (
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Move ${item.file.name} up`}
                        disabled={idx === 0}
                        onClick={() => moveQueueItem(idx, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Move ${item.file.name} down`}
                        disabled={idx === files.length - 1}
                        onClick={() => moveQueueItem(idx, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${item.file.name}`}
                        onClick={() => setFiles((prev) => prev.filter((f) => f.id !== item.id))}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          {/* Tool-specific configuration panel */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Options</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              {tool.id === "pdf-split" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="split-mode" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Split Mode
                    </label>
                    <select
                      id="split-mode"
                      value={splitMode}
                      onChange={(e) => setSplitMode(e.target.value as typeof splitMode)}
                      className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                    >
                      <option value="range">Extract Custom Page Range</option>
                      <option value="every-page">Split Every Page (ZIP)</option>
                      <option value="every-n">Split Every N Pages (ZIP)</option>
                    </select>
                  </div>
                  {splitMode === "range" ? (
                    <div>
                      <label htmlFor="split-range" className="block text-xs font-medium text-[var(--text-secondary)]">
                        Pages (e.g. `1-3, 5`)
                      </label>
                      <input
                        id="split-range"
                        type="text"
                        value={rangeExpr}
                        onChange={(e) => setRangeExpr(e.target.value)}
                        className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                      />
                    </div>
                  ) : splitMode === "every-n" ? (
                    <div>
                      <label htmlFor="split-n" className="block text-xs font-medium text-[var(--text-secondary)]">
                        Pages per Chunk
                      </label>
                      <input
                        id="split-n"
                        type="number"
                        min={1}
                        max={200}
                        value={chunkSize}
                        onChange={(e) => setChunkSize(Number(e.target.value))}
                        className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {tool.id === "pdf-page-organizer" && thumbs.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {thumbs.map((thumb, idx) => (
                    <div
                      key={thumb.id}
                      className="flex flex-col justify-between rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                    >
                      <div className="mb-2 flex items-center justify-between text-xs font-mono text-[var(--text-muted)]">
                        <span>Page {thumb.originalIndex + 1}</span>
                        {thumb.rotationDeg > 0 ? <Badge tone="accent">{thumb.rotationDeg}°</Badge> : null}
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumb.dataUrl}
                        alt={`Thumbnail for original page ${thumb.originalIndex + 1}`}
                        draggable={false}
                        style={{ transform: `rotate(${thumb.rotationDeg}deg)` }}
                        className="mx-auto h-36 w-full object-contain transition-transform"
                      />
                      <div className="mt-2 flex items-center justify-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Move page ${idx + 1} earlier`}
                          disabled={idx === 0}
                          onClick={() => moveThumb(idx, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Move page ${idx + 1} later`}
                          disabled={idx === thumbs.length - 1}
                          onClick={() => moveThumb(idx, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Rotate page ${idx + 1} 90 degrees`}
                          onClick={() =>
                            setThumbs((prev) =>
                              prev.map((t, i) =>
                                i === idx
                                  ? { ...t, rotationDeg: ((t.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270 }
                                  : t,
                              ),
                            )
                          }
                        >
                          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete page ${idx + 1}`}
                          disabled={thumbs.length <= 1}
                          onClick={() => setThumbs((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {tool.id === "pdf-to-images" ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="p2i-scale" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Render Scale
                    </label>
                    <select id="p2i-scale" value={renderScale} onChange={(e) => setRenderScale(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                      <option value={1}>1× (Standard)</option>
                      <option value={1.5}>1.5× (Crisp)</option>
                      <option value={2}>2× (High DPI)</option>
                      <option value={3}>3× (Print)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p2i-fmt" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Image Format
                    </label>
                    <select id="p2i-fmt" value={imgMime} onChange={(e) => setImgMime(e.target.value as typeof imgMime)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                      <option value="image/png">PNG (lossless)</option>
                      <option value="image/jpeg">JPEG (compact)</option>
                      <option value="image/webp">WebP (modern)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p2i-range" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Page Range (blank = all)
                    </label>
                    <input id="p2i-range" type="text" value={rangeExpr} onChange={(e) => setRangeExpr(e.target.value)} placeholder="e.g. 1-4" className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                </div>
              ) : null}

              {tool.id === "images-to-pdf" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="i2p-size" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Page Format
                    </label>
                    <select id="i2p-size" value={imagePageSize} onChange={(e) => setImagePageSize(e.target.value as typeof imagePageSize)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                      <option value="a4">A4 Portrait</option>
                      <option value="letter">US Letter</option>
                      <option value="fit">Fit to Each Image</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="i2p-margin" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Margin ({imageMargin} pt)
                    </label>
                    <input id="i2p-margin" type="range" min={0} max={72} value={imageMargin} onChange={(e) => setImageMargin(Number(e.target.value))} className="mt-2.5 w-full" />
                  </div>
                </div>
              ) : null}

              {tool.id === "pdf-metadata-editor" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["title", "author", "subject", "keywords", "creator", "producer"] as const).map((field) => (
                    <div key={field}>
                      <label htmlFor={`meta-${field}`} className="block text-xs font-medium capitalize text-[var(--text-secondary)]">
                        {field}
                      </label>
                      <input
                        id={`meta-${field}`}
                        type="text"
                        value={metadata[field]}
                        onChange={(e) => setMetadata((m) => ({ ...m, [field]: e.target.value }))}
                        className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <Button
                      size="sm"
                      variant="subtle"
                      onClick={() =>
                        setMetadata((m) => ({
                          ...m,
                          title: "",
                          author: "",
                          subject: "",
                          keywords: "",
                          creator: "",
                          producer: "",
                        }))
                      }
                    >
                      Clear All Fields
                    </Button>
                  </div>
                </div>
              ) : null}

              {tool.id === "pdf-watermark" ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label htmlFor="wm-pdf-text" className="block text-xs font-medium text-[var(--text-secondary)]">Watermark Text</label>
                    <input id="wm-pdf-text" type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="wm-pdf-size" className="block text-xs font-medium text-[var(--text-secondary)]">Font Size (pt)</label>
                    <input id="wm-pdf-size" type="number" min={10} max={140} value={wmFontSize} onChange={(e) => setWmFontSize(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="wm-pdf-op" className="block text-xs font-medium text-[var(--text-secondary)]">Opacity ({Math.round(wmOpacity * 100)}%)</label>
                    <input id="wm-pdf-op" type="range" min={0.05} max={1} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="mt-2.5 w-full" />
                  </div>
                  <div>
                    <label htmlFor="wm-pdf-angle" className="block text-xs font-medium text-[var(--text-secondary)]">Angle (°)</label>
                    <input id="wm-pdf-angle" type="number" min={-180} max={180} value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="wm-pdf-col" className="block text-xs font-medium text-[var(--text-secondary)]">Color</label>
                    <input id="wm-pdf-col" type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="mt-1 h-9 w-full rounded border border-[var(--border-control)]" />
                  </div>
                  <div>
                    <label htmlFor="wm-pdf-range" className="block text-xs font-medium text-[var(--text-secondary)]">Pages (blank = all)</label>
                    <input id="wm-pdf-range" type="text" value={wmRange} onChange={(e) => setWmRange(e.target.value)} placeholder="1-3" className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                </div>
              ) : null}

              {tool.id === "pdf-page-numbers" ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="num-pos" className="block text-xs font-medium text-[var(--text-secondary)]">Position</label>
                    <select id="num-pos" value={numPos} onChange={(e) => setNumPos(e.target.value as typeof numPos)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="top-right">Top Right</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="num-tmpl" className="block text-xs font-medium text-[var(--text-secondary)]">Format</label>
                    <input id="num-tmpl" type="text" value={numTemplate} onChange={(e) => setNumTemplate(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="num-size" className="block text-xs font-medium text-[var(--text-secondary)]">Font Size</label>
                    <input id="num-size" type="number" min={8} max={36} value={numFontSize} onChange={(e) => setNumFontSize(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <div>
                    <label htmlFor="num-start" className="block text-xs font-medium text-[var(--text-secondary)]">Start Number</label>
                    <input id="num-start" type="number" min={1} value={numStart} onChange={(e) => setNumStart(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)] sm:col-span-4">
                    <input type="checkbox" checked={numSkipFirst} onChange={(e) => setNumSkipFirst(e.target.checked)} />
                    <span>Skip page 1 (cover page)</span>
                  </label>
                </div>
              ) : null}

              {tool.id === "pdf-compressor" ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setCompressMode("lossless")}
                      className={`rounded-[var(--radius-sm)] border p-3 text-left text-xs ${
                        compressMode === "lossless"
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                      }`}
                    >
                      <div className="font-semibold text-[var(--text-primary)]">Lossless Stream Optimization</div>
                      <div className="mt-1 text-[var(--text-secondary)]">
                        Preserves crisp vector text and hyperlinks while stripping unused objects.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompressMode("raster")}
                      className={`rounded-[var(--radius-sm)] border p-3 text-left text-xs ${
                        compressMode === "raster"
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                      }`}
                    >
                      <div className="font-semibold text-[var(--text-primary)]">Raster Scan Compression</div>
                      <div className="mt-1 text-[var(--text-secondary)]">
                        Re-encodes pages as JPEG at chosen scale/quality (major savings on scanned PDFs; text flattens to images).
                      </div>
                    </button>
                  </div>

                  {compressMode === "raster" ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="comp-scale" className="block text-xs text-[var(--text-secondary)]">
                          Resolution Scale ({rasterScale}×)
                        </label>
                        <input id="comp-scale" type="range" min={0.75} max={2} step={0.25} value={rasterScale} onChange={(e) => setRasterScale(Number(e.target.value))} className="mt-1.5 w-full" />
                      </div>
                      <div>
                        <label htmlFor="comp-qual" className="block text-xs text-[var(--text-secondary)]">
                          JPEG Quality ({rasterQuality}%)
                        </label>
                        <input id="comp-qual" type="range" min={30} max={95} step={5} value={rasterQuality} onChange={(e) => setRasterQuality(Number(e.target.value))} className="mt-1.5 w-full" />
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Action Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  disabled={busy || (tool.id === "pdf-merge" && files.length < 2)}
                  onClick={() => void executePdfAction()}
                >
                  <span>{busy ? progressText || "Processing…" : `Run ${tool.name}`}</span>
                </Button>

                {busy ? (
                  <Button variant="danger" size="sm" onClick={() => abortRef.current?.abort()}>
                    Cancel
                  </Button>
                ) : null}

                {resultBlob ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="success">Ready · {formatBytes(resultBlob.blob.size)}</Badge>
                    <Button
                      variant="secondary"
                      onClick={() => downloadBlob(resultBlob.blob, resultBlob.filename)}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Download {resultBlob.filename}</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* PDF to Images Output Grid */}
          {renderedImages.length > 0 ? (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Rendered Pages ({renderedImages.length})
                </h2>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const ext = imgMime === "image/jpeg" ? "jpg" : imgMime === "image/webp" ? "webp" : "png";
                    const zip = await createZipArchive(
                      renderedImages.map((img) => ({
                        path: `page-${String(img.page).padStart(3, "0")}.${ext}`,
                        data: img.blob,
                      })),
                    );
                    downloadBlob(zip, "pdf-pages.zip");
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download All (ZIP)</span>
                </Button>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {renderedImages.map((img) => (
                  <div key={img.page} className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={`Rendered page ${img.page}`} className="mb-2 h-44 w-full object-contain" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[var(--text-secondary)]">
                        Page {img.page} · {img.width}×{img.height}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const ext = imgMime === "image/jpeg" ? "jpg" : imgMime === "image/webp" ? "webp" : "png";
                          downloadBlob(img.blob, `page-${img.page}.${ext}`);
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* PDF to Text Output */}
          {extractedPages.length > 0 ? (
            <Card>
              <CardHeader>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Extracted Text ({extractedPages.length} pages)
                </h2>
                <div className="flex gap-2">
                  <CopyButton
                    text={extractedPages.map((p) => `--- Page ${p.page} ---\n${p.text}`).join("\n\n")}
                    label="Copy All"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadText(
                        extractedPages.map((p) => `--- Page ${p.page} ---\n${p.text}`).join("\n\n"),
                        replaceFileExtension(files[0]?.file.name ?? "document.pdf", ".txt"),
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download TXT</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {extractedPages.every((p) => p.text.length === 0) ? (
                  <p className="rounded bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
                    No selectable text layer was found in this PDF. It appears to contain scanned raster images (OCR is not run locally).
                  </p>
                ) : null}
                <div className="max-h-96 space-y-3 overflow-y-auto">
                  {extractedPages.map((p) => (
                    <div key={p.page} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                      <div className="mb-1 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                        Page {p.page}
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-primary)]">
                        {p.text || "(No text on this page)"}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

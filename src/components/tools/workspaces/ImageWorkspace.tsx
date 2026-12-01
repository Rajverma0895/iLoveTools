"use client";

import * as React from "react";
import {
  Download,
  FlipHorizontal,
  FlipVertical,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { ToolFileDropzone } from "@/components/file-upload/ToolFileDropzone";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  decodeImageFile,
  extractExifTags,
  extractPaletteFromImageFile,
  formatToExtension,
  processImageWithCanvas,
  type PaletteSwatch,
  type ProcessedImageOutput,
  type RasterOutputFormat,
} from "@/tools/images/image-engine";
import { createZipArchive } from "@/tools/files/files-engine";
import { downloadBlob, readFileAsDataUrl } from "@/lib/processing/file-io";
import { formatBytes, replaceFileExtension } from "@/lib/utils/format";
import { SOCIAL_IMAGE_PRESETS } from "@/tools/social/social-engine";
import { useWorkspaceStore } from "@/stores/useWorkspaceStore";
import type { ToolWorkspaceProps } from "@/types/tools";

interface BatchImageJob {
  id: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  status: "queued" | "processing" | "done" | "error";
  output?: ProcessedImageOutput;
  outputUrl?: string;
  error?: string;
}

export default function ImageWorkspace({ tool, initialFiles }: ToolWorkspaceProps) {
  const defaultQuality = useWorkspaceStore((s) => s.preferences.defaultImageQuality);
  const notify = useWorkspaceStore((s) => s.notify);

  const [jobs, setJobs] = React.useState<BatchImageJob[]>([]);
  const [selectedJobId, setSelectedJobId] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);

  // Transform controls
  const [outputFormat, setOutputFormat] = React.useState<RasterOutputFormat>(
    tool.id === "image-compressor" ? "image/webp" : "image/png",
  );
  const [quality, setQuality] = React.useState<number>(defaultQuality);
  const [targetWidth, setTargetWidth] = React.useState<number>(1200);
  const [targetHeight, setTargetHeight] = React.useState<number>(800);
  const [lockAspect, setLockAspect] = React.useState<boolean>(true);
  const [fitMode, setFitMode] = React.useState<"contain" | "cover" | "stretch">(
    tool.id === "social-image-resizer" ? "cover" : "stretch",
  );
  const [rotateDeg, setRotateDeg] = React.useState<number>(0);
  const [flipH, setFlipH] = React.useState<boolean>(false);
  const [flipV, setFlipV] = React.useState<boolean>(false);
  const [blurPx, setBlurPx] = React.useState<number>(0);
  const [borderPx, setBorderPx] = React.useState<number>(0);
  const [borderColor, setBorderColor] = React.useState<string>("#ffffff");
  const [matteColor, setMatteColor] = React.useState<string>("#ffffff");
  const [watermarkText, setWatermarkText] = React.useState<string>("");
  const [watermarkPos, setWatermarkPos] = React.useState<"bottom-right" | "center" | "diagonal">("bottom-right");
  const [compareSlider, setCompareSlider] = React.useState<number>(50);

  // Crop controls
  const [cropX, setCropX] = React.useState<number>(0);
  const [cropY, setCropY] = React.useState<number>(0);
  const [cropW, setCropW] = React.useState<number>(400);
  const [cropH, setCropH] = React.useState<number>(400);

  // Specialized states: EXIF, Palette, Base64
  const [exifRows, setExifRows] = React.useState<Array<{ group: string; tag: string; value: string }>>([]);
  const [paletteSwatches, setPaletteSwatches] = React.useState<PaletteSwatch[]>([]);
  const [swatchCount, setSwatchCount] = React.useState<number>(6);
  const [base64Output, setBase64Output] = React.useState<string>("");
  const [base64DecodeInput, setBase64DecodeInput] = React.useState<string>("");
  const [base64DecodedUrl, setBase64DecodedUrl] = React.useState<string>("");

  const jobsRef = React.useRef<BatchImageJob[]>([]);

  React.useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  // Cleanup all object URLs on unmount
  React.useEffect(() => {
    return () => {
      for (const job of jobsRef.current) {
        URL.revokeObjectURL(job.previewUrl);
        if (job.outputUrl) URL.revokeObjectURL(job.outputUrl);
      }
    };
  }, []);

  const addFiles = React.useCallback(
    async (files: File[]) => {
      const validFiles = files.filter((f) =>
        f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif|svg|tiff?)$/i.test(f.name),
      );
      if (validFiles.length === 0) {
        notify("Select valid image files (PNG, JPEG, WebP, SVG, GIF, AVIF).", "error");
        return;
      }

      const newJobs: BatchImageJob[] = [];
      for (const file of validFiles) {
        const previewUrl = URL.createObjectURL(file);
        let width = 800;
        let height = 600;
        try {
          const decoded = await decodeImageFile(file);
          width = decoded.width;
          height = decoded.height;
          decoded.cleanup();
        } catch {
          // Keep fallback dims; Canvas transform will surface readable error if malformed
        }
        newJobs.push({
          id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl,
          width,
          height,
          status: "queued",
        });
      }

      const first = newJobs[0];
      if (first) {
        if (tool.id === "image-resizer") {
          setTargetWidth(first.width);
          setTargetHeight(first.height);
        }
        if (tool.id === "image-cropper") {
          setCropX(0);
          setCropY(0);
          setCropW(Math.max(1, Math.round(first.width * 0.8)));
          setCropH(Math.max(1, Math.round(first.height * 0.8)));
        }
      }

      setJobs((prev) => {
        const combined = tool.capabilities.batch ? [...prev, ...newJobs] : newJobs;
        if (!tool.capabilities.batch) {
          for (const old of prev) {
            URL.revokeObjectURL(old.previewUrl);
            if (old.outputUrl) URL.revokeObjectURL(old.outputUrl);
          }
        }
        return combined;
      });
      if (first) setSelectedJobId(first.id);
    },
    [notify, tool.capabilities.batch, tool.id],
  );

  React.useEffect(() => {
    if (!initialFiles || initialFiles.length === 0) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void addFiles(initialFiles);
    });
    return () => {
      active = false;
    };
  }, [addFiles, initialFiles]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? jobs[0];

  // Auto-inspect EXIF, Palette, or Base64 when a file is selected
  React.useEffect(() => {
    if (!selectedJob) return;
    let active = true;
    const file = selectedJob.file;

    if (tool.id === "image-metadata-viewer" || tool.id === "image-metadata-remover") {
      extractExifTags(file)
        .then((rows) => {
          if (active) setExifRows(rows);
        })
        .catch(() => {
          if (active) setExifRows([]);
        });
    }
    if (tool.id === "image-palette-extractor") {
      extractPaletteFromImageFile(file, swatchCount)
        .then((swatches) => {
          if (active) setPaletteSwatches(swatches);
        })
        .catch(() => {
          if (active) setPaletteSwatches([]);
        });
    }
    if (tool.id === "image-base64-converter") {
      readFileAsDataUrl(file)
        .then((url) => {
          if (active) setBase64Output(url);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [selectedJob, swatchCount, tool.id]);

  const runProcessing = async () => {
    if (jobs.length === 0) return;
    setProcessing(true);

    const updated = [...jobs];
    for (let i = 0; i < updated.length; i += 1) {
      const job = updated[i];
      if (!job) continue;
      setJobs((curr) =>
        curr.map((item) => (item.id === job.id ? { ...item, status: "processing", error: undefined } : item)),
      );

      try {
        const res = await processImageWithCanvas(job.file, {
          outputFormat,
          quality,
          width:
            tool.id === "image-resizer" || tool.id === "social-image-resizer"
              ? targetWidth
              : undefined,
          height:
            tool.id === "image-resizer" || tool.id === "social-image-resizer"
              ? targetHeight
              : undefined,
          fit: tool.id === "social-image-resizer" ? fitMode : "stretch",
          crop:
            tool.id === "image-cropper"
              ? { x: cropX, y: cropY, width: cropW, height: cropH }
              : undefined,
          rotateDeg: tool.id === "image-rotator" ? rotateDeg : 0,
          flipHorizontal: tool.id === "image-rotator" ? flipH : false,
          flipVertical: tool.id === "image-rotator" ? flipV : false,
          blurPx: tool.id === "image-blur-watermark" ? blurPx : 0,
          borderPx: tool.id === "image-blur-watermark" ? borderPx : 0,
          borderColor,
          matteColor,
          watermarkText: tool.id === "image-blur-watermark" ? watermarkText : undefined,
          watermarkPosition: watermarkPos,
        });

        const outputUrl = URL.createObjectURL(res.blob);
        setJobs((curr) =>
          curr.map((item) => {
            if (item.id !== job.id) return item;
            if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
            return { ...item, status: "done", output: res, outputUrl };
          }),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Processing failed.";
        setJobs((curr) =>
          curr.map((item) => (item.id === job.id ? { ...item, status: "error", error: msg } : item)),
        );
      }
    }
    setProcessing(false);
    notify("Image processing complete", "success");
  };

  const downloadAllAsZip = async () => {
    const doneJobs = jobs.filter((j) => j.status === "done" && j.output);
    if (doneJobs.length === 0) return;
    const ext = formatToExtension(outputFormat);
    const entries = doneJobs.map((j) => ({
      path: replaceFileExtension(j.file.name, ext),
      data: j.output!.blob,
    }));
    const zip = await createZipArchive(entries);
    downloadBlob(zip, `${tool.slug}-outputs.zip`);
  };

  const removeJob = (id: string) => {
    setJobs((prev) => {
      const target = prev.find((j) => j.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        if (target.outputUrl) URL.revokeObjectURL(target.outputUrl);
      }
      const next = prev.filter((j) => j.id !== id);
      if (selectedJobId === id) setSelectedJobId(next[0]?.id ?? null);
      return next;
    });
  };

  // Specialized Base64 mode (supports decoding even before uploading a file)
  if (tool.id === "image-base64-converter") {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Image → Base64 / Data URI</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <ToolFileDropzone
                accept="image/*"
                label="Drop an image to encode"
                onFiles={(f) => void addFiles(f)}
                compact
              />
              {base64Output ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Length: {base64Output.length.toLocaleString()} chars
                    </span>
                    <div className="flex gap-2">
                      <CopyButton text={base64Output} label="Copy Data URI" />
                      <CopyButton
                        text={`url("${base64Output}")`}
                        label="Copy CSS url()"
                      />
                    </div>
                  </div>
                  <textarea
                    readOnly
                    value={base64Output}
                    aria-label="Encoded Base64 Data URI"
                    rows={6}
                    className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs"
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Base64 / Data URI → Image</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <label htmlFor="b64-img-in" className="block text-xs font-medium text-[var(--text-secondary)]">
                Paste a Data URI (`data:image/png;base64,...`) or raw Base64 image payload
              </label>
              <textarea
                id="b64-img-in"
                rows={5}
                value={base64DecodeInput}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  setBase64DecodeInput(e.target.value);
                  if (!raw) {
                    setBase64DecodedUrl("");
                    return;
                  }
                  const normalized = raw.startsWith("data:image/")
                    ? raw
                    : `data:image/png;base64,${raw}`;
                  setBase64DecodedUrl(normalized);
                }}
                placeholder="data:image/png;base64,iVBORw0KGgo..."
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2.5 font-mono text-xs"
              />
              {base64DecodedUrl ? (
                <div className="space-y-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={base64DecodedUrl}
                    alt="Decoded Base64 preview"
                    className="mx-auto max-h-48 rounded object-contain"
                  />
                  <div className="flex justify-end">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        const res = await fetch(base64DecodedUrl);
                        const blob = await res.blob();
                        downloadBlob(blob, "decoded-image.png");
                      }}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Image</span>
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ToolFileDropzone
        accept="image/*"
        multiple={tool.capabilities.batch}
        label={
          tool.capabilities.batch
            ? "Drop images here or choose multiple files"
            : "Drop an image here or choose a file"
        }
        hint="Supports PNG, JPEG, WebP, GIF, AVIF, and SVG locally."
        onFiles={(files) => void addFiles(files)}
        compact={jobs.length > 0}
      />

      {selectedJob ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Preview & Queue */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="max-w-xs truncate text-sm font-medium text-[var(--text-primary)]">
                    {selectedJob.file.name}
                  </span>
                  <Badge tone="neutral">
                    {selectedJob.width} × {selectedJob.height}
                  </Badge>
                  <Badge tone="neutral">{formatBytes(selectedJob.file.size)}</Badge>
                </div>

                {selectedJob.output ? (
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        selectedJob.output.outputSize <= selectedJob.output.originalSize
                          ? "success"
                          : "warning"
                      }
                    >
                      {formatBytes(selectedJob.output.outputSize)} (
                      {Math.round(
                        ((selectedJob.output.originalSize - selectedJob.output.outputSize) /
                          Math.max(1, selectedJob.output.originalSize)) *
                          100,
                      )}
                      % saved)
                    </Badge>
                  </div>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-3">
                {/* Interactive Before/After Comparison when output exists */}
                {selectedJob.outputUrl ? (
                  <div className="space-y-2">
                    <div className="relative mx-auto flex max-h-[420px] items-center justify-center overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedJob.outputUrl}
                        alt="Processed output preview"
                        draggable={false}
                        className="max-h-96 max-w-full object-contain"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center p-2"
                        style={{ clipPath: `inset(0 ${100 - compareSlider}% 0 0)` }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selectedJob.previewUrl}
                          alt="Original preview"
                          draggable={false}
                          className="max-h-96 max-w-full object-contain"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">Before</span>
                      <input
                        type="range"
                        aria-label="Before and after comparison split"
                        min={0}
                        max={100}
                        value={compareSlider}
                        onChange={(e) => setCompareSlider(Number(e.target.value))}
                        className="flex-1"
                      />
                      <span className="text-xs font-medium text-[var(--text-secondary)]">After</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex max-h-[420px] items-center justify-center overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedJob.previewUrl}
                      alt={`Preview of ${selectedJob.file.name}`}
                      draggable={false}
                      className="max-h-96 max-w-full object-contain"
                    />
                  </div>
                )}

                {selectedJob.error ? (
                  <p role="alert" className="text-xs text-[var(--danger)]">
                    {selectedJob.error}
                  </p>
                ) : null}
              </CardContent>
            </Card>

            {/* Batch Queue List */}
            {jobs.length > 1 ? (
              <Card>
                <CardHeader>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Batch Queue ({jobs.length} files)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setJobs((prev) => {
                          prev.forEach((j) => {
                            URL.revokeObjectURL(j.previewUrl);
                            if (j.outputUrl) URL.revokeObjectURL(j.outputUrl);
                          });
                          return [];
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </Button>
                  </div>
                </CardHeader>
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {jobs.map((job) => (
                    <li
                      key={job.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedJobId(job.id)}
                        className={`min-w-0 flex-1 truncate text-left font-medium ${
                          job.id === selectedJob.id ? "text-[var(--accent-text)]" : "text-[var(--text-primary)]"
                        }`}
                      >
                        {job.file.name}
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge
                          tone={
                            job.status === "done"
                              ? "success"
                              : job.status === "error"
                                ? "danger"
                                : "neutral"
                          }
                        >
                          {job.status}
                        </Badge>
                        {job.output ? (
                          <button
                            type="button"
                            onClick={() =>
                              downloadBlob(
                                job.output!.blob,
                                replaceFileExtension(job.file.name, formatToExtension(outputFormat)),
                              )
                            }
                            aria-label={`Download ${job.file.name}`}
                            className="rounded p-1 text-[var(--accent-text)] hover:bg-[var(--bg-subtle)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => removeJob(job.id)}
                          aria-label={`Remove ${job.file.name}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>

          {/* Right: Specialized Tool Controls */}
          <div className="space-y-4 lg:col-span-5">
            {/* Metadata Viewer Table */}
            {(tool.id === "image-metadata-viewer" || tool.id === "image-metadata-remover") ? (
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Detected EXIF / Container Tags ({exifRows.length})
                  </h2>
                  {exifRows.length > 0 ? (
                    <CopyButton text={JSON.stringify(exifRows, null, 2)} label="Copy JSON" />
                  ) : null}
                </CardHeader>
                <CardContent>
                  {exifRows.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No EXIF, GPS, or XMP tags detected in this file.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto rounded border border-[var(--border-subtle)]">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-[var(--bg-subtle)]">
                          <tr>
                            <th scope="col" className="px-2.5 py-1.5 font-medium">Tag</th>
                            <th scope="col" className="px-2.5 py-1.5 font-medium">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {exifRows.slice(0, 60).map((row, idx) => (
                            <tr key={`${row.group}-${row.tag}-${idx}`}>
                              <td className="px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                                {row.tag}
                              </td>
                              <td className="break-all px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                                {row.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {/* Palette Extractor */}
            {tool.id === "image-palette-extractor" ? (
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Extracted Palette
                  </h2>
                  <div className="flex items-center gap-2">
                    <label htmlFor="swatch-count" className="text-xs text-[var(--text-secondary)]">
                      Colors:
                    </label>
                    <input
                      id="swatch-count"
                      type="number"
                      min={3}
                      max={12}
                      value={swatchCount}
                      onChange={(e) => setSwatchCount(Math.max(3, Math.min(12, Number(e.target.value))))}
                      className="w-16 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {paletteSwatches.map((s) => (
                    <div
                      key={s.hex}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] p-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-7 w-7 rounded border border-[var(--border-subtle)]"
                          style={{ backgroundColor: s.hex }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {s.hex}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
                            {s.rgb} · {s.percentage}%
                          </div>
                        </div>
                      </div>
                      <CopyButton text={s.hex} label="HEX" />
                    </div>
                  ))}
                  {paletteSwatches.length > 0 ? (
                    <CopyButton
                      text={paletteSwatches.map((s, i) => `--color-${i + 1}: ${s.hex};`).join("\n")}
                      label="Copy All CSS Variables"
                      className="w-full"
                    />
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {/* Transform / Export Configuration */}
            {tool.id !== "image-metadata-viewer" && tool.id !== "image-palette-extractor" ? (
              <Card>
                <CardHeader>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Configuration</h2>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Resizer / Social Resizer controls */}
                  {(tool.id === "image-resizer" || tool.id === "social-image-resizer") ? (
                    <div className="space-y-3">
                      {tool.id === "social-image-resizer" ? (
                        <div>
                          <label htmlFor="social-preset" className="block text-xs font-medium text-[var(--text-secondary)]">
                            Platform Preset
                          </label>
                          <select
                            id="social-preset"
                            onChange={(e) => {
                              const preset = SOCIAL_IMAGE_PRESETS.find((p) => p.id === e.target.value);
                              if (preset) {
                                setTargetWidth(preset.width);
                                setTargetHeight(preset.height);
                              }
                            }}
                            className="mt-1 min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                          >
                            {SOCIAL_IMAGE_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="img-w" className="block text-xs font-medium text-[var(--text-secondary)]">
                            Width (px)
                          </label>
                          <input
                            id="img-w"
                            type="number"
                            min={1}
                            max={12000}
                            value={targetWidth}
                            onChange={(e) => {
                              const w = Math.max(1, Number(e.target.value));
                              setTargetWidth(w);
                              if (lockAspect && tool.id === "image-resizer" && selectedJob.width > 0) {
                                setTargetHeight(Math.max(1, Math.round((w * selectedJob.height) / selectedJob.width)));
                              }
                            }}
                            className="mt-1 min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="img-h" className="block text-xs font-medium text-[var(--text-secondary)]">
                            Height (px)
                          </label>
                          <input
                            id="img-h"
                            type="number"
                            min={1}
                            max={12000}
                            value={targetHeight}
                            onChange={(e) => {
                              const h = Math.max(1, Number(e.target.value));
                              setTargetHeight(h);
                              if (lockAspect && tool.id === "image-resizer" && selectedJob.height > 0) {
                                setTargetWidth(Math.max(1, Math.round((h * selectedJob.width) / selectedJob.height)));
                              }
                            }}
                            className="mt-1 min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                          />
                        </div>
                      </div>

                      {tool.id === "image-resizer" ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <input
                            type="checkbox"
                            checked={lockAspect}
                            onChange={(e) => setLockAspect(e.target.checked)}
                          />
                          <span>Lock aspect ratio</span>
                        </label>
                      ) : (
                        <div>
                          <label htmlFor="fit-mode" className="block text-xs font-medium text-[var(--text-secondary)]">
                            Framing Mode
                          </label>
                          <select
                            id="fit-mode"
                            value={fitMode}
                            onChange={(e) => setFitMode(e.target.value as typeof fitMode)}
                            className="mt-1 min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                          >
                            <option value="cover">Cover (smart center crop)</option>
                            <option value="contain">Contain (letterbox pad)</option>
                            <option value="stretch">Stretch to exact dimensions</option>
                          </select>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Cropper controls */}
                  {tool.id === "image-cropper" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: "1:1 Square", rw: 1, rh: 1 },
                          { label: "16:9", rw: 16, rh: 9 },
                          { label: "4:3", rw: 4, rh: 3 },
                          { label: "4:5", rw: 4, rh: 5 },
                        ].map((preset) => (
                          <Button
                            key={preset.label}
                            size="sm"
                            variant="subtle"
                            onClick={() => {
                              const w = Math.min(selectedJob.width, Math.round(selectedJob.width * 0.9));
                              const h = Math.min(selectedJob.height, Math.round((w * preset.rh) / preset.rw));
                              setCropX(Math.round((selectedJob.width - w) / 2));
                              setCropY(Math.round((selectedJob.height - h) / 2));
                              setCropW(w);
                              setCropH(h);
                            }}
                          >
                            {preset.label}
                          </Button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="crop-x" className="block text-xs text-[var(--text-secondary)]">X Offset</label>
                          <input id="crop-x" type="number" min={0} max={selectedJob.width - 1} value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
                        </div>
                        <div>
                          <label htmlFor="crop-y" className="block text-xs text-[var(--text-secondary)]">Y Offset</label>
                          <input id="crop-y" type="number" min={0} max={selectedJob.height - 1} value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
                        </div>
                        <div>
                          <label htmlFor="crop-w" className="block text-xs text-[var(--text-secondary)]">Crop Width</label>
                          <input id="crop-w" type="number" min={1} max={selectedJob.width} value={cropW} onChange={(e) => setCropW(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
                        </div>
                        <div>
                          <label htmlFor="crop-h" className="block text-xs text-[var(--text-secondary)]">Crop Height</label>
                          <input id="crop-h" type="number" min={1} max={selectedJob.height} value={cropH} onChange={(e) => setCropH(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Rotator controls */}
                  {tool.id === "image-rotator" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setRotateDeg((d) => (d + 90) % 360)}>
                          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>+90° ({rotateDeg}°)</span>
                        </Button>
                        <Button size="sm" variant={flipH ? "primary" : "secondary"} onClick={() => setFlipH((v) => !v)}>
                          <FlipHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Flip H</span>
                        </Button>
                        <Button size="sm" variant={flipV ? "primary" : "secondary"} onClick={() => setFlipV((v) => !v)}>
                          <FlipVertical className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Flip V</span>
                        </Button>
                      </div>
                      <div>
                        <label htmlFor="rot-angle" className="block text-xs text-[var(--text-secondary)]">
                          Custom Angle ({rotateDeg}°)
                        </label>
                        <input
                          id="rot-angle"
                          type="range"
                          min={0}
                          max={359}
                          value={rotateDeg}
                          onChange={(e) => setRotateDeg(Number(e.target.value))}
                          className="mt-1 w-full"
                        />
                      </div>
                    </div>
                  ) : null}

                  {/* Blur, Border & Watermark controls */}
                  {tool.id === "image-blur-watermark" ? (
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="blur-px" className="block text-xs text-[var(--text-secondary)]">
                          Blur Radius ({blurPx} px)
                        </label>
                        <input id="blur-px" type="range" min={0} max={32} value={blurPx} onChange={(e) => setBlurPx(Number(e.target.value))} className="mt-1 w-full" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="border-px" className="block text-xs text-[var(--text-secondary)]">Border (px)</label>
                          <input id="border-px" type="number" min={0} max={200} value={borderPx} onChange={(e) => setBorderPx(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm" />
                        </div>
                        <div>
                          <label htmlFor="border-col" className="block text-xs text-[var(--text-secondary)]">Border Color</label>
                          <input id="border-col" type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="mt-1 h-9 w-full rounded border border-[var(--border-control)]" />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="wm-text" className="block text-xs text-[var(--text-secondary)]">Watermark Text</label>
                        <input id="wm-text" type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} placeholder="© NEXUS Studio" className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm" />
                      </div>
                      <div>
                        <label htmlFor="wm-pos" className="block text-xs text-[var(--text-secondary)]">Watermark Position</label>
                        <select id="wm-pos" value={watermarkPos} onChange={(e) => setWatermarkPos(e.target.value as typeof watermarkPos)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                          <option value="bottom-right">Bottom Right</option>
                          <option value="center">Center</option>
                          <option value="diagonal">Diagonal Stamp</option>
                        </select>
                      </div>
                    </div>
                  ) : null}

                  {/* Common Format & Quality */}
                  <div>
                    <label htmlFor="img-out-fmt" className="block text-xs font-medium text-[var(--text-secondary)]">
                      Output Format
                    </label>
                    <select
                      id="img-out-fmt"
                      value={outputFormat}
                      onChange={(e) => setOutputFormat(e.target.value as RasterOutputFormat)}
                      className="mt-1 min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                    >
                      <option value="image/webp">WebP (smallest with alpha)</option>
                      <option value="image/jpeg">JPEG (universal photo)</option>
                      <option value="image/png">PNG (lossless + alpha)</option>
                      <option value="image/avif">AVIF (browser-dependent)</option>
                    </select>
                  </div>

                  {outputFormat !== "image/png" ? (
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="img-quality" className="font-medium text-[var(--text-secondary)]">
                          Quality
                        </label>
                        <span className="font-mono font-semibold text-[var(--text-primary)]">{quality}%</span>
                      </div>
                      <input
                        id="img-quality"
                        type="range"
                        min={10}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                        className="mt-1.5 w-full"
                      />
                    </div>
                  ) : null}

                  {outputFormat === "image/jpeg" ? (
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="matte-color" className="text-xs text-[var(--text-secondary)]">
                        Transparency matte fill
                      </label>
                      <input
                        id="matte-color"
                        type="color"
                        value={matteColor}
                        onChange={(e) => setMatteColor(e.target.value)}
                        className="h-8 w-14 rounded border border-[var(--border-control)]"
                      />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      variant="primary"
                      className="flex-1"
                      disabled={processing}
                      onClick={() => void runProcessing()}
                    >
                      <RefreshCw className={`h-4 w-4 ${processing ? "animate-spin" : ""}`} aria-hidden="true" />
                      <span>{processing ? "Processing…" : jobs.length > 1 ? `Process ${jobs.length} Files` : "Process Image"}</span>
                    </Button>

                    {selectedJob.output ? (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          downloadBlob(
                            selectedJob.output!.blob,
                            replaceFileExtension(selectedJob.file.name, formatToExtension(outputFormat)),
                          )
                        }
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Download</span>
                      </Button>
                    ) : null}

                    {jobs.filter((j) => j.status === "done").length > 1 ? (
                      <Button variant="secondary" onClick={() => void downloadAllAsZip()}>
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Download All (ZIP)</span>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

import { z } from "zod";
import { processImageWithCanvas, formatToExtension, type RasterOutputFormat } from "@/tools/images/image-engine";
import {
  addPdfPageNumbers,
  mergePdfBuffers,
  optimizePdfLossless,
  watermarkPdfBuffer,
} from "@/tools/pdf/pdf-engine";
import { parseAndFormatJson } from "@/tools/developer/dev-engine";
import { cleanText, processLines } from "@/tools/text/text-engine";
import { csvTextToJson, jsonTextToCsv } from "@/tools/data/data-engine";
import { createZipArchive } from "@/tools/files/files-engine";
import { replaceFileExtension } from "@/lib/utils/format";

export type WorkflowPayloadType = "image" | "pdf" | "text" | "zip";

export interface WorkflowOperationSpec {
  id: string;
  name: string;
  description: string;
  accepts: WorkflowPayloadType[];
  produces: WorkflowPayloadType;
  defaultConfig: Record<string, string | number | boolean>;
  fields: Array<{
    key: string;
    label: string;
    type: "number" | "text" | "select" | "boolean";
    options?: Array<{ value: string; label: string }>;
    min?: number;
    max?: number;
  }>;
}

export const WORKFLOW_OPERATIONS: WorkflowOperationSpec[] = [
  {
    id: "img-resize",
    name: "Resize Image",
    description: "Scale images to target max width/height.",
    accepts: ["image"],
    produces: "image",
    defaultConfig: { width: 1200, height: 1200, fit: "contain" },
    fields: [
      { key: "width", label: "Width (px)", type: "number", min: 16, max: 8000 },
      { key: "height", label: "Height (px)", type: "number", min: 16, max: 8000 },
      {
        key: "fit",
        label: "Fit",
        type: "select",
        options: [
          { value: "contain", label: "Contain" },
          { value: "cover", label: "Cover" },
          { value: "stretch", label: "Stretch" },
        ],
      },
    ],
  },
  {
    id: "img-rotate",
    name: "Rotate / Flip Image",
    description: "Rotate by 90°/180°/270° or flip horizontally.",
    accepts: ["image"],
    produces: "image",
    defaultConfig: { rotateDeg: 90, flipHorizontal: false },
    fields: [
      { key: "rotateDeg", label: "Angle (°)", type: "number", min: 0, max: 359 },
      { key: "flipHorizontal", label: "Flip Horizontal", type: "boolean" },
    ],
  },
  {
    id: "img-watermark",
    name: "Watermark Image",
    description: "Stamp protective text watermark on images.",
    accepts: ["image"],
    produces: "image",
    defaultConfig: { text: "© NEXUS", position: "bottom-right", opacity: 0.35 },
    fields: [
      { key: "text", label: "Watermark Text", type: "text" },
      {
        key: "position",
        label: "Position",
        type: "select",
        options: [
          { value: "bottom-right", label: "Bottom Right" },
          { value: "center", label: "Center" },
          { value: "diagonal", label: "Diagonal" },
        ],
      },
    ],
  },
  {
    id: "img-convert",
    name: "Compress & Convert Image",
    description: "Re-encode to WebP, JPEG, or PNG at target quality.",
    accepts: ["image"],
    produces: "image",
    defaultConfig: { format: "image/webp", quality: 80 },
    fields: [
      {
        key: "format",
        label: "Output Format",
        type: "select",
        options: [
          { value: "image/webp", label: "WebP" },
          { value: "image/jpeg", label: "JPEG" },
          { value: "image/png", label: "PNG" },
        ],
      },
      { key: "quality", label: "Quality %", type: "number", min: 10, max: 100 },
    ],
  },
  {
    id: "pdf-merge",
    name: "Merge PDFs",
    description: "Combine all uploaded PDFs into a single document.",
    accepts: ["pdf"],
    produces: "pdf",
    defaultConfig: {},
    fields: [],
  },
  {
    id: "pdf-watermark",
    name: "Watermark PDF",
    description: "Stamp text watermark across PDF pages.",
    accepts: ["pdf"],
    produces: "pdf",
    defaultConfig: { text: "CONFIDENTIAL", fontSize: 40, opacity: 0.25 },
    fields: [
      { key: "text", label: "Watermark Text", type: "text" },
      { key: "fontSize", label: "Font Size", type: "number", min: 10, max: 120 },
    ],
  },
  {
    id: "pdf-numbers",
    name: "Number PDF Pages",
    description: "Insert footer page numbers (`Page {n} of {total}`).",
    accepts: ["pdf"],
    produces: "pdf",
    defaultConfig: { template: "Page {n} of {total}", position: "bottom-center" },
    fields: [
      { key: "template", label: "Label Format", type: "text" },
      {
        key: "position",
        label: "Position",
        type: "select",
        options: [
          { value: "bottom-center", label: "Bottom Center" },
          { value: "bottom-right", label: "Bottom Right" },
          { value: "bottom-left", label: "Bottom Left" },
        ],
      },
    ],
  },
  {
    id: "pdf-optimize",
    name: "Lossless PDF Optimize",
    description: "Rebuild PDF object streams cleanly.",
    accepts: ["pdf"],
    produces: "pdf",
    defaultConfig: {},
    fields: [],
  },
  {
    id: "text-clean",
    name: "Clean Whitespace & Quotes",
    description: "Trim lines, collapse spaces, and normalize quotes.",
    accepts: ["text"],
    produces: "text",
    defaultConfig: { removeBlankLines: false },
    fields: [{ key: "removeBlankLines", label: "Remove blank lines", type: "boolean" }],
  },
  {
    id: "text-dedupe",
    name: "Deduplicate & Sort Lines",
    description: "Remove duplicate lines and sort A–Z.",
    accepts: ["text"],
    produces: "text",
    defaultConfig: { sort: true },
    fields: [{ key: "sort", label: "Sort A–Z after dedupe", type: "boolean" }],
  },
  {
    id: "json-format",
    name: "Format JSON",
    description: "Validate and pretty-print or minify JSON.",
    accepts: ["text"],
    produces: "text",
    defaultConfig: { minify: false },
    fields: [{ key: "minify", label: "Minify output", type: "boolean" }],
  },
  {
    id: "csv-to-json",
    name: "Convert CSV → JSON",
    description: "Parse CSV rows into formatted JSON array.",
    accepts: ["text"],
    produces: "text",
    defaultConfig: {},
    fields: [],
  },
  {
    id: "json-to-csv",
    name: "Convert JSON → CSV",
    description: "Flatten JSON objects into tabular CSV.",
    accepts: ["text"],
    produces: "text",
    defaultConfig: {},
    fields: [],
  },
  {
    id: "pkg-zip",
    name: "Package Outputs into ZIP",
    description: "Bundle resulting files into a single compressed `.zip`.",
    accepts: ["image", "pdf", "text"],
    produces: "zip",
    defaultConfig: { archiveName: "workflow-output.zip" },
    fields: [{ key: "archiveName", label: "Archive filename", type: "text" }],
  },
];

export const WorkflowStepSchema = z.object({
  id: z.string().min(1),
  operationId: z.string().min(1),
  config: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

export const SerializedWorkflowSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).default(""),
  inputType: z.enum(["image", "pdf", "text"]),
  steps: z.array(WorkflowStepSchema).min(1).max(20),
});

export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;
export type SerializedWorkflow = z.infer<typeof SerializedWorkflowSchema>;

export const WORKFLOW_PRESETS: SerializedWorkflow[] = [
  {
    name: "Optimize Web Images",
    description: "Resize images to 1200px, convert to WebP at 82% quality, and bundle as ZIP.",
    inputType: "image",
    steps: [
      { id: "p1", operationId: "img-resize", config: { width: 1200, height: 1200, fit: "contain" } },
      { id: "p2", operationId: "img-convert", config: { format: "image/webp", quality: 82 } },
      { id: "p3", operationId: "pkg-zip", config: { archiveName: "optimized-images.zip" } },
    ],
  },
  {
    name: "Brand & Number PDFs",
    description: "Merge multiple PDFs, apply a watermark, and add footer page numbers.",
    inputType: "pdf",
    steps: [
      { id: "p1", operationId: "pdf-merge", config: {} },
      { id: "p2", operationId: "pdf-watermark", config: { text: "DRAFT", fontSize: 42, opacity: 0.25 } },
      { id: "p3", operationId: "pdf-numbers", config: { template: "Page {n} of {total}", position: "bottom-center" } },
    ],
  },
  {
    name: "CSV to Formatted JSON",
    description: "Convert uploaded or pasted CSV into indented JSON.",
    inputType: "text",
    steps: [
      { id: "p1", operationId: "csv-to-json", config: {} },
      { id: "p2", operationId: "json-format", config: { minify: false } },
    ],
  },
];

export function validateWorkflowChain(
  inputType: "image" | "pdf" | "text",
  steps: WorkflowStep[],
): { valid: boolean; errors: string[]; outputType: WorkflowPayloadType } {
  const errors: string[] = [];
  if (steps.length === 0) {
    return { valid: false, errors: ["Add at least one operation step."], outputType: inputType };
  }

  let currentType: WorkflowPayloadType = inputType;
  steps.forEach((step, idx) => {
    const spec = WORKFLOW_OPERATIONS.find((op) => op.id === step.operationId);
    if (!spec) {
      errors.push(`Step ${idx + 1}: Unknown operation "${step.operationId}".`);
      return;
    }
    if (!spec.accepts.includes(currentType)) {
      errors.push(
        `Step ${idx + 1} (${spec.name}) accepts [${spec.accepts.join(", ")}], but previous step produces "${currentType}".`,
      );
      return;
    }
    currentType = spec.produces;
  });

  return { valid: errors.length === 0, errors, outputType: currentType };
}

export interface WorkflowArtifact {
  name: string;
  blob: Blob;
  mimeType: string;
}

export async function runWorkflowPipeline(
  inputType: "image" | "pdf" | "text",
  steps: WorkflowStep[],
  payload: { files: File[]; text: string },
  options: { signal: AbortSignal; onProgress: (pct: number, label: string) => void },
): Promise<WorkflowArtifact[]> {
  const validation = validateWorkflowChain(inputType, steps);
  if (!validation.valid) {
    throw new Error(validation.errors[0] ?? "Invalid workflow configuration.");
  }

  let currentFiles: File[] = [...payload.files];
  let currentText = payload.text;

  if (inputType === "text" && currentFiles.length > 0 && !currentText) {
    currentText = await currentFiles[0]!.text();
  }
  if ((inputType === "image" || inputType === "pdf") && currentFiles.length === 0) {
    throw new Error(`Please provide at least one ${inputType.toUpperCase()} file.`);
  }
  if (inputType === "text" && !currentText.trim() && currentFiles.length === 0) {
    throw new Error("Please provide text or upload a text/CSV/JSON file.");
  }

  let currentKind: WorkflowPayloadType = inputType;

  for (let i = 0; i < steps.length; i += 1) {
    if (options.signal.aborted) throw new Error("Workflow cancelled.");
    const step = steps[i]!;
    const spec = WORKFLOW_OPERATIONS.find((op) => op.id === step.operationId)!;
    options.onProgress(Math.round((i / steps.length) * 100), `Step ${i + 1}/${steps.length}: ${spec.name}`);

    if (step.operationId === "img-resize" || step.operationId === "img-rotate" || step.operationId === "img-watermark" || step.operationId === "img-convert") {
      const nextFiles: File[] = [];
      for (const file of currentFiles) {
        if (options.signal.aborted) throw new Error("Workflow cancelled.");
        const format = (step.operationId === "img-convert" ? String(step.config.format || "image/webp") : "image/png") as RasterOutputFormat;
        const res = await processImageWithCanvas(file, {
          outputFormat: format,
          quality: step.operationId === "img-convert" ? Number(step.config.quality || 82) : 92,
          width: step.operationId === "img-resize" ? Number(step.config.width || 1200) : undefined,
          height: step.operationId === "img-resize" ? Number(step.config.height || 1200) : undefined,
          fit: step.operationId === "img-resize" ? (String(step.config.fit || "contain") as "contain" | "cover" | "stretch") : "stretch",
          rotateDeg: step.operationId === "img-rotate" ? Number(step.config.rotateDeg || 0) : 0,
          flipHorizontal: step.operationId === "img-rotate" ? Boolean(step.config.flipHorizontal) : false,
          watermarkText: step.operationId === "img-watermark" ? String(step.config.text || "") : undefined,
          watermarkPosition: step.operationId === "img-watermark" ? (String(step.config.position || "bottom-right") as "bottom-right" | "center" | "diagonal") : "bottom-right",
        });
        const newName =
          step.operationId === "img-convert"
            ? replaceFileExtension(file.name, formatToExtension(format))
            : file.name;
        nextFiles.push(new File([res.blob], newName, { type: res.mimeType }));
      }
      currentFiles = nextFiles;
    } else if (step.operationId === "pdf-merge") {
      const bufs = await Promise.all(currentFiles.map((f) => f.arrayBuffer()));
      const merged = bufs.length === 1 ? new Uint8Array(bufs[0]!) : await mergePdfBuffers(bufs);
      currentFiles = [new File([merged.buffer as ArrayBuffer], "merged.pdf", { type: "application/pdf" })];
    } else if (step.operationId === "pdf-watermark") {
      const next: File[] = [];
      for (const f of currentFiles) {
        const out = await watermarkPdfBuffer(await f.arrayBuffer(), String(step.config.text || "DRAFT"), {
          opacity: Number(step.config.opacity || 0.25),
          fontSize: Number(step.config.fontSize || 40),
          angleDeg: 45,
          colorHex: "#1d4ed8",
        });
        next.push(new File([out.buffer as ArrayBuffer], f.name, { type: "application/pdf" }));
      }
      currentFiles = next;
    } else if (step.operationId === "pdf-numbers") {
      const next: File[] = [];
      for (const f of currentFiles) {
        const out = await addPdfPageNumbers(await f.arrayBuffer(), {
          position: String(step.config.position || "bottom-center") as "bottom-center" | "bottom-right" | "bottom-left",
          template: String(step.config.template || "Page {n} of {total}"),
          fontSize: 11,
          skipFirstPage: false,
          startNumber: 1,
        });
        next.push(new File([out.buffer as ArrayBuffer], f.name, { type: "application/pdf" }));
      }
      currentFiles = next;
    } else if (step.operationId === "pdf-optimize") {
      const next: File[] = [];
      for (const f of currentFiles) {
        const out = await optimizePdfLossless(await f.arrayBuffer());
        next.push(new File([out.buffer as ArrayBuffer], f.name, { type: "application/pdf" }));
      }
      currentFiles = next;
    } else if (step.operationId === "text-clean") {
      currentText = cleanText(currentText, {
        trimLines: true,
        collapseSpaces: true,
        removeBlankLines: Boolean(step.config.removeBlankLines),
        collapseBlankLines: true,
        normalizeQuotes: true,
        stripAccents: false,
      });
    } else if (step.operationId === "text-dedupe") {
      currentText = processLines(currentText, "dedupe").output;
      if (step.config.sort) {
        currentText = processLines(currentText, "sort-az").output;
      }
    } else if (step.operationId === "json-format") {
      const res = parseAndFormatJson(currentText, 2, false);
      if (!res.valid) throw new Error(res.error ?? "Invalid JSON in workflow step.");
      currentText = step.config.minify ? (res.minified ?? "") : (res.formatted ?? "");
    } else if (step.operationId === "csv-to-json") {
      currentText = csvTextToJson(currentText, 2);
    } else if (step.operationId === "json-to-csv") {
      currentText = jsonTextToCsv(currentText);
    } else if (step.operationId === "pkg-zip") {
      const entries =
        currentKind === "text"
          ? [{ path: "output.txt", data: currentText }]
          : currentFiles.map((f) => ({ path: f.name, data: f }));
      const zipBlob = await createZipArchive(entries);
      const name = String(step.config.archiveName || "workflow-output.zip");
      currentFiles = [new File([zipBlob], name.endsWith(".zip") ? name : `${name}.zip`, { type: "application/zip" })];
    }

    currentKind = spec.produces;
  }

  options.onProgress(100, "Complete");

  if (currentKind === "text") {
    const blob = new Blob([currentText], { type: "text/plain;charset=utf-8" });
    return [{ name: "workflow-output.txt", blob, mimeType: "text/plain" }];
  }

  return currentFiles.map((f) => ({
    name: f.name,
    blob: f,
    mimeType: f.type || "application/octet-stream",
  }));
}

import type { FileKind } from "./tools";

export interface ProcessingContext {
  signal: AbortSignal;
  onProgress?: (progress: number, message?: string) => void;
}

export interface ProcessingResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  durationMs?: number;
}

export interface DetectedFileInfo {
  file: File;
  name: string;
  size: number;
  declaredMime: string;
  detectedMime: string;
  extension: string;
  kind: FileKind;
  confidence: "signature" | "content" | "extension" | "fallback";
  summary: string;
  recommendedToolIds: string[];
  dimensions?: { width: number; height: number };
  textSample?: string;
}

export type BatchItemStatus = "queued" | "processing" | "done" | "error" | "cancelled";

export interface BatchItemResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  originalSize: number;
  outputSize: number;
  metadata?: Record<string, string | number>;
}

export interface BatchQueueItem {
  id: string;
  file: File;
  status: BatchItemStatus;
  progress: number;
  error?: string;
  result?: BatchItemResult;
}
